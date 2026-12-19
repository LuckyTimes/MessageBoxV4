import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { CabinetSsoFacade, DialogEmbedFacade } from '#modules/integrations';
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

type MediaTarget = IntegratedMediaRequest['target'];
/** The cabinet route supplies a subject ID. The dialog route takes it only from the scoped session. */
export type IframeMediaTarget = Omit<MediaTarget, 'subjectId'> &
  Readonly<{ subjectId: string | null }>;
type IframeAttachmentInput = Readonly<{
  headers: DialogHeaders;
  target: IframeMediaTarget;
  signal: AbortSignal;
}>;

type Admission = Readonly<{
  proof: object;
  tenantId: string;
  subjectId: string;
}> &
  (Readonly<{ kind: 'full_iframe' }> | Readonly<{ kind: 'dialog_iframe'; revision: number }>);

type Selection = Readonly<{
  admission: Admission;
  target: MediaTarget;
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
export class IframeAttachmentCredentials {
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly cabinet: CabinetSsoFacade,
    private readonly runner: TransactionRunner,
  ) {}

  async read(input: IframeAttachmentInput): Promise<Admission> {
    const { headers, target, signal } = input;
    signal.throwIfAborted();
    const credential = dialogCredential(headers, 'Bearer');
    if (target.subjectId !== null) {
      const proof = await this.cabinet.bearerProof(credential);
      const { tenantId } = this.cabinet.resolve(proof);
      return { kind: 'full_iframe', proof, tenantId, subjectId: target.subjectId };
    }
    const proof = await this.dialog.bearer(credential, 'read');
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
    return {
      kind: 'dialog_iframe',
      proof,
      tenantId,
      subjectId: state.subjectId,
      revision: state.scopeRevision,
    };
  }

  async checkDialogBinding(scope: TransactionScope, admission: Admission): Promise<void> {
    if (admission.kind !== 'dialog_iframe') return;
    const current = await this.dialog.current(scope, admission.proof);
    if (current.subjectId !== admission.subjectId || current.scopeRevision !== admission.revision)
      throw new AttachmentScopeConflict();
  }
}

@Injectable()
export class IframeAttachmentAdmission {
  constructor(
    private readonly credentials: IframeAttachmentCredentials,
    private readonly runner: TransactionRunner,
    private readonly owners: DialogOwners,
    private readonly reads: AttachmentReads,
  ) {}

  async select(input: IframeAttachmentInput): Promise<Selection> {
    const admission = await this.credentials.read(input);
    const target = { ...input.target, subjectId: admission.subjectId };
    const selection = { admission, target, signal: input.signal, accounts: [] };
    const discovery = { ...selection, target: { ...target, messageId: null } };
    const accounts = await this.run(discovery, async (scope) =>
      this.reads.discover(scope, await this.context(scope, discovery), discovery.target),
    );
    return { ...selection, accounts };
  }

  run<T>(selection: Selection, work: (scope: TransactionScope) => Promise<T>): Promise<T> {
    const { admission, target, accounts, signal } = selection;
    const { tenantId, proof } = admission;
    const locks = mediaDeliveryLocks(tenantId, target, accounts).map((lock) =>
      lock.rank === 10 && admission.kind === 'dialog_iframe' ? tenantLock(tenantId) : lock,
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
    await this.credentials.checkDialogBinding(scope, selection.admission);
    return this.owners.access.resolveCurrentContext(scope, selection.admission);
  }

  async principal(
    scope: TransactionScope,
    selection: Selection,
  ): Promise<IntegratedMediaPrincipal> {
    const { kind, proof } = selection.admission;
    return {
      context: await this.context(scope, selection),
      integrationProof:
        kind === 'full_iframe'
          ? await this.owners.scopes.issueCabinetMedia(scope, proof)
          : await this.owners.scopes.issue(scope, proof, 'media'),
      revocationContext: proof,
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
export class IframeAttachmentDelivery {
  constructor(
    private readonly admission: IframeAttachmentAdmission,
    private readonly media: MediaDeliverySessions,
  ) {}

  async describe(
    input: IframeAttachmentInput,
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
    input: IframeAttachmentInput,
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
