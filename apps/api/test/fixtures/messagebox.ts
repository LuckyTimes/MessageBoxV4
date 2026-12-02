import { createHash } from 'node:crypto';

interface FixtureInput {
  readonly runId: string;
  readonly seed: string;
  readonly clockOrigin: string;
}
interface FixtureEntity {
  readonly id: string;
  readonly tenant: 'A' | 'B';
  readonly kind: string;
  readonly key: string;
}

export class MessageboxFixture {
  private readonly entities = new Map<string, FixtureEntity>();
  private generation = 0;
  private closed = false;
  private instant: number;

  constructor(private readonly input: FixtureInput) {
    if (!input.runId || !input.seed || !Number.isFinite(Date.parse(input.clockOrigin)))
      throw new Error('Invalid fixture input');
    this.instant = Date.parse(input.clockOrigin);
  }

  entity(tenant: 'A' | 'B', kind: string, key: string): FixtureEntity {
    this.assertOpen();
    const canonical = JSON.stringify([this.input.seed, this.input.runId, tenant, kind, key]);
    const existing = this.entities.get(canonical);
    if (existing) return existing;
    const digest = createHash('sha256').update(canonical).digest('hex');
    const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-a${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
    const value = Object.freeze({ id, tenant, kind, key });
    this.entities.set(canonical, value);
    return value;
  }

  now(): string {
    this.assertOpen();
    return new Date(this.instant).toISOString();
  }

  advance(milliseconds: number): void {
    this.assertOpen();
    if (!Number.isSafeInteger(milliseconds) || milliseconds < 0)
      throw new Error('Invalid clock advance');
    this.instant += milliseconds;
  }

  guard<T>(effect: () => T): () => T {
    this.assertOpen();
    const generation = this.generation;
    return () => {
      this.assertOpen();
      if (generation !== this.generation) throw new Error('Stale fixture generation');
      return effect();
    };
  }

  reset(): void {
    this.assertOpen();
    this.generation += 1;
    this.entities.clear();
    this.instant = Date.parse(this.input.clockOrigin);
  }

  dispose(): void {
    this.entities.clear();
    this.generation += 1;
    this.closed = true;
  }

  private assertOpen(): void {
    if (this.closed) throw new Error('Fixture disposed');
  }
}

export function createMessageboxFixture(input: FixtureInput): MessageboxFixture {
  return new MessageboxFixture(input);
}

export interface ExpectedAccessCase {
  readonly actor: 'owner-A' | 'subordinate-A' | 'owner-B' | 'platform-admin';
  readonly resourceTenant: 'A' | 'B';
  readonly surface: 'dialogue' | 'media' | 'export' | 'events' | 'provider-config';
  readonly membership: boolean;
  readonly roleAllowed: boolean;
  readonly currentGrant: boolean;
  readonly revoked: boolean;
  readonly expected: 'allow' | 'deny';
}
// Explicit synthetic expectations, never a replacement for product authorization.

const accessInputs: readonly Omit<ExpectedAccessCase, 'surface'>[] = [
  {
    actor: 'owner-A',
    resourceTenant: 'A',
    membership: true,
    roleAllowed: true,
    currentGrant: true,
    revoked: false,
    expected: 'allow',
  },
  {
    actor: 'subordinate-A',
    resourceTenant: 'A',
    membership: true,
    roleAllowed: true,
    currentGrant: true,
    revoked: false,
    expected: 'allow',
  },
  {
    actor: 'owner-B',
    resourceTenant: 'A',
    membership: false,
    roleAllowed: true,
    currentGrant: true,
    revoked: false,
    expected: 'deny',
  },
  {
    actor: 'subordinate-A',
    resourceTenant: 'A',
    membership: true,
    roleAllowed: false,
    currentGrant: true,
    revoked: false,
    expected: 'deny',
  },
  {
    actor: 'owner-A',
    resourceTenant: 'A',
    membership: true,
    roleAllowed: true,
    currentGrant: true,
    revoked: true,
    expected: 'deny',
  },
  {
    actor: 'platform-admin',
    resourceTenant: 'A',
    membership: false,
    roleAllowed: true,
    currentGrant: false,
    revoked: false,
    expected: 'deny',
  },
];
export function expectedAccessCases(): readonly ExpectedAccessCase[] {
  const surfaces = ['dialogue', 'media', 'export', 'events', 'provider-config'] as const;
  return surfaces.flatMap((surface) =>
    accessInputs.map((input) => Object.freeze({ ...input, surface })),
  );
}

type LifecycleCase = Readonly<
  {
    caseId: string;
    decisionRef: string;
    downstreamOwners: readonly string[];
  } & (
    | {
        kind: 'state';
        actor: 'owner-A' | 'subordinate-A';
        tenant: 'A';
        state: 'tenant-suspended' | 'membership-disabled';
        expected: 'deny';
      }
    | {
        kind: 'replay';
        purpose: 'cabinet' | 'dialog';
        stage: 'launch' | 'exchange';
        state: 'jti-consumed' | 'code-consumed';
        expected: 'deny-new-code' | 'deny-new-session';
      }
    | {
        kind: 'namespace';
        tenants: readonly ['A', 'B'];
        issuer: 'synthetic-issuer';
        jti: 'synthetic-jti';
        integrations: readonly ['integration-A', 'integration-B'];
        expected: 'independent-inputs';
      }
  )
>;

const lifecycleCases: readonly LifecycleCase[] = Object.freeze([
  Object.freeze({
    caseId: 'tenant-suspended-use',
    kind: 'state',
    actor: 'owner-A',
    tenant: 'A',
    state: 'tenant-suspended',
    expected: 'deny',
    decisionRef: 'D03/2;D05/active-tenant',
    downstreamOwners: Object.freeze(['MB4-023', 'MB4-027', 'MB4-031']),
  } as const),
  Object.freeze({
    caseId: 'membership-disabled-use',
    kind: 'state',
    actor: 'subordinate-A',
    tenant: 'A',
    state: 'membership-disabled',
    expected: 'deny',
    decisionRef: 'D03/2',
    downstreamOwners: Object.freeze(['MB4-025', 'MB4-027', 'MB4-031']),
  } as const),
  Object.freeze({
    caseId: 'consumed-cabinet-jti-launch',
    kind: 'replay',
    purpose: 'cabinet',
    stage: 'launch',
    state: 'jti-consumed',
    expected: 'deny-new-code',
    decisionRef: 'D03/3',
    downstreamOwners: Object.freeze(['MB4-082', 'MB4-089']),
  } as const),
  Object.freeze({
    caseId: 'consumed-launch-code-exchange',
    kind: 'replay',
    purpose: 'cabinet',
    stage: 'exchange',
    state: 'code-consumed',
    expected: 'deny-new-session',
    decisionRef: 'D03/5',
    downstreamOwners: Object.freeze(['MB4-082', 'MB4-089']),
  } as const),
  Object.freeze({
    caseId: 'consumed-dialog-code-exchange',
    kind: 'replay',
    purpose: 'dialog',
    stage: 'exchange',
    state: 'code-consumed',
    expected: 'deny-new-session',
    decisionRef: 'D03/5',
    downstreamOwners: Object.freeze(['MB4-082', 'MB4-089']),
  } as const),
  Object.freeze({
    caseId: 'independent-tenant-replay-namespace',
    kind: 'namespace',
    tenants: Object.freeze(['A', 'B'] as const),
    integrations: Object.freeze(['integration-A', 'integration-B'] as const),
    issuer: 'synthetic-issuer',
    jti: 'synthetic-jti',
    expected: 'independent-inputs',
    decisionRef: 'D03/3;D10/8',
    downstreamOwners: Object.freeze(['MB4-082', 'MB4-089']),
  } as const),
]);
export function expectedLifecycleCases(): readonly LifecycleCase[] {
  return lifecycleCases;
}
