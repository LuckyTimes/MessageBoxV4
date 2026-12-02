import { Injectable } from '@nestjs/common';
import {
  AccessFacade,
  SessionResourceAuthorityFacade,
  type SessionResourceFacts,
} from '#modules/access';
import { ConnectionFacade, type ProviderAccount } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DialogSessionRepository } from './dialog-session.repository.js';
import { MessageReadUnavailableError } from '../domain/message-reads.js';

type Entry = Readonly<{
  scope: TransactionScope;
  administration: object;
  resource: object;
  accountId: string | null;
}>;
export type CheckedProviderBoundaryAuthority = Readonly<{
  actorId: string;
  resource: SessionResourceFacts;
  account: ProviderAccount | null;
}>;
/** Private permission binds genuine local admin and the current owning resource to one scope. */
@Injectable()
export class ProviderReadBoundaryAuthority {
  private readonly permissions = new WeakMap<object, Entry>();
  constructor(
    private readonly access: AccessFacade,
    private readonly resources: SessionResourceAuthorityFacade,
    private readonly sessions: DialogSessionRepository,
    private readonly connections: ConnectionFacade,
  ) {}
  async authorize(
    scope: TransactionScope,
    proof: unknown,
    request: Readonly<{ subjectId: string; accountId: string | null }>,
  ): Promise<object> {
    const target = Object.freeze({ ...request });
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const administration = await this.access.authorizeAdministration(scope, context, {
      operation: 'provider_read_boundary',
      targetUserIds: [],
    });
    const loaded = await this.sessions.load(scope, target.subjectId);
    if (!loaded) throw new MessageReadUnavailableError();
    // Replay permission checks current readability even for an archived subject.
    // Command CAS is deliberately checked separately, only for a new journal entry.
    const resource = await this.resources.authorizeReplay(scope, context, loaded.proof, {
      expectedGeneration: loaded.subject.dialogGeneration,
    });
    const permission = Object.freeze({});
    this.permissions.set(
      permission,
      Object.freeze({
        scope,
        administration,
        resource,
        accountId: target.accountId,
      }),
    );
    await this.revalidate(scope, permission);
    return permission;
  }
  async revalidate(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedProviderBoundaryAuthority> {
    const entry =
      typeof permission === 'object' && permission !== null
        ? this.permissions.get(permission)
        : undefined;
    if (entry?.scope !== scope) throw new MessageReadUnavailableError();
    const admin = await this.access.revalidateAdministration(scope, entry.administration);
    if (admin.operation !== 'provider_read_boundary' || admin.tenantId !== scope.tenantId)
      throw new MessageReadUnavailableError();
    const current = await this.resources.revalidateReplay(scope, entry.resource);
    if (current.actorUserId !== admin.actorUserId) throw new MessageReadUnavailableError();
    const account =
      entry.accountId === null ? null : await this.connections.findCurrent(scope, entry.accountId);
    if (entry.accountId !== null) this.requireAccount(account, scope, entry.accountId);
    await this.access.revalidateAdministration(scope, entry.administration);
    await this.resources.revalidateReplay(scope, entry.resource);
    return Object.freeze({ actorId: admin.actorUserId, resource: current.resource, account });
  }
  private requireAccount(
    account: ProviderAccount | null,
    scope: TransactionScope,
    id: string,
  ): void {
    if (
      account?.id !== id ||
      account.tenantId !== scope.tenantId ||
      account.provider !== 'telegram' ||
      account.nativeBinding === null
    )
      throw new MessageReadUnavailableError();
  }
}
