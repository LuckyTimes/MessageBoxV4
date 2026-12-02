import { DomainError } from '#shared/domain/domain-error';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import {
  VoiceNormalizer,
  VoiceRecordingError,
  type UploadMetadata,
  type VoiceProvider,
} from '#modules/media';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { SessionLockHandle, TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentOperation } from './attachment-sessions.js';
import { attachmentLocks } from './attachment-planning.js';
import type { AttachmentCommand } from './attachment-authority.js';

export type VoiceAttachmentStages = Pick<
  AttachmentOperation,
  'discover' | 'prepare' | 'write' | 'finalize' | 'cleanup'
>;

export interface VoicePreparationInput {
  readonly command: AttachmentCommand;
  readonly key: string;
  readonly bytes: Uint8Array;
  /** From a checked server-owned route/capability, never a browser provider claim. */
  readonly provider: VoiceProvider;
  /** Explicit server cancellation lifetime, not an assumption about HTTP disconnect. */
  readonly signal: AbortSignal;
}
interface VoicePreparationRun {
  readonly input: VoicePreparationInput;
  readonly intents: readonly object[];
  readonly handle: SessionLockHandle;
}
/** Trusted workflow composition only. No user-media controller is enabled under dev admission.
 * Holds shared authority/exclusive subject session fences over native I/O and file finalization.
 * Revocation linearizes before admission or after this bounded preparation; it never sends. */
export class PrepareVoiceRecording {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly attachments: VoiceAttachmentStages,
    private readonly normalizer: VoiceNormalizer,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    input: VoicePreparationInput,
  ): Promise<
    Readonly<{
      upload: UploadMetadata;
      durationSeconds: number;
    }>
  > {
    if (input.command.messageId !== null) throw new VoiceRecordingError('invalid');
    const capturedHeaders = Object.freeze({ ...headers });
    const captured = {
      ...input,
      command: Object.freeze({ ...input.command }),
      bytes: Uint8Array.from(input.bytes),
    };
    const intents: object[] = [];
    try {
      for (let index = 0; index < 6; index++)
        intents.push(await this.mutations.prepare(capturedHeaders));
      const first = this.intent(intents, 0);
      const binding = this.mutations.resolve(first);
      return await this.transactions.withSessionLocks(
        {
          admission: this.mutations.proof(first),
          operationId: 'voice:prepare',
          locks: attachmentLocks(binding.tenantId, captured.command, []),
        },
        async (handle) => this.prepare({ input: captured, intents, handle }),
      );
    } finally {
      for (const intent of intents) this.mutations.finish(intent);
    }
  }
  private async prepare(run: VoicePreparationRun) {
    const input = run.input;
    await this.scoped(run, 1, async (scope, proof) => {
      this.assertActive(input.signal);
      await this.attachments.discover(scope, proof, input.command);
    });
    const voice = await this.normalizer.normalize(input);
    const upload = {
      command: input.command,
      key: input.key,
      content: { kind: voice.kind, mime: voice.mime, filename: 'voice.ogg', bytes: voice.bytes },
    };
    const row = await this.scoped(run, 2, async (scope, proof) => {
      this.assertActive(input.signal);
      return this.attachments.prepare(scope, proof, upload);
    });
    try {
      this.assertActive(input.signal);
      await this.attachments.write(row, upload.content);
      const finalized = await this.scoped(run, 3, async (scope, proof) => {
        this.assertActive(input.signal);
        const result = await this.attachments.finalize(scope, proof, {
          command: input.command,
          id: row.id,
        });
        this.assertActive(input.signal);
        return result;
      });
      return Object.freeze({ upload: finalized, durationSeconds: voice.durationSeconds });
    } catch (error) {
      await this.scoped(run, 4, (scope, proof) =>
        this.attachments.cleanup(scope, proof, {
          command: input.command,
          id: row.id,
          remove: false,
        }),
      );
      await this.scoped(run, 5, (scope, proof) =>
        this.attachments.cleanup(scope, proof, {
          command: input.command,
          id: row.id,
          remove: true,
        }),
      );
      if (error instanceof DomainError) throw error;
      throw new VoiceRecordingError('unavailable');
    }
  }
  private async scoped<T>(
    run: VoicePreparationRun,
    index: number,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
  ): Promise<T> {
    const intent = this.intent(run.intents, index);
    const proof = this.mutations.proof(intent);
    const binding = this.mutations.resolve(intent);
    return this.transactions.runWithSessionLocks(
      run.handle,
      {
        admission: proof,
        operationId: 'voice:stage',
        locks: attachmentLocks(binding.tenantId, run.input.command, []),
      },
      async (scope) => {
        const result = await work(scope, proof);
        await this.mutations.revalidate(scope, intent);
        if (index <= 3) this.assertActive(run.input.signal);
        return result;
      },
    );
  }
  private intent(intents: readonly object[], index: number): object {
    const intent = intents[index];
    if (!intent) throw new VoiceRecordingError('unavailable');
    return intent;
  }
  private assertActive(signal: AbortSignal): void {
    if (signal.aborted) throw new VoiceRecordingError('cancelled');
  }
}
