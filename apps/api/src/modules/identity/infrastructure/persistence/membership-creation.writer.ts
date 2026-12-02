import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { MembershipCreationWriter } from '../../application/membership-creation.js';
import {
  MembershipDeniedError,
  MembershipConflictError,
  type MembershipState,
} from '../../domain/memberships.js';
import { identityUsers, identityMemberships, identityCredentials } from './memberships.table.js';
import { identityChangeIntents } from './change-intents.table.js';
import { requirePinnedEmailCollation, emailCollationCheckSql } from './credential-lookup.js';

@Injectable()
export class DrizzleMembershipCreationWriter extends MembershipCreationWriter {
  constructor(@Inject(DATABASE) private readonly database: TenantDatabase) {
    super();
  }
  async create(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    input: Readonly<{ membership: MembershipState; encodedCredential: string }>,
  ): Promise<void> {
    const member = input.membership;
    if (member.tenantId !== binding.tenantId) throw new MembershipDeniedError();
    const connection = this.database.resolve(scope, binding);
    const collation = await connection.execute(sql.raw(emailCollationCheckSql));
    requirePinnedEmailCollation(collation.rows);
    await this.createUser(connection, member);
    await connection.insert(identityMemberships).values({
      id: member.membershipId,
      tenantId: member.tenantId,
      userId: member.userId,
      role: member.role,
      enabled: member.membershipEnabled,
      hasOwnerGrant: member.hasOwnerGrant,
      configVersion: member.configVersion,
      membershipRevision: member.membershipRevision,
      authRevision: member.authRevision,
    });
    await connection.insert(identityCredentials).values({
      id: randomUUID(),
      tenantId: member.tenantId,
      userId: member.userId,
      encodedHash: input.encodedCredential,
      credentialRevision: member.credentialRevision,
    });
    await connection.insert(identityChangeIntents).values({
      id: randomUUID(),
      tenantId: member.tenantId,
      actorUserId: binding.actorId,
      userId: member.userId,
      reason: 'membership_created',
      configVersion: member.configVersion,
      membershipRevision: member.membershipRevision,
      credentialRevision: member.credentialRevision,
      authRevision: member.authRevision,
    });
    this.database.resolve(scope, binding);
  }
  private async createUser(connection: DatabaseConnection, member: MembershipState): Promise<void> {
    const inserted = await connection
      .insert(identityUsers)
      .values({
        id: member.userId,
        tenantId: member.tenantId,
        email: member.email,
        name: member.name,
        enabled: member.userEnabled,
      })
      .onConflictDoNothing()
      .returning({ id: identityUsers.id });
    if (inserted.length !== 1) throw new MembershipConflictError();
  }
}
