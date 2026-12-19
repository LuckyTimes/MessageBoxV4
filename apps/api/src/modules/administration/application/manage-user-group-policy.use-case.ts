import { CabinetSsoFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { adminRead, adminPrincipal, prepareAdminMutation } from './cabinet-credentials.js';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  AccessFacade,
  UserGroupPolicyFacade,
  UserGroupPolicyVersionConflictError,
  type UserGroupPolicyCommand,
  type UserGroupPolicySnapshot,
} from '#modules/access';
import {
  IdentityFacade,
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
  LocalMutationSessionFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import { AuditFacade } from '#modules/audit';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type {
  TransactionScope,
  TrustedTenantBinding,
  LockMode,
} from '#platform/database/transaction-scope';
import { UserPolicyAccountFacts } from './user-policy-account-facts.js';

function snapshotCommand(command: UserGroupPolicyCommand): UserGroupPolicyCommand {
  if (command.kind === 'groups')
    return Object.freeze({ ...command, groupIds: Object.freeze([...command.groupIds]) });
  const policy =
    command.policy.mode === 'inherit'
      ? Object.freeze({ mode: 'inherit' } as const)
      : Object.freeze({
          mode: 'selected' as const,
          accountIds: Object.freeze([...command.policy.accountIds]),
        });
  return Object.freeze({ ...command, policy });
}
function requireVersions(command: UserGroupPolicyCommand, current: UserGroupPolicySnapshot): void {
  if (
    command.expectedIdentityConfigVersion !== current.identityConfigVersion ||
    command.expectedAccessConfigVersion !== current.accessConfigVersion
  )
    throw new UserGroupPolicyVersionConflictError();
}
function requiredAccounts(command: UserGroupPolicyCommand, current: UserGroupPolicySnapshot) {
  if (command.kind === 'policy')
    return command.policy.mode === 'selected' ? command.policy.accountIds : [];
  const unchanged =
    command.groupIds.length === current.groupIds.length &&
    command.groupIds.every((id) => current.groupIds.includes(id));
  return unchanged || current.policy.mode === 'inherit' ? [] : current.policy.accountIds;
}

@Injectable()
export class UserGroupPolicyChanges {
  constructor(
    private readonly identity: IdentityFacade,
    private readonly audit: AuditFacade,
  ) {}
  async apply(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    input: Readonly<{ command: UserGroupPolicyCommand; correlationId: string }>,
  ): Promise<void> {
    await this.identity.updateMembership(scope, {
      userId: input.command.userId,
      expectedConfigVersion: BigInt(input.command.expectedIdentityConfigVersion),
      patch: {},
    });
    await this.audit.execute(scope, binding, {
      schemaVersion: 1,
      id: randomUUID(),
      tenantId: binding.tenantId,
      actorId: binding.actorId,
      entityId: input.command.userId,
      correlationId: input.correlationId,
      occurredAt: new Date().toISOString(),
      action: 'admin.change',
      level: 'info',
      outcome: 'staged',
      reason: 'none',
    });
  }
}
@Injectable()
export class UserGroupPolicyCommands {
  constructor(
    private readonly access: AccessFacade,
    private readonly policy: UserGroupPolicyFacade,
    private readonly accounts: UserPolicyAccountFacts,
    private readonly changes: UserGroupPolicyChanges,
  ) {}
  async read(
    scope: TransactionScope,
    proof: unknown,
    userId: string,
  ): Promise<UserGroupPolicySnapshot> {
    const context = await this.access.resolveCurrentContext(scope, adminPrincipal(proof));
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: 'user_group_policy_read',
      targetUserIds: [userId],
    });
    return this.policy.read(scope, permission, { userId });
  }
  async execute(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      command: UserGroupPolicyCommand;
      discovered: UserGroupPolicySnapshot;
      binding: TrustedTenantBinding;
      correlationId: string;
    }>,
  ): Promise<UserGroupPolicySnapshot> {
    const { command } = input;
    const context = await this.access.resolveCurrentContext(scope, adminPrincipal(proof));
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: command.kind === 'groups' ? 'user_groups_replace' : 'user_send_policy_set',
      targetUserIds: [command.userId],
    });
    const current = await this.read(scope, proof, command.userId);
    requireVersions(command, input.discovered);
    requireVersions(command, current);
    const owners = await this.accounts.execute(
      scope,
      command.userId,
      requiredAccounts(command, current),
    );
    const result = await this.policy.change(scope, permission, { command, owners });
    if (result.changed) await this.changes.apply(scope, input.binding, input);
    await this.access.revalidateAdministration(scope, permission);
    return this.read(scope, proof, command.userId);
  }
}
@Injectable()
export class UserGroupPolicyQuery {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly runner: TransactionRunner,
    private readonly commands: UserGroupPolicyCommands,
  ) {}
  async execute(headers: LocalMutationHeaders, userId: string): Promise<UserGroupPolicySnapshot> {
    const snapshot = Object.freeze({ ...headers });
    const target = userId;
    const full = snapshot.authorization === undefined
      ? null
      : await adminRead(snapshot, this.cabinet, this.config);
    const proof = full?.proof ?? (await this.cookies.verify(snapshot));
    const binding = full?.binding ?? this.authentication.resolve(proof);
    return this.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: binding.tenantId,
            resourceId: binding.tenantId,
            mode: 'shared',
          },
        ],
      },
      (scope) => this.commands.read(scope, full ?? proof, target),
    );
  }
}
@Injectable()
export class UserGroupPolicyHttpUseCase {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly sessions: LocalMutationSessionFacade,
    private readonly runner: TransactionRunner,
    private readonly commands: UserGroupPolicyCommands,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    command: UserGroupPolicyCommand,
    correlationId: string,
  ): Promise<UserGroupPolicySnapshot> {
    const rawHeaders = Object.freeze({ ...headers });
    const snapshot = snapshotCommand(command);
    const correlation = correlationId;
    const discovered = await this.withMutation(rawHeaders, 'shared', (scope, proof) =>
      this.commands.read(scope, proof, snapshot.userId),
    );
    requireVersions(snapshot, discovered);
    return this.withMutation(rawHeaders, 'exclusive', (scope, proof, binding) =>
      this.commands.execute(scope, proof, {
        command: snapshot,
        discovered,
        binding,
        correlationId: correlation,
      }),
    );
  }
  private async withMutation<T>(
    headers: LocalMutationHeaders,
    mode: LockMode,
    work: (scope: TransactionScope, proof: object, binding: TrustedTenantBinding) => Promise<T>,
  ): Promise<T> {
    const session = await prepareAdminMutation(
      headers, this.sessions, this.cabinet, this.config,
    );
    try {
      const { proof, binding, credential } = session;
      return await this.runner.run(
        {
          admission: proof,
          operationId: randomUUID(),
          locks: [
            {
              rank: 10,
              namespace: 'tenant-authority',
              tenantId: binding.tenantId,
              resourceId: binding.tenantId,
              mode,
            },
          ],
        },
        async (scope) => {
          const result = await work(scope, credential, binding);
          await session.revalidate(scope);
          return result;
        },
      );
    } finally {
      session.finish();
    }
  }
}
