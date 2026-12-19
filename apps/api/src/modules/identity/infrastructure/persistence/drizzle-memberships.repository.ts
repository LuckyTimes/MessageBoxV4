import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, ne, inArray, isNull, asc, sql } from 'drizzle-orm';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  IdentityChangeIntentsFacade,
  type IdentityIntentConsumer,
  type IdentityChangeIntent,
} from '../../application/change-intents.facade.js';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { requirePinnedEmailCollation, emailCollationCheckSql } from './credential-lookup.js';
import { MembershipRepositoryFactory } from '../../application/memberships.js';
import { PasswordCodec } from '../../application/password-codec.js';
import {
  MembershipRepository,
  type PersistMembershipChange,
} from '../../domain/memberships.repository.js';
import {
  Membership,
  MembershipConflictError,
  MembershipDeniedError,
} from '../../domain/memberships.js';
import { identityUsers, identityMemberships, identityCredentials } from './memberships.table.js';
import { identityChangeIntents, identityIntentReceipts } from './change-intents.table.js';
import { restoreMembership } from './memberships.mapper.js';

@Injectable()
export class DrizzleMembershipRepositoryFactory extends MembershipRepositoryFactory {
  constructor(
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly codec: PasswordCodec,
  ) {
    super();
  }
  bind(scope: TransactionScope, binding: TrustedTenantBinding): MembershipRepository {
    return new BoundMembershipRepository(
      () => this.database.resolve(scope, binding),
      binding,
      this.codec,
    );
  }
}
class BoundMembershipRepository extends MembershipRepository {
  constructor(
    private readonly connection: () => DatabaseConnection,
    private readonly binding: TrustedTenantBinding,
    private readonly codec: PasswordCodec,
  ) {
    super();
  }

  async find(userId: string): Promise<Membership | null> {
    return (await this.findMany([userId]))[0] ?? null;
  }

  async findMany(userIds: readonly string[]): Promise<readonly Membership[]> {
    const selectedUserIds = [...userIds];
    if (
      selectedUserIds.some((userId) => userId.length === 0) ||
      selectedUserIds.length < 1 ||
      selectedUserIds.length > 100 ||
      new Set(selectedUserIds).size !== selectedUserIds.length
    )
      throw new MembershipDeniedError();
    await this.checkCollation();
    const rows = await this.connection()
      .select({
        user: identityUsers,
        membership: identityMemberships,
        credential: identityCredentials,
      })
      .from(identityUsers)
      .innerJoin(
        identityMemberships,
        and(
          eq(identityMemberships.tenantId, identityUsers.tenantId),
          eq(identityMemberships.userId, identityUsers.id),
        ),
      )
      .innerJoin(
        identityCredentials,
        and(
          eq(identityCredentials.tenantId, identityUsers.tenantId),
          eq(identityCredentials.userId, identityUsers.id),
        ),
      )
      .where(
        and(
          eq(identityUsers.tenantId, this.binding.tenantId),
          inArray(identityUsers.id, selectedUserIds),
        ),
      )
      .limit(selectedUserIds.length + 1);
    if (rows.length > selectedUserIds.length) throw new MembershipDeniedError();
    return rows.map((row) =>
      restoreMembership(row, this.codec.supports(row.credential.encodedHash)),
    );
  }

  async countOtherEligibleOwners(userId: string): Promise<number> {
    await this.checkCollation();
    const rows = await this.connection()
      .select({ encodedHash: identityCredentials.encodedHash })
      .from(identityUsers)
      .innerJoin(
        identityMemberships,
        and(
          eq(identityMemberships.tenantId, identityUsers.tenantId),
          eq(identityMemberships.userId, identityUsers.id),
        ),
      )
      .innerJoin(
        identityCredentials,
        and(
          eq(identityCredentials.tenantId, identityUsers.tenantId),
          eq(identityCredentials.userId, identityUsers.id),
        ),
      )
      .where(
        and(
          eq(identityUsers.tenantId, this.binding.tenantId),
          ne(identityUsers.id, userId),
          eq(identityUsers.enabled, true),
          eq(identityMemberships.enabled, true),
          eq(identityMemberships.hasOwnerGrant, true),
          eq(identityMemberships.role, 'tenant_admin'),
        ),
      );
    return rows.filter((row) => this.codec.supports(row.encodedHash)).length;
  }

  async save(member: Membership, change: PersistMembershipChange): Promise<void> {
    await this.checkCollation();
    const state = member.snapshot();
    if (state.tenantId !== this.binding.tenantId || change.actorUserId !== this.binding.actorId)
      throw new MembershipDeniedError();
    const changed = await this.connection()
      .update(identityMemberships)
      .set({
        role: state.role,
        enabled: state.membershipEnabled,
        hasOwnerGrant: state.hasOwnerGrant,
        configVersion: state.configVersion,
        membershipRevision: state.membershipRevision,
        authRevision: state.authRevision,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(identityMemberships.tenantId, this.binding.tenantId),
          eq(identityMemberships.userId, state.userId),
          eq(identityMemberships.configVersion, change.expectedConfigVersion),
        ),
      )
      .returning({ id: identityMemberships.id });
    if (changed.length !== 1) throw new MembershipConflictError();
    await this.connection()
      .update(identityUsers)
      .set({ name: state.name, enabled: state.userEnabled, updatedAt: new Date() })
      .where(
        and(eq(identityUsers.tenantId, this.binding.tenantId), eq(identityUsers.id, state.userId)),
      );
    await this.saveCredential(state, change.encodedCredential);
    await this.connection()
      .insert(identityChangeIntents)
      .values({
        id: change.eventId,
        tenantId: state.tenantId,
        actorUserId: change.actorUserId,
        userId: state.userId,
        reason:
          change.reason ??
          (change.encodedCredential === undefined ? 'membership_changed' : 'credential_changed'),
        configVersion: state.configVersion,
        membershipRevision: state.membershipRevision,
        credentialRevision: state.credentialRevision,
        authRevision: state.authRevision,
      });
  }

  private async checkCollation(): Promise<void> {
    const result = await this.connection().execute(sql.raw(emailCollationCheckSql));
    requirePinnedEmailCollation(result.rows);
  }

  private async saveCredential(
    state: ReturnType<Membership['snapshot']>,
    encodedCredential?: string,
  ): Promise<void> {
    if (encodedCredential === undefined) return;
    if (!this.codec.supports(encodedCredential)) throw new MembershipDeniedError();
    const changed = await this.connection()
      .update(identityCredentials)
      .set({
        encodedHash: encodedCredential,
        credentialRevision: state.credentialRevision,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(identityCredentials.tenantId, this.binding.tenantId),
          eq(identityCredentials.userId, state.userId),
          eq(identityCredentials.credentialRevision, state.credentialRevision - 1n),
        ),
      )
      .returning({ id: identityCredentials.id });
    if (changed.length !== 1) throw new MembershipConflictError();
  }
}

@Injectable()
export class DrizzleIdentityChangeIntents extends IdentityChangeIntentsFacade {
  constructor(
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly runner: TransactionRunner,
  ) {
    super();
  }
  async pending(
    scope: TransactionScope,
    input: Readonly<{ consumer: IdentityIntentConsumer; limit: number }>,
  ): Promise<readonly IdentityChangeIntent[]> {
    requireConsumer(input.consumer);
    if (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 100)
      throw new MembershipDeniedError();
    const rows = await this.connection(scope, 'shared')
      .select({ intent: identityChangeIntents })
      .from(identityChangeIntents)
      .leftJoin(
        identityIntentReceipts,
        and(
          eq(identityIntentReceipts.tenantId, identityChangeIntents.tenantId),
          eq(identityIntentReceipts.eventId, identityChangeIntents.id),
          eq(identityIntentReceipts.consumer, input.consumer),
        ),
      )
      .where(
        and(eq(identityChangeIntents.tenantId, scope.tenantId), isNull(identityIntentReceipts.id)),
      )
      .orderBy(asc(identityChangeIntents.createdAt), asc(identityChangeIntents.id))
      .limit(input.limit);
    this.connection(scope, 'shared');
    return rows.map(({ intent }) => ({
      id: intent.id,
      tenantId: intent.tenantId,
      actorUserId: intent.actorUserId,
      userId: intent.userId,
      sessionId: intent.sessionId,
      reason: intent.reason,
      configVersion: intent.configVersion,
      membershipRevision: intent.membershipRevision,
      credentialRevision: intent.credentialRevision,
      authRevision: intent.authRevision,
    }));
  }
  async acknowledge(
    scope: TransactionScope,
    input: Readonly<{ consumer: IdentityIntentConsumer; eventId: string }>,
  ): Promise<void> {
    const { consumer, eventId } = input;
    requireConsumer(consumer);
    const database = this.connection(scope, 'exclusive');
    const event = await database
      .select({ id: identityChangeIntents.id })
      .from(identityChangeIntents)
      .where(
        and(
          eq(identityChangeIntents.tenantId, scope.tenantId),
          eq(identityChangeIntents.id, eventId),
        ),
      )
      .limit(1);
    if (event.length !== 1) throw new MembershipDeniedError();
    await database
      .insert(identityIntentReceipts)
      .values({
        id: randomUUID(),
        tenantId: scope.tenantId,
        eventId: eventId,
        consumer: consumer,
      })
      .onConflictDoNothing();
    this.connection(scope, 'exclusive');
  }
  private connection(scope: TransactionScope, mode: 'shared' | 'exclusive'): DatabaseConnection {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
    return this.database.resolve(scope, binding);
  }
}

function requireConsumer(value: unknown): asserts value is IdentityIntentConsumer {
  if (value !== 'realtime') throw new MembershipDeniedError();
}
