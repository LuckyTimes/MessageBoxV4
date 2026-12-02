import { DomainError } from '#shared/domain/domain-error';
import { Injectable } from '@nestjs/common';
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
  readonly intent?: object;
}
@Injectable()
export class AttachmentUseCase {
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
    const intents: object[] = [];
    try {
      for (let index = 0; index < 5; index++) intents.push(await this.mutations.prepare(captured));
      const [intent, prepareIntent, finalizeIntent, cleanupIntent, recoveryIntent] = intents;
      if (!intent || !prepareIntent || !finalizeIntent || !cleanupIntent || !recoveryIntent)
        throw new DatabaseUnavailableError();
      const binding = this.mutations.resolve(intent);
      return await this.transactions.withSessionLocks(
        {
          admission: this.mutations.proof(intent),
          operationId: 'attachment:upload',
          locks: attachmentLocks(binding.tenantId, input.command, []),
        },
        async (handle) => {
          const request = { headers: captured, command: input.command, accounts: [], handle };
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
      for (const intent of intents) this.mutations.finish(intent);
    }
  }
  private async completeUpload(
    request: AttachmentScopeInput,
    input: UploadAttachmentInput,
    row: UploadMetadata,
    intents: Readonly<{ finalize: object; cleanup: object; recovery: object }>,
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
    const accounts = await this.scoped(
      {
        headers: captured,
        command: { ...input.command, messageId: null },
        accounts: [],
      },
      (scope, proof) => this.operation.discover(scope, proof, input.command),
    );
    return this.scoped({ headers: captured, command: input.command, accounts }, (scope, proof) =>
      this.operation.associate(scope, proof, input),
    );
  }
  private async scoped<T>(
    input: AttachmentScopeInput,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
  ): Promise<T> {
    const intent = input.intent ?? (await this.mutations.prepare(input.headers));
    try {
      const binding = this.mutations.resolve(intent);
      const proof = this.mutations.proof(intent);
      const request = {
        admission: proof,
        operationId: 'attachment:write',
        locks: attachmentLocks(binding.tenantId, input.command, input.accounts),
      };
      const execute = async (scope: TransactionScope): Promise<T> => {
        const result = await work(scope, proof);
        await this.mutations.revalidate(scope, intent);
        return result;
      };
      return input.handle
        ? await this.transactions.runWithSessionLocks(input.handle, request, execute)
        : await this.transactions.run(request, execute);
    } finally {
      this.mutations.finish(intent);
    }
  }
}
