import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AccessFacade, AccessReadFacade } from '#modules/access';
import { WhatsAppCommunityObservationFacade } from '#modules/connections';
import { LocalAuthenticationFacade } from '#modules/identity';
import { DialogEmbedFacade } from '#modules/integrations';
import { CommunityDialogReader, type CommunityDialogLookup } from '#modules/messaging';
import type {
  LockPlan,
  TransactionScope,
  TrustedTenantBinding,
} from '#platform/database/transaction-scope';
import type { CommunityChildSelection } from './community-child-reads.js';

type PairAccount = NonNullable<
  Awaited<ReturnType<WhatsAppCommunityObservationFacade['captureJoinedPairAccount']>>
>;
type SubjectScope = CommunityDialogLookup['subjectScope'];
type Credential = CommunityChildSelection['credential'];

@Injectable()
export class CommunityPairCredential {
  constructor(
    private readonly identity: LocalAuthenticationFacade,
    private readonly dialog: DialogEmbedFacade,
  ) {}

  resolve(credential: Credential): TrustedTenantBinding | null {
    if (credential.kind === 'local_cookie') return this.identity.resolve(credential.proof);
    return credential.kind === 'dialog_iframe' ? this.dialog.resolve(credential.proof) : null;
  }

  async current(scope: TransactionScope, credential: Credential): Promise<SubjectScope | null> {
    if (credential.kind === 'local_cookie') return { kind: 'local_cookie', subjectId: null };
    if (credential.kind !== 'dialog_iframe') return null;
    const state = await this.dialog.current(scope, credential.proof);
    return state.consumed && !state.revoked && state.scopeRevision === credential.scopeRevision
      ? { kind: 'dialog_iframe', subjectId: state.subjectId }
      : null;
  }
}

export type CommunityPairOwner = Readonly<{
  account: PairAccount;
  subjectScope: SubjectScope;
  readPlan: object;
  revision: string;
}>;

function authorizationRevision(facts: readonly unknown[]): string {
  const serialized = JSON.stringify(facts, (_name: string, value: unknown) =>
    typeof value === 'bigint' ? value.toString() : value,
  );
  return createHash('sha256').update(serialized).digest('hex');
}

@Injectable()
export class CommunityPairOwnership {
  constructor(
    private readonly access: AccessFacade,
    private readonly plans: AccessReadFacade,
    private readonly observations: WhatsAppCommunityObservationFacade,
    private readonly dialogs: CommunityDialogReader,
  ) {}

  async discover(
    scope: TransactionScope,
    input: CommunityChildSelection,
    subjectScope: SubjectScope,
  ): Promise<LockPlan | null> {
    const current = await this.lookup(scope, input, subjectScope);
    if (!current) return null;
    const root = await this.dialogs.discoverSubjectLock(scope, current.root);
    if (!root) return null;
    const child = await this.dialogs.discoverSubjectLock(scope, current.child);
    if (!child) return null;
    return Object.freeze(
      root.resourceId === child.resourceId
        ? [root]
        : [root, child].sort((a, b) => a.resourceId.localeCompare(b.resourceId)),
    );
  }

  async capture(
    scope: TransactionScope,
    input: CommunityChildSelection,
    subjectScope: SubjectScope,
    selection: 'pair' | 'open_root' = 'pair',
  ): Promise<CommunityPairOwner | null> {
    const current = await this.lookup(scope, input, subjectScope);
    if (!current) return null;
    const root = await this.dialogs.findAllowed(scope, current.root);
    if (root?.dialogGeneration !== input.rootRevision) return null;
    const child =
      selection === 'pair' ? await this.dialogs.findAllowed(scope, current.child) : null;
    if (selection === 'pair' && !child) return null;
    const plan = await this.plans.revalidate(scope, current.root.readPlan);
    return Object.freeze({
      account: current.account,
      subjectScope,
      readPlan: current.root.readPlan,
      revision: authorizationRevision([
        subjectScope,
        input.credential.scopeRevision,
        plan,
        current.account.revision,
        root,
        child,
      ]),
    });
  }

  private async lookup(
    scope: TransactionScope,
    input: CommunityChildSelection,
    subjectScope: SubjectScope,
  ) {
    const context = await this.access.resolveCurrentContext(scope, input.credential);
    const readPlan = await this.plans.create(scope, context);
    const account = await this.observations.captureJoinedPairAccount(scope, input.accountId);
    if (!account) return null;
    const common = { account: account.resource, readPlan, subjectScope };
    return {
      account,
      root: { ...common, childId: input.rootId },
      child: { ...common, childId: input.childId },
    };
  }
}
