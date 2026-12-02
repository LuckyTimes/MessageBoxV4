import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { MediaDeliveryQuery } from '@app/contracts';
import { DialogEmbedFacade } from '#modules/integrations';
import {
  AttachmentReads,
  MediaDeliverySessions,
  mediaDeliveryLocks,
  type IntegratedMediaDelivery,
  type IntegratedMediaRequest,
  type IntegratedMediaPrincipal,
} from '#modules/media-entrypoints';
import {
  InvalidMediaRangeError,
  type MediaDeliveryState,
  type PreparedMediaDelivery,
} from '#modules/media';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockKey, TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { DialogOwners, dialogCredential, type DialogHeaders } from './dialog-embed-api.js';

export type DialogAttachmentInput = Readonly<{
  headers: DialogHeaders;
  attachmentId: string;
  query: MediaDeliveryQuery;
  signal: AbortSignal;
}>;

type Selection = Readonly<{
  proof: object;
  revision: number;
  target: IntegratedMediaRequest['target'];
  accounts: readonly string[];
  signal: AbortSignal;
}>;

class AttachmentScopeConflict extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';

  constructor() {
    super('Refresh the dialogue snapshot.');
  }
}

function tenantLock(tenantId: string): LockKey {
  // D03 session admission reads the owning row under T10 exclusive.
  return {
    rank: 10,
    namespace: 'tenant-authority',
    tenantId,
    resourceId: tenantId,
    mode: 'exclusive',
  };
}

@Injectable()
export class DialogAttachmentAdmission {
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly runner: TransactionRunner,
    private readonly owners: DialogOwners,
    private readonly reads: AttachmentReads,
  ) {}

  async select(input: DialogAttachmentInput): Promise<Selection> {
    const { headers, query, attachmentId, signal } = input;
    signal.throwIfAborted();
    const proof = await this.dialog.bearer(dialogCredential(headers, 'Bearer'), 'read');
    const { tenantId } = this.dialog.resolve(proof);
    const state = await this.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [tenantLock(tenantId)],
        signal,
      },
      (scope) => this.dialog.current(scope, proof),
    );
    if (state.scopeRevision > 1 && headers.revision !== String(state.scopeRevision))
      throw new AttachmentScopeConflict();
    const target = {
      subjectId: state.subjectId,
      attachmentId,
      expectedGeneration: query.dialog_generation,
      messageId: query.message_id?.toLowerCase() ?? null,
    };
    const selection = { proof, target, revision: state.scopeRevision, signal, accounts: [] };
    const discovery = { ...selection, target: { ...target, messageId: null } };
    const accounts = await this.run(discovery, async (scope) =>
      this.reads.discover(scope, await this.context(scope, discovery), discovery.target),
    );
    return { ...selection, accounts };
  }

  run<T>(selection: Selection, work: (scope: TransactionScope) => Promise<T>): Promise<T> {
    const { proof, target, accounts, signal } = selection;
    const { tenantId } = this.dialog.resolve(proof);
    const locks = mediaDeliveryLocks(tenantId, target, accounts).map((lock) =>
      lock.rank === 10 ? tenantLock(tenantId) : lock,
    );
    return this.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks,
        signal,
      },
      work,
    );
  }

  private async context(scope: TransactionScope, selection: Selection): Promise<unknown> {
    const { proof, target, revision } = selection;
    const current = await this.dialog.current(scope, proof);
    if (current.subjectId !== target.subjectId || current.scopeRevision !== revision)
      throw new AttachmentScopeConflict();
    return this.owners.access.resolveCurrentContext(scope, { kind: 'dialog_iframe', proof });
  }

  async principal(
    scope: TransactionScope,
    selection: Selection,
  ): Promise<IntegratedMediaPrincipal> {
    return {
      context: await this.context(scope, selection),
      integrationProof: await this.owners.scopes.issue(scope, selection.proof, 'media'),
      revocationContext: selection.proof,
    };
  }
}

type ContentRequest = Readonly<{ method: 'GET' | 'HEAD'; range: string | undefined }>;
type ContentResponse = Readonly<{
  send: (
    content: PreparedMediaDelivery,
    publish: (write: () => boolean) => Promise<boolean>,
  ) => Promise<void>;
  unsatisfiable: (error: InvalidMediaRangeError) => void;
}>;

@Injectable()
export class DialogAttachmentDelivery {
  constructor(
    private readonly admission: DialogAttachmentAdmission,
    private readonly media: MediaDeliverySessions,
  ) {}

  async describe(
    input: DialogAttachmentInput,
    write: (state: MediaDeliveryState) => void,
  ): Promise<void> {
    const selected = await this.admission.select(input);
    await this.admission.run(selected, async (scope) => {
      const principal = await this.admission.principal(scope, selected);
      await this.media.describeInScope(scope, principal, {
        request: { target: selected.target, surface: 'metadata', method: 'GET' },
        publish: (state) => {
          selected.signal.throwIfAborted();
          write(state);
        },
      });
    });
  }

  async content(
    input: DialogAttachmentInput,
    request: ContentRequest,
    response: ContentResponse,
  ): Promise<void> {
    const selected = await this.admission.select(input);
    let active: IntegratedMediaDelivery | undefined;
    try {
      await this.admission.run(selected, async (scope) => {
        active = await this.prepare(scope, selected, request, response.unsatisfiable);
      });
      const prepared = active;
      if (prepared)
        await response.send(prepared.content, (write) =>
          this.admission.run(selected, async (scope) => {
            const principal = await this.admission.principal(scope, selected);
            return this.media.publishInScope(scope, principal, {
              active: prepared,
              write: () => {
                selected.signal.throwIfAborted();
                return write();
              },
            });
          }),
        );
    } finally {
      if (active) this.media.close(active);
    }
  }

  private async prepare(
    scope: TransactionScope,
    selection: Selection,
    request: ContentRequest,
    unsatisfiable: ContentResponse['unsatisfiable'],
  ): Promise<IntegratedMediaDelivery | undefined> {
    const principal = await this.admission.principal(scope, selection);
    const target = selection.target;
    try {
      return await this.media.prepareInScope(scope, principal, {
        request: { target, surface: 'content', method: request.method },
        range: request.range,
      });
    } catch (error) {
      if (!(error instanceof InvalidMediaRangeError)) throw error;
      // The authorized length in the 416 header also needs a publication fence.
      await this.media.describeInScope(scope, principal, {
        request: { target, surface: 'metadata', method: 'GET' },
        publish: () => {
          selection.signal.throwIfAborted();
          unsatisfiable(error);
        },
      });
      return undefined;
    }
  }
}
