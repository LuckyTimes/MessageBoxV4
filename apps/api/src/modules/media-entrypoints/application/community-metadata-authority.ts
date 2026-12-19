import { mediaSession, type CabinetMediaSession } from './cabinet-credentials.js';
import { AppConfig } from '#platform/config/app-config';
import { CabinetSsoFacade } from '#modules/integrations';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AccessFacade, AccessReadFacade } from '#modules/access';
import {
  WhatsAppCommunityObservationFacade,
  type WhatsAppCommunityTreeAccount,
} from '#modules/connections';
import {
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
  LocalMutationSessionFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import type { CommunityMetadataAccess } from '#modules/media';
import {
  CommunityDialogReader,
  type CommunityDialogLookup,
  type CommunityDialogRead,
} from '#modules/messaging';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { LockKey, LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import { communityRootLock } from './community-child-reads.js';
import { authorizationRevision } from './community-pair-ownership.js';

export type MetadataTarget = Readonly<{ accountId: string; rootId: string }>;
type Account = Extract<WhatsAppCommunityTreeAccount, { status: 'ready' }>;
type DialogReadPlan = Omit<CommunityDialogLookup, 'childId' | 'readPlan'> &
  Readonly<{ readPlan: object }>;
export type MetadataOwner = Readonly<{
  account: Account;
  root: CommunityMetadataAccess['root'];
  actor: CommunityMetadataAccess['actor'];
  lookup: DialogReadPlan;
}>;

type MetadataRoot =
  Readonly<{ status: 'ready'; lock: LockKey }> | Exclude<WhatsAppCommunityTreeAccount, Account>;

export type CommunityChildLock = Readonly<{ childId: string; lock: LockKey }>;

type ScopeWork<T> = (scope: TransactionScope) => Promise<T>;
type SessionBinding = Readonly<{
  target: MetadataTarget;
  signal: AbortSignal;
  proof: object;
  full: CabinetMediaSession | null;
}>;
type RetainedReads<T> = Readonly<{
  reads: readonly ScopeWork<T>[];
  consume: (results: readonly T[]) => Promise<undefined>;
  cancel: AbortSignal;
}>;

export interface MetadataSession {
  readonly proof: object;
  run<T>(subjectLocks: LockPlan, work: ScopeWork<T>, cancel?: AbortSignal): Promise<T>;
  retain<T>(subjectLocks: LockPlan, projection: RetainedReads<T>): Promise<undefined>;
}

const local = { kind: 'local_cookie', subjectId: null } as const;

function scopeRequest(
  { target, signal, proof }: SessionBinding,
  tenantId: string,
  locks: LockPlan,
): TransactionRequest {
  return {
    admission: proof,
    operationId: randomUUID(),
    signal,
    locks: [
      { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: target.accountId,
        mode: 'shared',
      },
      ...locks,
      communityRootLock(tenantId, target),
    ],
  };
}

@Injectable()
export class CommunityMetadataSessions {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly sessions: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly authentication: LocalAuthenticationFacade,
  ) {}

  async open(
    headers: LocalMutationHeaders,
    target: MetadataTarget,
    signal: AbortSignal,
  ): Promise<MetadataSession> {
    const full = await mediaSession(headers, this.cabinet, this.config, true);
    const proof = full?.proof ?? (await this.cookies.verifyMutation(headers, signal));
    const session: MetadataSession = {
      proof,
      run: (locks, work, cancel) =>
        this.run(
          { headers, target, full, signal: cancel ? AbortSignal.any([signal, cancel]) : signal, proof },
          locks,
          work,
        ),
      retain: (locks, projection) =>
        this.retain(
          { target, proof, full, signal: AbortSignal.any([signal, projection.cancel]) },
          locks,
          projection,
        ),
    };
    return session;
  }

  private async run<T>(
    input: SessionBinding & Readonly<{ headers: LocalMutationHeaders }>,
    locks: LockPlan,
    work: ScopeWork<T>,
  ): Promise<T> {
    const { full } = input;
    if (full) {
      return this.transactions.run(scopeRequest(input, full.tenantId, locks), async (scope) => {
        await full.current(scope);
        const result = await work(scope);
        await full.current(scope);
        return result;
      });
    }
    const intent = await this.sessions.prepare(input.headers, input.signal);
    try {
      const { tenantId } = this.sessions.resolve(intent);
      return await this.transactions.run(scopeRequest(input, tenantId, locks), async (scope) => {
        await this.sessions.revalidate(scope, intent);
        const result = await work(scope);
        await this.sessions.revalidate(scope, intent);
        return result;
      });
    } finally {
      this.sessions.finish(intent);
    }
  }
  private retain<T>(input: SessionBinding, locks: LockPlan, { reads, consume }: RetainedReads<T>) {
    const tenantId = input.full?.tenantId ?? this.authentication.resolve(input.proof).tenantId;
    const request = scopeRequest(input, tenantId, locks);
    return this.transactions.withSessionLocks(request, async (handle) => {
      const results = [];
      for (const read of reads) {
        results.push(
          await this.transactions.runWithSessionLocks(
            handle,
            { ...request, operationId: randomUUID() },
            read,
          ),
        );
      }
      return consume(results);
    });
  }
}

@Injectable()
export class CommunityMetadataOwnership {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly access: AccessFacade,
    private readonly plans: AccessReadFacade,
    private readonly observations: WhatsAppCommunityObservationFacade,
    private readonly dialogs: CommunityDialogReader,
  ) {}

  async discoverRoot(
    scope: TransactionScope,
    proof: object,
    target: MetadataTarget,
  ): Promise<MetadataRoot | null> {
    const current = await this.lookup(scope, proof, target.accountId);
    if (current?.status !== 'ready') return current;
    const lock = await this.dialogs.discoverSubjectLock(scope, {
      ...current.lookup,
      childId: target.rootId,
    });
    return lock ? { status: 'ready' as const, lock } : null;
  }

  async current(
    scope: TransactionScope,
    proof: object,
    target: MetadataTarget,
  ): Promise<MetadataOwner | null> {
    const current = await this.lookup(scope, proof, target.accountId);
    if (current?.status !== 'ready') return null;
    const { account, lookup } = current;
    const root = await this.dialogs.findAllowed(scope, { ...lookup, childId: target.rootId });
    if (!root) return null;
    const plan = await this.plans.revalidate(scope, lookup.readPlan);
    return {
      account,
      root: {
        account: account.resource,
        rootId: target.rootId,
        rootRevision: root.dialogGeneration,
      },
      actor: {
        userId: plan.actorUserId,
        role: 'tenant_admin',
        scope: current.actorScope,
        authorizationRevision: authorizationRevision([plan, account.revision, root, current.sessionId]),
      },
      lookup,
    };
  }

  async lockChildren(
    scope: TransactionScope,
    owner: MetadataOwner,
    childIds: readonly string[],
  ): Promise<readonly CommunityChildLock[]> {
    const locks: CommunityChildLock[] = [];
    for (const childId of childIds) {
      const lock = await this.dialogs.discoverSubjectLock(scope, { ...owner.lookup, childId });
      if (lock) locks.push({ childId, lock });
    }
    return locks;
  }

  async project(
    scope: TransactionScope,
    lookup: Pick<CommunityDialogLookup, 'account' | 'readPlan' | 'subjectScope'>,
    childIds: readonly string[],
  ): Promise<readonly CommunityDialogRead[]> {
    const visible = [];
    for (const childId of childIds) {
      const dialog = await this.dialogs.findAllowed(scope, {
        ...lookup,
        childId,
      });
      if (dialog) visible.push(dialog);
    }
    return visible;
  }

  private async lookup(scope: TransactionScope, proof: object, accountId: string) {
    const account = await this.observations.captureTreeAccount(scope, proof, accountId);
    if (!account) return null;
    const full = this.cabinet?.owns(proof) ? await this.cabinet.requireSession(scope, proof) : null;
    const actorScope = full
      ? { kind: 'full_iframe' as const, subjectId: null, revision: 1 }
      : { ...local, revision: null };
    const context = await this.access.resolveCurrentContext(scope, { kind: actorScope.kind, proof });
    const readPlan = await this.plans.create(scope, context);
    const plan = await this.plans.revalidate(scope, readPlan);
    if (!plan.isTenantAdmin || !plan.permittedAccountIds.includes(accountId)) return null;
    if (account.status !== 'ready') return account;
    return {
      status: 'ready' as const,
      account,
      lookup: {
        account: account.resource,
        readPlan,
        subjectScope: { kind: actorScope.kind, subjectId: null },
      },
      actorScope,
      sessionId: full?.id ?? null,
    };
  }
}
