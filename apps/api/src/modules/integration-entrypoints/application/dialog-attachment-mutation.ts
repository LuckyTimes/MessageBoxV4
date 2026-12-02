import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  MessageBoxDialogRevision,
  type AttachmentAssociationRequest,
  type AttachmentUploadControl,
} from '@app/contracts';
import { DialogEmbedFacade } from '#modules/integrations';
import type { UploadContent, UploadMetadata } from '#modules/media';
import {
  AttachmentSessions,
  attachmentLocks,
  type AttachmentCommand,
  type IntegratedAttachmentContext,
} from '#modules/media-entrypoints';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { LockKey, TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { DialogOwners, dialogCredential, type DialogHeaders } from './dialog-embed-api.js';

type Selection = Readonly<{
  proof: object;
  revision: number;
  command: AttachmentCommand;
  tenant: LockKey;
}>;

class AttachmentScopeConflict extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';

  constructor() {
    super('Refresh the dialogue snapshot.');
  }
}

@Injectable()
export class DialogAttachmentMutation {
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly runner: TransactionRunner,
    private readonly owners: DialogOwners,
    private readonly attachments: AttachmentSessions,
  ) {}

  async upload(
    headers: DialogHeaders,
    control: AttachmentUploadControl,
    content: UploadContent,
  ): Promise<UploadMetadata> {
    const selection = await this.select(headers, control, null);
    const command = selection.command;
    const request = this.request(selection, []);
    return this.runner.withSessionLocks(request, async (handle) => {
      const run = <T>(work: (scope: TransactionScope) => Promise<T>) =>
        this.runner.runWithSessionLocks(handle, request, work);
      const prepared = await run(async (scope) =>
        this.attachments.prepareWriteInScope(scope, await this.principal(scope, selection), {
          command,
          key: control.key.toLowerCase(),
          content,
        }),
      );
      try {
        this.runner.assertSessionActive(handle);
        await prepared.write();
      } catch (error) {
        // Mark a definite write failure before removal. A lost session leaves recovery
        // to the existing Media owner, with its durable pending or cleanup row.
        await run(async (scope) =>
          this.attachments.cleanupInScope(scope, await this.principal(scope, selection), {
            command,
            id: prepared.id,
            remove: false,
          }),
        );
        await run(async (scope) =>
          this.attachments.cleanupInScope(scope, await this.principal(scope, selection), {
            command,
            id: prepared.id,
            remove: true,
          }),
        );
        throw error;
      }
      // A retry reopens current authority and resumes/fetches the same row by key.
      // In particular, a lost finalize COMMIT response must not trigger byte removal.
      return run(async (scope) =>
        this.attachments.finalizeInScope(scope, await this.principal(scope, selection), {
          command,
          id: prepared.id,
        }),
      );
    });
  }

  async attach(
    headers: DialogHeaders,
    messageId: string,
    input: AttachmentAssociationRequest,
  ): Promise<UploadMetadata> {
    const selected = await this.select(headers, input, messageId);
    const discovery = { ...selected, command: { ...selected.command, messageId: null } };
    const accounts = await this.runner.run(this.request(discovery, []), async (scope) =>
      this.attachments.discoverInScope(
        scope,
        await this.context(scope, selected),
        discovery.command,
      ),
    );
    return this.runner.run(this.request(selected, accounts), async (scope) =>
      this.attachments.associateInScope(scope, await this.principal(scope, selected), {
        command: selected.command,
        key: input.key.toLowerCase(),
        uploadId: input.upload_id.toLowerCase(),
      }),
    );
  }

  private async select(
    headers: DialogHeaders,
    input: Pick<AttachmentUploadControl, 'session_id' | 'assignment_version' | 'dialog_generation'>,
    messageId: string | null,
  ): Promise<Selection> {
    const proof = await this.dialog.bearer(dialogCredential(headers, 'Bearer'));
    const revision = MessageBoxDialogRevision.safeParse(headers.revision);
    if (!revision.success) throw new AttachmentScopeConflict();
    const { tenantId } = this.dialog.resolve(proof);
    const tenant = {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'exclusive',
    } as const;
    const current = await this.runner.run(
      { admission: proof, operationId: randomUUID(), locks: [tenant] },
      (scope) => this.dialog.current(scope, proof),
    );
    if (current.scopeRevision !== revision.data) throw new AttachmentScopeConflict();
    const command = {
      subjectId: current.subjectId,
      sessionId: input.session_id.toLowerCase(),
      assignmentVersion: input.assignment_version,
      generation: input.dialog_generation,
      messageId,
    };
    return { proof, revision: revision.data, command, tenant };
  }

  private request(selection: Selection, accounts: readonly string[]): TransactionRequest {
    const { proof, command, tenant } = selection;
    return {
      admission: proof,
      operationId: randomUUID(),
      locks: attachmentLocks(tenant.tenantId, command, accounts).map((lock) =>
        lock.rank === 10 ? tenant : lock,
      ),
    };
  }

  private async context(scope: TransactionScope, selection: Selection): Promise<object> {
    const { command, proof, revision } = selection;
    const current = await this.dialog.current(scope, proof);
    if (current.subjectId !== command.subjectId || current.scopeRevision !== revision)
      throw new AttachmentScopeConflict();
    return this.owners.access.resolveCurrentContext(scope, { kind: 'dialog_iframe', proof });
  }

  private async principal(
    scope: TransactionScope,
    selection: Selection,
  ): Promise<IntegratedAttachmentContext> {
    const context = await this.context(scope, selection);
    const operation = selection.command.messageId === null ? 'upload' : 'attach';
    const integrationProof = await this.owners.scopes.issue(scope, selection.proof, operation);
    return { context, integrationProof };
  }
}
