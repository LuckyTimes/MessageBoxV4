import type { IncomingMessage } from 'node:http';
import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  CabinetRead,
  requireCabinetReadOrigin,
  actionHeaders,
  type PrivateDeliveryHeaders,
  type PrivateDeliveryMutationHeaders,
  resolveWorkspaceRead,
  WorkspaceReadDeniedError,
  type WorkspaceRead,
} from './cabinet-credentials.js';
import { MessageBoxDialogRevision } from '@app/contracts';
import {
  LocalMutationSessionFacade,
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
} from '#modules/identity';
import {
  CabinetRequestFacade,
  CabinetSsoFacade,
  DialogEmbedFacade,
} from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { SessionConflictError } from '../domain/dialog-sessions.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';

type DeliverySession = Readonly<{
  proof: object;
  binding: TrustedTenantBinding;
  dialogVoiceBinding?: string;
  cabinetVoiceBinding?: string;
  revalidate: (scope: TransactionScope) => Promise<void>;
}>;

export function dialogVoiceCredentialBinding(token: string, scopeRevision: number): string {
  return createHash('sha256')
    .update(JSON.stringify(['dialog_iframe', token, scopeRevision]))
    .digest('hex');
}

function bearer(headers: PrivateDeliveryHeaders): string | undefined {
  const token =
    typeof headers.authorization === 'string'
      ? /^Bearer ((?:mbdb1|mbs1)\.[A-Za-z0-9_.-]{1,250})$/u.exec(headers.authorization)?.[1]
      : undefined;
  return token;
}

export {
  CabinetRead,
  actionHeaders,
  resolveWorkspaceRead,
  workspaceRead,
  type WorkspaceRead,
  type PrivateDeliveryHeaders,
  type PrivateDeliveryMutationHeaders,
} from './cabinet-credentials.js';

@Injectable()
export class PrivateDeliveryCredentials {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    readonly cabinet: CabinetSsoFacade,
    private readonly dialog: DialogEmbedFacade,
    private readonly config: AppConfig,
  ) {}

  get publicOrigin(): string | undefined {
    return this.config.localAuthPublicOrigin;
  }

  async verifyWorkspaceRead(
    request: Pick<IncomingMessage, 'method' | 'headers' | 'headersDistinct'>,
    local: LocalCookieAuthenticationFacade,
  ): Promise<object> {
    const { cookie, authorization } = request.headers;
    if (authorization === undefined) return local.verify({ cookie, authorization });
    if (request.method !== 'GET') throw new WorkspaceReadDeniedError();
    const token = CabinetRequestFacade.bearer(
      CabinetRequestFacade.headers(request),
      this.publicOrigin,
      false,
    );
    const proof = await this.cabinet.bearerProof(token);
    const { tenantId, actorId } = this.cabinet.resolve(proof);
    return Object.freeze(
      new CabinetRead(proof, tenantId, actorId, (scope) =>
        this.cabinet.requireSession(scope, proof),
      ),
    );
  }

  async verifyCabinetPost(request: IncomingMessage): Promise<CabinetRead> {
    if (request.method !== 'POST') throw new WorkspaceReadDeniedError();
    const token = CabinetRequestFacade.bearer(
      CabinetRequestFacade.headers(request),
      this.publicOrigin,
      true,
    );
    const proof = await this.cabinet.bearerProof(token);
    const { tenantId, actorId } = this.cabinet.resolve(proof);
    return new CabinetRead(proof, tenantId, actorId, (scope) =>
      this.cabinet.requireSession(scope, proof),
    );
  }

  async integration(
    headers: PrivateDeliveryHeaders,
    mutation: boolean,
  ): Promise<DeliverySession | undefined> {
    const token = bearer(headers);
    if (headers.authorization === undefined) return undefined;
    if (!token) throw new SessionResourceUnavailableError();
    if (headers.cookie !== undefined) throw new SessionResourceUnavailableError();
    this.requireOrigin(headers.origin, mutation);
    if (token.startsWith('mbs1.')) {
      if (headers.revision !== undefined || headers.csrfToken !== undefined)
        throw new WorkspaceReadDeniedError();
      const proof = await this.cabinet.bearerProof(
        CabinetRequestFacade.bearer(headers, this.publicOrigin, mutation),
      );
      return {
        proof,
        binding: this.cabinet.resolve(proof),
        cabinetVoiceBinding: createHash('sha256')
          .update(JSON.stringify(['full_iframe', token]))
          .digest('hex'),
        revalidate: async (scope: TransactionScope) => {
          await this.cabinet.requireSession(scope, proof);
        },
      };
    }
    const revision = MessageBoxDialogRevision.safeParse(headers.revision);
    if (!revision.success) throw new SessionResourceUnavailableError();
    const proof = await this.dialog.bearer(token);
    return {
      proof,
      binding: this.dialog.resolve(proof),
      dialogVoiceBinding: dialogVoiceCredentialBinding(token, revision.data),
      revalidate: async (scope: TransactionScope) => {
        if ((await this.dialog.current(scope, proof)).scopeRevision !== revision.data)
          throw new SessionResourceUnavailableError();
      },
    };
  }

  private requireOrigin(origin: unknown, mutation: boolean): void {
    if (!mutation && origin === undefined) return;
    if (!this.config.localAuthPublicOrigin || origin !== this.config.localAuthPublicOrigin)
      throw new SessionResourceUnavailableError();
  }

  async mutate<T>(
    headers: PrivateDeliveryMutationHeaders,
    work: (session: DeliverySession) => Promise<T>,
  ): Promise<T> {
    const integrated = await this.integration(headers, true);
    if (integrated) return work(integrated);
    const intent = await this.mutations.prepare(headers);
    try {
      return await work({
        proof: this.mutations.proof(intent),
        binding: this.mutations.resolve(intent),
        revalidate: (scope) => this.mutations.revalidate(scope, intent),
      });
    } finally {
      this.mutations.finish(intent);
    }
  }

  kind(proof: unknown): 'local_cookie' | 'full_iframe' | 'dialog_iframe' {
    if (this.dialog.owns(proof)) return 'dialog_iframe';
    return this.cabinet.owns(proof) ? 'full_iframe' : 'local_cookie';
  }

  async requireSubject(scope: TransactionScope, proof: unknown, subjectId: string): Promise<void> {
    if (
      this.dialog.owns(proof) &&
      (await this.dialog.current(scope, proof)).subjectId !== subjectId
    )
      throw new SessionResourceUnavailableError();
  }
}

export type DialogActionPrincipal = Readonly<{
  kind: 'local_cookie' | 'full_iframe' | 'dialog_iframe';
  proof: unknown;
}>;

@Injectable()
export class DialogActionCredentials {
  // A revision belongs to one opaque proof, including during discovery and idempotent recovery.
  private readonly revisions = new WeakMap<object, number>();
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly local: LocalAuthenticationFacade,
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly workspace: PrivateDeliveryCredentials,
  ) {}

  verifyWorkspace(request: IncomingMessage): Promise<object> {
    return this.workspace.verifyWorkspaceRead(request, this.cookies);
  }

  async verifyRead(
    request: IncomingMessage,
    workspace?: PrivateDeliveryCredentials,
  ): Promise<object> {
    const headers = actionHeaders(request);
    if (!bearer(headers)?.startsWith('mbdb1.')) {
      if (workspace) return workspace.verifyWorkspaceRead(request, this.cookies);
      const read = await this.verifyWorkspace(request);
      return read instanceof CabinetRead ? read.proof : read;
    }
    requireCabinetReadOrigin(request.headersDistinct, this.workspace.publicOrigin);
    return this.issue(headers);
  }

  private async issue(headers: PrivateDeliveryMutationHeaders): Promise<object> {
    const token = bearer(headers);
    if (
      !token?.startsWith('mbdb1.') ||
      headers.cookie !== undefined ||
      headers.csrfToken !== undefined
    )
      throw new WorkspaceReadDeniedError();
    const revision = MessageBoxDialogRevision.safeParse(headers.revision);
    if (!revision.success) throw new SessionConflictError('VERSION_CONFLICT');
    const proof = await this.dialog.bearer(token);
    this.revisions.set(proof, revision.data);
    return proof;
  }

  async prepare(headers: PrivateDeliveryMutationHeaders): Promise<object> {
    if (bearer(headers)?.startsWith('mbs1.')) {
      const session = await this.workspace.integration(headers, true);
      if (!session) throw new WorkspaceReadDeniedError();
      return session.proof;
    }
    if (!this.workspace.publicOrigin || headers.origin !== this.workspace.publicOrigin)
      throw new WorkspaceReadDeniedError();
    return this.issue(headers);
  }

  resolve(proof: unknown): TrustedTenantBinding {
    if (this.workspace.cabinet.owns(proof)) return this.workspace.cabinet.resolve(proof);
    return this.dialog.owns(proof) ? this.dialog.resolve(proof) : this.local.resolve(proof);
  }

  session(
    credential: unknown,
  ): Readonly<{ read: WorkspaceRead | DialogActionPrincipal; tenantId: string }> {
    if (this.dialog.owns(credential))
      return {
        read: { kind: 'dialog_iframe' as const, proof: credential },
        tenantId: this.resolve(credential).tenantId,
      };
    return resolveWorkspaceRead(credential, this.local);
  }

  owns(proof: unknown): proof is object {
    return (
      typeof proof === 'object' &&
      proof !== null &&
      (this.revisions.has(proof) || this.workspace.cabinet.owns(proof))
    );
  }

  async revalidate(scope: TransactionScope, proof: object, subjectId?: string): Promise<void> {
    if (this.workspace.cabinet.owns(proof)) {
      await this.workspace.cabinet.requireSession(scope, proof);
      return;
    }
    const current = await this.dialog.current(scope, proof);
    if (current.scopeRevision !== this.revisions.get(proof))
      throw new SessionConflictError('VERSION_CONFLICT');
    if (subjectId !== undefined && current.subjectId !== subjectId)
      throw new SessionResourceUnavailableError();
  }

  async principal(
    scope: TransactionScope,
    proof: unknown,
    subjectId: string,
  ): Promise<DialogActionPrincipal> {
    if (this.workspace.cabinet.owns(proof)) {
      await this.workspace.cabinet.requireSession(scope, proof);
      return { kind: 'full_iframe', proof };
    }
    if (!this.dialog.owns(proof)) return { kind: 'local_cookie', proof };
    if (!this.owns(proof)) throw new WorkspaceReadDeniedError();
    await this.revalidate(scope, proof, subjectId);
    return { kind: 'dialog_iframe', proof };
  }
}
