import {
  attachmentStage,
  mediaSession,
  type CabinetMediaSession,
  type AttachmentStage,
} from './cabinet-credentials.js';
import { AppConfig } from '#platform/config/app-config';
import { CabinetSsoFacade } from '#modules/integrations';
import { DomainError } from '#shared/domain/domain-error';
import { Inject, Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import type { UploadContent, UploadMetadata } from '#modules/media';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope, SessionLockHandle } from '#platform/database/transaction-scope';
import type { AttachmentCommand } from './attachment-authority.js';
import { AttachmentOperation } from './attachment-sessions.js';
import { attachmentLocks } from './attachment-planning.js';

export interface UploadAttachmentInput {
  readonly command: AttachmentCommand;
  readonly key: string;
  readonly content: UploadContent;
}
export interface AssociateAttachmentInput {
  readonly command: AttachmentCommand;
  readonly key: string;
  readonly uploadId: string;
}
interface AttachmentScopeInput {
  readonly headers: LocalMutationHeaders;
  readonly command: AttachmentCommand;
  readonly accounts: readonly string[];
  readonly handle?: SessionLockHandle;
  readonly full: CabinetMediaSession | null;
  readonly intent?: AttachmentStage;
}
@Injectable()
export class AttachmentUseCase {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: AttachmentOperation,
  ) {}
  async upload(
    headers: LocalMutationHeaders,
    input: UploadAttachmentInput,
  ): Promise<UploadMetadata> {
    const captured = Object.freeze({ ...headers });
    const full = await mediaSession(captured, this.cabinet, this.config, true);
    const intents: AttachmentStage[] = [];
    try {
      for (let index = 0; index < 5; index++)
        intents.push(await attachmentStage(captured, this.mutations, full));
      const [intent, prepareIntent, finalizeIntent, cleanupIntent, recoveryIntent] = intents;
      if (!intent || !prepareIntent || !finalizeIntent || !cleanupIntent || !recoveryIntent)
        throw new DatabaseUnavailableError();
      return await this.transactions.withSessionLocks(
        {
          admission: intent.proof,
          operationId: 'attachment:upload',
          locks: attachmentLocks(intent.tenantId, input.command, []),
        },
        async (handle) => {
          const request = { headers: captured, command: input.command, accounts: [], handle, full };
          const row = await this.scoped({ ...request, intent: prepareIntent }, (scope, proof) =>
            this.operation.prepare(scope, proof, input),
          );
          return this.completeUpload(request, input, row, {
            finalize: finalizeIntent,
            cleanup: cleanupIntent,
            recovery: recoveryIntent,
          });
        },
      );
    } finally {
      for (const intent of intents) intent.finish();
    }
  }
  private async completeUpload(
    request: AttachmentScopeInput,
    input: UploadAttachmentInput,
    row: UploadMetadata,
    intents: Readonly<{ finalize: AttachmentStage; cleanup: AttachmentStage; recovery: AttachmentStage }>,
  ): Promise<UploadMetadata> {
    try {
      await this.operation.write(row, input.content);
      return await this.scoped({ ...request, intent: intents.finalize }, (scope, proof) =>
        this.operation.finalize(scope, proof, { command: input.command, id: row.id }),
      );
    } catch (error) {
      await this.scoped({ ...request, intent: intents.cleanup }, (scope, proof) =>
        this.operation.cleanup(scope, proof, { command: input.command, id: row.id, remove: false }),
      );
      await this.scoped({ ...request, intent: intents.recovery }, (scope, proof) =>
        this.operation.cleanup(scope, proof, { command: input.command, id: row.id, remove: true }),
      );
      throw error instanceof DomainError ? error : new DatabaseUnavailableError();
    }
  }
  async associate(
    headers: LocalMutationHeaders,
    input: AssociateAttachmentInput,
  ): Promise<UploadMetadata> {
    const captured = Object.freeze({ ...headers });
    const full = await mediaSession(captured, this.cabinet, this.config, true);
    const accounts = await this.scoped(
      {
        headers: captured,
        full,
        command: { ...input.command, messageId: null },
        accounts: [],
      },
      (scope, proof) => this.operation.discover(scope, proof, input.command),
    );
    return this.scoped({ headers: captured, command: input.command, accounts, full }, (scope, proof) =>
      this.operation.associate(scope, proof, input),
    );
  }
  private async scoped<T>(
    input: AttachmentScopeInput,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
  ): Promise<T> {
    const intent = input.intent ?? (await attachmentStage(input.headers, this.mutations, input.full));
    try {
      const { proof } = intent;
      const request = {
        admission: proof,
        operationId: 'attachment:write',
        locks: attachmentLocks(intent.tenantId, input.command, input.accounts),
      };
      const execute = async (scope: TransactionScope): Promise<T> => {
        const result = await work(scope, proof);
        await intent.revalidate(scope);
        return result;
      };
      return input.handle
        ? await this.transactions.runWithSessionLocks(input.handle, request, execute)
        : await this.transactions.run(request, execute);
    } finally {
      intent.finish();
    }
  }
}
