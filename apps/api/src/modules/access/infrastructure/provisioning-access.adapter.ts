import { randomUUID } from 'node:crypto';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { IdentityFacade, type MembershipState } from '#modules/identity';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ProvisioningCompletionPort,
  ProvisioningCompletionRegistration,
  type ProvisioningCompletion,
  type ProvisioningCompletionIssuer,
  type ProvisioningCompletionProducer,
} from '#platform/database/platform-provisioning';
import { ProvisioningAccessFacade } from '../application/provisioning-access.facade.js';
import { AccessStateConflictError, GrantsStateRepository } from '../application/groups-policy.js';
import { SendPolicy } from '../domain/groups-policy.js';
import {
  authorityRevisions,
  userSendPolicies,
  userSendAccounts,
  userGroups,
} from './persistence/groups-policy.table.js';
import { accessChangeIntents } from './persistence/change-intents.table.js';

@Injectable()
export class ProvisioningAccessStateVerifier {
  constructor(
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {}
  async requireInitial(scope: TransactionScope, ownerId: string, eventId: string): Promise<void> {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    const database = this.database.resolve(scope, binding);
    const policies = await database
      .select()
      .from(userSendPolicies)
      .where(eq(userSendPolicies.tenantId, scope.tenantId));
    const [revision] = await database
      .select()
      .from(authorityRevisions)
      .where(eq(authorityRevisions.tenantId, scope.tenantId));
    const selections = await database
      .select({ id: userSendAccounts.id })
      .from(userSendAccounts)
      .where(eq(userSendAccounts.tenantId, scope.tenantId));
    const groups = await database
      .select({ id: userGroups.id })
      .from(userGroups)
      .where(eq(userGroups.tenantId, scope.tenantId));
    const intents = await database
      .select()
      .from(accessChangeIntents)
      .where(
        and(
          eq(accessChangeIntents.tenantId, scope.tenantId),
          eq(accessChangeIntents.kind, 'access_changed'),
        ),
      );
    const policy = policies[0];
    const intent = intents[0];
    const valid = [
      policies.length === 1,
      policy?.userId === ownerId,
      policy?.mode === 'inherit',
      policy?.configVersion === 1,
      revision?.accessRevision === 2,
      selections.length === 0,
      groups.length === 0,
      intents.length === 1,
      intent?.id === eventId,
      intent?.accessRevision === 2,
    ];
    if (!valid.every(Boolean)) throw new AccessStateConflictError();
  }
}
type ReceiptState = Readonly<{ scope: TransactionScope; owner: MembershipState; eventId: string }>;
@Injectable()
export class CurrentProvisioningAccess
  extends ProvisioningAccessFacade
  implements ProvisioningCompletionProducer
{
  private issuer: ProvisioningCompletionIssuer | undefined;
  private readonly receipts = new WeakMap<object, ReceiptState>();
  constructor(
    private readonly completion: ProvisioningCompletionPort,
    private readonly identity: IdentityFacade,
    private readonly grants: GrantsStateRepository,
    private readonly state: ProvisioningAccessStateVerifier,
  ) {
    super();
  }
  bindIssuer(issuer: ProvisioningCompletionIssuer): void {
    if (this.issuer) throw new AccessStateConflictError();
    this.issuer = issuer;
  }
  async initialize(scope: TransactionScope): Promise<ProvisioningCompletion> {
    if (!this.issuer) throw new AccessStateConflictError();
    const owner = await this.requireOwner(scope);
    await this.grants.initializeTenant(scope, randomUUID());
    await this.grants.initializeUser(scope, {
      id: randomUUID(),
      userId: owner.userId,
      policy: SendPolicy.create({ mode: 'inherit' }, []),
    });
    const eventId = randomUUID();
    await this.grants.finalizeAuthorityChange(scope, { expectedRevision: 1, eventId });
    await this.state.requireInitial(scope, owner.userId, eventId);
    await this.requireOwner(scope);
    const receipt = this.issuer.complete(scope);
    this.receipts.set(receipt, Object.freeze({ scope, owner, eventId }));
    await this.revalidate(scope, receipt);
    return receipt;
  }
  async revalidate(scope: TransactionScope, receipt: ProvisioningCompletion): Promise<void> {
    const reference = this.receipts.get(receipt);
    if (reference?.scope !== scope) throw new AccessStateConflictError();
    const owner = await this.requireOwner(scope);
    const same = [
      owner.userId === reference.owner.userId,
      owner.membershipId === reference.owner.membershipId,
      owner.configVersion === reference.owner.configVersion,
      owner.membershipRevision === reference.owner.membershipRevision,
      owner.credentialRevision === reference.owner.credentialRevision,
      owner.authRevision === reference.owner.authRevision,
    ];
    if (!same.every(Boolean)) throw new AccessStateConflictError();
    await this.state.requireInitial(scope, owner.userId, reference.eventId);
    this.completion.requireProvisioning(scope);
  }
  private async requireOwner(scope: TransactionScope): Promise<MembershipState> {
    const expected = this.completion.requireProvisioning(scope);
    const owner = await this.identity.findMembership(scope, { userId: expected.ownerId });
    const eligible = [
      owner?.tenantId === expected.tenantId,
      owner?.userId === expected.ownerId,
      owner?.role === 'tenant_admin',
      owner?.userEnabled,
      owner?.membershipEnabled,
      owner?.hasOwnerGrant,
      owner?.hasUsableLocalCredential,
    ];
    if (!owner || !eligible.every(Boolean)) throw new AccessStateConflictError();
    this.completion.requireProvisioning(scope);
    return owner;
  }
}
@Injectable()
export class ProvisioningAccessRegistration implements OnModuleInit {
  constructor(
    private readonly registration: ProvisioningCompletionRegistration,
    private readonly producer: CurrentProvisioningAccess,
  ) {}
  onModuleInit(): void {
    this.registration.registerAccess(this.producer);
  }
}
