import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  ProvisioningCompletion,
  ProvisioningCompletionIssuer,
  ProvisioningCompletionProducer,
} from '#platform/database/platform-provisioning';
import { PasswordCodec } from './password-codec.js';
import { MembershipInputError } from './membership-creation.js';
import { isMembershipCreationEmail } from '../domain/membership-email.js';
import {
  MembershipDeniedError,
  isEligibleOwner,
  type MembershipState,
} from '../domain/memberships.js';

export type InitialOwnerInput = Readonly<{ email: string; name: string; password: string }>;
type PreparedOwner = Readonly<{ email: string; name: string; encodedCredential: string }>;
export abstract class InitialOwnerFacade {
  abstract prepare(input: InitialOwnerInput): Promise<object>;
  abstract create(scope: TransactionScope, prepared: unknown): Promise<ProvisioningCompletion>;
}
export abstract class InitialOwnerRepository {
  abstract create(
    scope: TransactionScope,
    input: PreparedOwner & Readonly<{ membershipId: string }>,
  ): Promise<MembershipState>;
  abstract current(scope: TransactionScope): Promise<MembershipState | null>;
}
@Injectable()
export class CurrentInitialOwner
  extends InitialOwnerFacade
  implements ProvisioningCompletionProducer
{
  private issuer: ProvisioningCompletionIssuer | undefined;
  private readonly prepared = new WeakMap<object, PreparedOwner>();
  private readonly receipts = new WeakMap<
    object,
    Readonly<{ scope: TransactionScope; membership: MembershipState }>
  >();
  constructor(
    private readonly codec: PasswordCodec,
    private readonly repository: InitialOwnerRepository,
  ) {
    super();
  }

  bindIssuer(issuer: ProvisioningCompletionIssuer): void {
    if (this.issuer) throw new Error('Initial owner issuer already registered');
    this.issuer = issuer;
  }
  async prepare(input: InitialOwnerInput): Promise<object> {
    const command = { ...input };
    if (
      !isMembershipCreationEmail(command.email) ||
      typeof command.name !== 'string' ||
      !command.name.isWellFormed()
    )
      throw new MembershipInputError();
    const encodedCredential = await this.codec.hash(command.password);
    const proof = Object.freeze({});
    this.prepared.set(
      proof,
      Object.freeze({ email: command.email, name: command.name, encodedCredential }),
    );
    return proof;
  }
  async create(scope: TransactionScope, proof: unknown): Promise<ProvisioningCompletion> {
    if (typeof proof !== 'object' || proof === null || !this.issuer)
      throw new MembershipDeniedError();
    const prepared = this.prepared.get(proof);
    if (!prepared) throw new MembershipDeniedError();
    const membership = await this.repository.create(scope, {
      ...prepared,
      membershipId: randomUUID(),
    });
    if (!isEligibleOwner(membership)) throw new MembershipDeniedError();
    const receipt = this.issuer.complete(scope);
    this.receipts.set(receipt, Object.freeze({ scope, membership }));
    await this.revalidate(scope, receipt);
    return receipt;
  }
  async revalidate(scope: TransactionScope, receipt: ProvisioningCompletion): Promise<void> {
    const reference = this.receipts.get(receipt);
    if (reference?.scope !== scope) throw new MembershipDeniedError();
    const member = await this.repository.current(scope);
    if (!member || !isEligibleOwner(member)) throw new MembershipDeniedError();
    requireSameOwner(member, reference.membership);
  }
}
function requireSameOwner(current: MembershipState, expected: MembershipState): void {
  const matches = [
    current.tenantId === expected.tenantId,
    current.userId === expected.userId,
    current.membershipId === expected.membershipId,
    current.configVersion === expected.configVersion,
    current.credentialRevision === expected.credentialRevision,
    current.authRevision === expected.authRevision,
    current.membershipRevision === expected.membershipRevision,
  ];
  if (!matches.every(Boolean)) throw new MembershipDeniedError();
}
