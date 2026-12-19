import type { RevocationFacade, AccessContextRequest } from '#modules/access';
import type { LocalAuthenticationFacade } from '#modules/identity';
import type { LockKey, LockMode } from '#platform/database/transaction-scope';
import { createHash } from 'node:crypto';
import type { AccessFacade, IntegrationRevocationFacade } from '#modules/access';
import type { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { CabinetRead } from './private-delivery-credentials.js';
import { RealtimeAccessDeniedError, type RealtimeCabinetSession } from '../domain/realtime.js';
import type { LocalMutationHeaders } from '#modules/identity';
import { RealtimeBrokerUnavailableError, type RealtimeControlGrant } from '../domain/realtime.js';
import type { RealtimeControl } from './realtime.js';

export type CabinetConnectionTicket = Readonly<{ ticket: string; expires_at: number }>;

export interface CabinetTicketIssuer {
  issue(
    headers: LocalMutationHeaders,
    grant: RealtimeControlGrant,
    tab: string,
  ): Promise<CabinetConnectionTicket>;
  retire(handle: object): void;
}

type ControlAction = Readonly<{ subjectId: string | null }> | Readonly<{ proof: string }>;

type OpenGrant = Readonly<{ grant: RealtimeControlGrant; broker?: CabinetConnectionTicket }>;

export class CabinetRealtimeSubscriptions {
  private broker?: CabinetTicketIssuer;

  constructor(
    private readonly control: RealtimeControl,
    private readonly discard: (token: string) => void,
  ) {}

  retire(handle: object): void {
    this.broker?.retire(handle);
  }

  registerBroker(broker: CabinetTicketIssuer): void {
    if (this.broker) throw new Error('Realtime broker already registered.');
    this.broker = broker;
  }

  async open(
    headers: LocalMutationHeaders,
    action: ControlAction,
    tab?: string,
  ): Promise<OpenGrant> {
    const broker = this.broker;
    const grant =
      'subjectId' in action
        ? await this.control.subscribe(headers, action.subjectId, tab)
        : await this.control.resume(headers, action.proof, tab ? { tabProof: tab } : undefined);
    if (!tab) return { grant };
    try {
      if (!broker) throw new RealtimeBrokerUnavailableError();
      return { grant, broker: await broker.issue(headers, grant, tab) };
    } catch (error: unknown) {
      if ('subjectId' in action) this.discard(grant.subscriptionProof);
      throw error;
    }
  }
}

// Never accept this object from a DTO. The controller constructs it only after
// verifying the bearer, request purpose and the single, configured Origin.
export class FullSubscription {
  constructor(
    readonly read: CabinetRead,
    readonly revocation: IntegrationRevocationFacade,
    private readonly access: AccessFacade,
  ) {}

  context(scope: TransactionScope): Promise<object> {
    return this.access.resolveCurrentContext(scope, {
      kind: 'full_iframe',
      proof: this.read.proof,
    });
  }

  verify(runner: TransactionRunner): Promise<RealtimeCabinetSession> {
    const { proof, tenantId } = this.read;
    return runner.run(
      {
        admission: proof,
        operationId: 'realtime:cabinet-session',
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'shared',
          },
        ],
      },
      async (scope) => {
        const state = await this.read.current(scope);
        const actor = await this.access.currentProjection(scope, await this.context(scope));
        if (state.tenantId !== tenantId || !state.tokenHash || actor.role !== state.local.role)
          throw new RealtimeAccessDeniedError();
        const binding = createHash('sha256')
          .update(
            JSON.stringify([
              'full_iframe',
              tenantId,
              state.userId,
              state.id,
              state.tokenHash,
              state.integrationId,
              state.integrationRevision,
              state.mappingId,
              state.mappingRevision,
              state.lineageId,
              state.lineageGeneration,
              actor.accessRevision,
            ]),
          )
          .digest('hex');
        return {
          proof: this,
          tenantId,
          actorId: state.userId,
          sessionId: state.id,
          binding,
          expiresAt: Date.parse(state.expiresAt),
        };
      },
    );
  }
}

export type LocalAuthority = Readonly<{
  tenantId: string;
  proof: unknown;
  continuation: object;
}>;

export class LocalRealtimeAuthority {
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly revocation: RevocationFacade,
    private readonly transactions: TransactionRunner,
  ) {}

  async capture({ kind, proof }: AccessContextRequest): Promise<LocalAuthority> {
    if (kind === 'full_iframe' && proof instanceof FullSubscription) {
      const { tenantId } = proof.read;
      const continuation = await this.run({ proof, tenantId }, (scope) =>
        proof.revocation.capture(scope, proof.read.proof, 'subscription'),
      );
      return Object.freeze({ tenantId, proof, continuation });
    }
    if (kind !== 'local_cookie') throw new RealtimeAccessDeniedError();
    const { tenantId } = this.authentication.resolve(proof);
    const continuation = await this.run({ proof, tenantId }, (scope) =>
      this.revocation.capture(scope, { kind, proof }, 'subscription'),
    );
    return Object.freeze({ tenantId, proof, continuation });
  }

  current<T>(
    authority: LocalAuthority,
    work: (scope: TransactionScope) => Promise<T>,
    mode: LockMode = 'shared',
    subjectId: string | null = null,
  ): Promise<T> {
    return this.run(
      authority,
      async (scope) => {
        const revoke =
          authority.proof instanceof FullSubscription
            ? authority.proof.revocation
            : this.revocation;
        await revoke.checkpoint(scope, authority.continuation, 'subscription');
        return work(scope);
      },
      mode,
      subjectId,
    );
  }

  retire(authority: LocalAuthority): void {
    const revoke =
      authority.proof instanceof FullSubscription ? authority.proof.revocation : this.revocation;
    revoke.retire(authority.continuation);
  }

  private run<T>(
    { tenantId, proof }: Pick<LocalAuthority, 'tenantId' | 'proof'>,
    work: (scope: TransactionScope) => Promise<T>,
    mode: LockMode = 'shared',
    subjectId: string | null = null,
  ): Promise<T> {
    const locks: LockKey[] = [
      { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode },
    ];
    if (subjectId !== null)
      locks.push({
        rank: 30,
        namespace: 'messaging-subject',
        tenantId,
        resourceId: subjectId,
        mode: 'shared',
      });
    return this.transactions.run(
      {
        admission: proof instanceof FullSubscription ? proof.read.proof : proof,
        operationId: 'realtime:authority',
        locks,
      },
      work,
    );
  }
}
