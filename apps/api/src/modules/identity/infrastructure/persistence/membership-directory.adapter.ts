import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { MembershipDeniedError } from '../../domain/memberships.js';
import {
  MembershipDirectoryFacade,
  type MembershipDirectoryQuery,
  type MembershipDirectoryPage,
} from '../../application/membership-directory.facade.js';
import { identityUsers, identityMemberships } from './memberships.table.js';

@Injectable()
export class DrizzleMembershipDirectory extends MembershipDirectoryFacade {
  constructor(
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly runner: TransactionRunner,
  ) {
    super();
  }

  async list(
    scope: TransactionScope,
    query: MembershipDirectoryQuery,
  ): Promise<MembershipDirectoryPage> {
    const input = { ...query };
    validateQuery(input);
    const connection = this.connection(scope);
    const rows = await connection
      .select({
        id: identityUsers.id,
        email: identityUsers.email,
        name: identityUsers.name,
        role: identityMemberships.role,
        userEnabled: identityUsers.enabled,
        membershipEnabled: identityMemberships.enabled,
        hasOwnerGrant: identityMemberships.hasOwnerGrant,
        configVersion: identityMemberships.configVersion,
      })
      .from(identityUsers)
      .innerJoin(
        identityMemberships,
        and(
          eq(identityMemberships.tenantId, identityUsers.tenantId),
          eq(identityMemberships.userId, identityUsers.id),
        ),
      )
      .where(
        and(
          eq(identityUsers.tenantId, scope.tenantId),
          input.afterUserId === undefined ? undefined : gt(identityUsers.id, input.afterUserId),
        ),
      )
      .orderBy(asc(identityUsers.id))
      .limit(input.limit + 1);
    this.connection(scope);
    const items = rows.slice(0, input.limit).map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      enabled: row.userEnabled && row.membershipEnabled,
      hasOwnerGrant: row.hasOwnerGrant,
      configVersion: row.configVersion.toString(),
    }));
    return {
      items,
      nextAfterUserId: rows.length > input.limit ? (items.at(-1)?.id ?? null) : null,
    };
  }

  private connection(scope: TransactionScope) {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }
}

function validateQuery(input: MembershipDirectoryQuery): void {
  if (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 100)
    throw new MembershipDeniedError();
  if (
    input.afterUserId !== undefined &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(input.afterUserId)
  )
    throw new MembershipDeniedError();
}
