import { CabinetSsoFacade } from '#modules/integrations';
import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '#shared/domain/domain-error';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import {
  VoiceNormalizer,
  VoiceRecordingError,
  type VoicePreparationRecord,
  type NormalizedVoice,
} from '#modules/media';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { SessionLockHandle, TransactionScope } from '#platform/database/transaction-scope';
import type { AttachmentCommand } from './attachment-authority.js';
import { attachmentLocks } from './attachment-planning.js';
import { VoicePreparationStages, type VoiceStageRequest } from './voice-recording-stages.js';
import { voiceAuthBinding, type VoiceDialogAuthorization } from './voice-recording-authority.js';

export interface VoiceDurableInput {
  readonly command: AttachmentCommand;
  readonly key: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly bytes: Uint8Array;
  readonly signal: AbortSignal;
}
export type VoiceAction = 'prepare' | 'cancel' | 'read';
export interface VoiceAdmission {
  readonly tenantId: string;
  readonly authBindingHash: string;
  readonly authorizeDialog?: VoiceDialogAuthorization;
  proof(index: number): object;
  revalidate(scope: TransactionScope, index: number): Promise<void>;
}
export function captureVoiceInput(input: VoiceDurableInput): VoiceDurableInput {
  if (input.command.messageId !== null) throw new VoiceRecordingError('invalid');
  return {
    ...input,
    command: Object.freeze({ ...input.command }),
    bytes: Uint8Array.from(input.bytes),
  };
}
interface VoiceRun {
  readonly request: VoiceStageRequest;
  readonly admission: VoiceAdmission;
  readonly accounts: readonly string[];
}
@Injectable()
export class DurablePrepareVoiceRecording {
  @Inject(CabinetSsoFacade) private readonly sso: CabinetSsoFacade | null = null;
  private readonly active = new Map<string, AbortController>();
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly stages: VoicePreparationStages,
    private readonly normalizer: VoiceNormalizer,
  ) {}
  execute(
    headers: LocalMutationHeaders,
    input: VoiceDurableInput,
  ): Promise<VoicePreparationRecord> {
    return this.local(headers, input, 'prepare');
  }
  cancel(headers: LocalMutationHeaders, input: VoiceDurableInput): Promise<VoicePreparationRecord> {
    return this.local(headers, input, 'cancel');
  }
  async cabinet(
    action: VoiceAction,
    bearer: string,
    input: VoiceDurableInput,
  ): Promise<VoicePreparationRecord> {
    const sso = this.sso;
    if (!sso) throw new VoiceRecordingError('unavailable');
    const captured = captureVoiceInput(input);
    const proof = await sso.bearerProof(bearer);
    return this.runAdmitted(
      captured,
      {
        tenantId: sso.resolve(proof).tenantId,
        authBindingHash: voiceAuthBinding(JSON.stringify(['full_iframe', bearer])),
        proof: () => proof,
        revalidate: async (scope) => {
          await sso.requireSession(scope, proof);
        },
      },
      action,
    );
  }
  private async local(
    headers: LocalMutationHeaders,
    input: VoiceDurableInput,
    action: VoiceAction,
  ): Promise<VoicePreparationRecord> {
    const captured = captureVoiceInput(input);
    const capturedHeaders = Object.freeze({ ...headers });
    const intents: object[] = [];
    try {
      for (let i = 0; i < 7; i++) intents.push(await this.mutations.prepare(capturedHeaders));
      const first = this.intent(intents, 0);
      return await this.runAdmitted(
        captured,
        {
          tenantId: this.mutations.resolve(first).tenantId,
          authBindingHash: voiceAuthBinding(capturedHeaders.cookie),
          proof: (index) => this.mutations.proof(this.intent(intents, index)),
          revalidate: (scope, index) =>
            this.mutations.revalidate(scope, this.intent(intents, index)),
        },
        action,
      );
    } finally {
      for (const intent of intents) this.mutations.finish(intent);
    }
  }

  async runAdmitted(
    input: VoiceDurableInput,
    admission: VoiceAdmission,
    action: VoiceAction,
  ): Promise<VoicePreparationRecord> {
    const request = {
      input,
      authBindingHash: admission.authBindingHash,
      authorizeDialog: admission.authorizeDialog,
    };
    const discovery = { admission, request, accounts: [] };
    const accounts = await this.scoped(discovery, 0, (scope, proof) =>
      this.stages.authority.discover(scope, proof, input, admission.authorizeDialog),
    );
    const run = { admission, request, accounts };
    if (action === 'read')
      return this.scoped(run, 2, (scope, proof) => this.stages.current(scope, proof, request));
    return action === 'cancel' ? this.cancelRun(run) : this.prepare(run);
  }
  private async cancelRun(run: VoiceRun): Promise<VoicePreparationRecord> {
    const cancelled = await this.scoped(run, 2, (scope, proof) =>
      this.stages.cancel(scope, proof, run.request),
    );
    this.interrupt(cancelled);
    if (!cancelled.uploadId) return cancelled;
    return this.scoped(run, 3, (scope, proof) =>
      this.stages.cleanupCancelled(scope, proof, run.request),
    );
  }
  private async prepare(run: VoiceRun): Promise<VoicePreparationRecord> {
    const controller = new AbortController();
    const signal = AbortSignal.any([run.request.input.signal, controller.signal]);
    let key: string | undefined;
    try {
      const row = await this.scoped(run, 2, async (scope, proof) => {
        const reserved = await this.stages.reserve(scope, proof, run.request);
        if (reserved.state === 'preparing') {
          key = this.attemptKey(reserved);
          this.active.set(key, controller);
        }
        return reserved;
      });
      if (row.state === 'prepared')
        return await this.scoped(run, 3, (scope, proof) =>
          this.stages.replay(scope, proof, run.request),
        );

      this.interrupt({ id: row.id, attempt: row.attempt - 1 });
      return await this.normalize(run, row, signal);
    } finally {
      if (key !== undefined && this.active.get(key) === controller) this.active.delete(key);
    }
  }

  private async normalize(
    run: VoiceRun,
    row: VoicePreparationRecord,
    signal: AbortSignal,
  ): Promise<VoicePreparationRecord> {
    try {
      this.assertActive(signal);
      const voice = await this.normalizer.normalize({
        bytes: run.request.input.bytes,
        provider: row.provider,
        signal,
        job: { id: row.id, attempt: row.attempt },
      });
      this.assertActive(signal);
      return await this.publish(run, row, voice, signal);
    } catch (error) {
      const interruption: unknown = signal.reason;
      if (interruption instanceof VoiceRecordingError) throw interruption;
      const cleanup = await this.scoped(run, 5, (scope, proof) =>
        this.stages.fail(scope, proof, run.request, row),
      );
      if (cleanup)
        await this.scoped(run, 6, (scope, proof) =>
          this.stages.cleanup(scope, proof, run.request, row),
        );
      if (error instanceof DomainError) throw error;
      throw new VoiceRecordingError('unavailable');
    }
  }

  private publish(
    run: VoiceRun,
    row: VoicePreparationRecord,
    voice: NormalizedVoice,
    signal: AbortSignal,
  ): Promise<VoicePreparationRecord> {
    return this.transactions.withSessionLocks(this.transaction(run, 1), async (handle) => {
      const active = AbortSignal.any([signal, handle.signal]);
      const session = { handle, signal: active };
      const staged = await this.scoped(
        run,
        3,
        (scope, proof) =>
          this.stages.checkpoint(scope, proof, { request: run.request, row, voice }),
        session,
      );
      this.assertActive(active);
      await this.stages.write(staged.upload, voice);
      return this.scoped(
        run,
        4,
        (scope, proof) => this.stages.finalize(scope, proof, run.request, row),
        session,
      );
    });
  }

  private interrupt(attempt: Readonly<{ id: string; attempt: number }>): void {
    this.active.get(this.attemptKey(attempt))?.abort(new VoiceRecordingError('cancelled'));
  }

  private attemptKey(row: Readonly<{ id: string; attempt: number }>): string {
    return row.id + ':' + String(row.attempt);
  }

  private transaction(run: VoiceRun, index: number) {
    const locks = attachmentLocks(run.admission.tenantId, run.request.input.command, run.accounts);
    return {
      admission: run.admission.proof(index),
      operationId: index === 0 ? 'voice:discover' : 'voice:durable-stage',
      locks: run.admission.authorizeDialog
        ? locks.map((lock) => (lock.rank === 10 ? { ...lock, mode: 'exclusive' as const } : lock))
        : locks,
    };
  }

  private scoped<T>(
    run: VoiceRun,
    index: number,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
    session?: Readonly<{ handle: SessionLockHandle; signal: AbortSignal }>,
  ): Promise<T> {
    const request = this.transaction(run, index);
    const signal = session?.signal ?? run.request.input.signal;
    const stage = async (scope: TransactionScope) => {
      if (index <= 4) this.assertActive(signal);
      const value = await work(scope, request.admission);
      await run.admission.revalidate(scope, index);
      if (index <= 4) this.assertActive(signal);
      return value;
    };
    return session
      ? this.transactions.runWithSessionLocks(session.handle, request, stage)
      : this.transactions.run(request, stage);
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
