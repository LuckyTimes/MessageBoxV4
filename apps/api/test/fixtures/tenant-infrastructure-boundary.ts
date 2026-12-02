import { randomUUID } from 'node:crypto';
import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import type { SessionLockHandle } from '#platform/database/transaction-scope';
import type { TransactionRequest } from '#platform/database/transaction-runner';
import type {
  InfrastructureIdentity,
  InfrastructureKind,
  InfrastructureUse,
  RevocationUse,
} from '#modules/access';
import { CurrentRevocationFacade } from '../../src/modules/access/infrastructure/revocation-adapter.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';
import {
  openTenantInfrastructureFixture,
  type TenantInfrastructureFixture,
  type InfrastructureScenario,
} from './tenant-infrastructure.js';
import { InfrastructureFixtureIO } from './tenant-infrastructure-io.js';

export interface PublicationBarrier {
  readonly entered: Promise<void>;
  readonly released: Promise<void>;
  markEntered(): void;
  release(): void;
}
export function publicationBarrier(): PublicationBarrier {
  let markEntered = (): void => {
    throw new Error('Uninitialized barrier');
  };
  let release = (): void => {
    throw new Error('Uninitialized barrier');
  };
  const entered = new Promise<void>((resolve) => {
    markEntered = resolve;
  });
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { entered, released, markEntered, release };
}
export interface InfrastructureTicket {
  readonly scenario: InfrastructureScenario;
  readonly identity: InfrastructureIdentity;
  readonly continuation: object;
  readonly revocationUse: RevocationUse;
}
export class InfrastructureBoundaryFixture {
  readonly revocation: CurrentRevocationFacade;
  private constructor(
    readonly infra: TenantInfrastructureFixture,
    readonly io: InfrastructureFixtureIO,
  ) {
    this.revocation = new CurrentRevocationFacade(
      infra.contexts,
      new DrizzleCurrentAccessFacts(infra.access.services.runner, infra.access.services.database),
    );
  }
  static async open(): Promise<InfrastructureBoundaryFixture> {
    return new InfrastructureBoundaryFixture(
      await openTenantInfrastructureFixture(),
      await InfrastructureFixtureIO.create(),
    );
  }
  async ticket(
    scenario: InfrastructureScenario,
    kind: InfrastructureKind,
    use: InfrastructureUse = 'read',
  ): Promise<InfrastructureTicket> {
    this.infra.change(scenario, { kind, use });
    const proof = await this.infra.access.services.authentication.verifyCookie(scenario.cookie);
    const revocationUse: RevocationUse =
      kind === 'job' ? 'job_dispatch' : kind === 'storage' ? 'media' : 'http_read';
    const result = await this.infra.run(scenario, async (scope, context) => {
      const continuation = await this.revocation.capture(
        scope,
        { kind: 'local_cookie', proof },
        revocationUse,
      );
      const resource = await this.infra.issue(scope, scenario);
      const handle = await this.infra.facade.resolve(
        scope,
        context,
        resource,
        this.infra.facts(scenario),
      );
      const identity = await this.infra.facade.revalidate(scope, handle);
      return { scenario, identity, continuation, revocationUse };
    });
    this.infra.observations.push({
      stage: 'initial_scope_committed',
      tenantId: scenario.tenantId,
      kind,
    });
    return result;
  }
  private request(ticket: InfrastructureTicket, proof: object): TransactionRequest {
    const scenario = ticket.scenario;
    return {
      admission: proof,
      operationId: randomUUID(),
      locks: [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: scenario.tenantId,
          resourceId: scenario.tenantId,
          mode: 'shared',
        },
        {
          rank: 20,
          namespace: 'connections-account',
          tenantId: scenario.tenantId,
          resourceId: scenario.accountId,
          mode: 'shared',
        },
      ],
    };
  }
  private current(
    session: SessionLockHandle,
    request: TransactionRequest,
    ticket: InfrastructureTicket,
  ): Promise<InfrastructureIdentity> {
    const transactions = this.infra.access.services.runner;
    return transactions.runWithSessionLocks(session, request, async (scope) => {
      const context = await this.infra.bindContext(scope, request.admission);
      await this.revocation.checkpoint(scope, ticket.continuation, ticket.revocationUse);
      const resource = await this.infra.issue(scope, ticket.scenario);
      const handle = await this.infra.facade.resolve(scope, context, resource, ticket.identity);
      const current = await this.infra.facade.revalidate(scope, handle);
      await this.revocation.checkpoint(scope, ticket.continuation, ticket.revocationUse);
      if (JSON.stringify(current) !== JSON.stringify(ticket.identity))
        throw new Error('FIXTURE_BINDING_CHANGED');
      return current;
    });
  }
  async effect<T>(
    ticket: InfrastructureTicket,
    work: (identity: InfrastructureIdentity) => Promise<T>,
  ): Promise<T> {
    const transactions = this.infra.access.services.runner;
    try {
      const proof = await this.infra.access.services.authentication.verifyCookie(
        ticket.scenario.cookie,
      );
      const request = this.request(ticket, proof);
      this.infra.observations.push({
        stage: 'final_session_admission_requested',
        tenantId: ticket.scenario.tenantId,
      });
      return await transactions.withSessionLocks(request, async (session) => {
        this.infra.observations.push({
          stage: 'session_handle_held',
          tenantId: ticket.scenario.tenantId,
        });
        const current = await this.current(session, request, ticket);
        this.infra.observations.push({
          stage: 'fresh_authorization_SQL_committed_before_IO',
          tenantId: ticket.scenario.tenantId,
        });
        transactions.assertSessionActive(session);
        // SQL transaction is closed; the actual T10/T20 session handle remains held.
        const result = await work(current);
        transactions.assertSessionActive(session);
        await this.current(session, request, ticket);
        this.infra.observations.push({
          stage: 'IO_and_after_await_checkpoint_completed',
          tenantId: ticket.scenario.tenantId,
        });
        return result;
      });
    } finally {
      this.revocation.retire(ticket.continuation);
    }
  }
  async put(
    scenario: InfrastructureScenario,
    kind: InfrastructureKind,
    value: string,
    barrier?: PublicationBarrier,
  ): Promise<void> {
    const ticket = await this.ticket(scenario, kind, 'write');
    if (barrier) {
      this.infra.observations.push({
        stage: 'fill_waits_before_final_session_admission',
        tenantId: scenario.tenantId,
      });
      barrier.markEntered();
      await barrier.released;
    }
    await this.effect(ticket, (identity) => this.io.write(identity, value));
  }
  async read(scenario: InfrastructureScenario, kind: InfrastructureKind): Promise<string | null> {
    const ticket = await this.ticket(scenario, kind);
    return this.effect(ticket, (identity) => this.io.read(identity));
  }
  async remove(scenario: InfrastructureScenario, kind: InfrastructureKind): Promise<void> {
    const ticket = await this.ticket(scenario, kind, 'delete');
    await this.effect(ticket, (identity) => this.io.remove(identity));
  }
  async claim(scenario: InfrastructureScenario, fingerprint: string): Promise<string> {
    const ticket = await this.ticket(scenario, 'job', 'enqueue');
    return this.effect(ticket, (identity) => this.io.claim(identity, fingerprint));
  }
  async advance(
    scenario: InfrastructureScenario,
    kind: 'revoke' | 'suspend' | 'disable',
  ): Promise<void> {
    const services = this.infra.access.services;
    const proof = await services.authentication.verifyCookie(scenario.cookie);
    const binding = services.authentication.resolve(proof);
    const key = normalizeLocks(
      [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: binding.tenantId,
          resourceId: binding.tenantId,
          mode: 'exclusive',
        },
      ],
      binding.tenantId,
    )[0];
    if (!key) throw new Error('Missing fixture authority key');
    const statements = {
      revoke:
        'UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=$1',
      suspend:
        "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
      disable:
        'UPDATE identity.memberships SET enabled=false,membership_revision=membership_revision+1,auth_revision=auth_revision+1 WHERE tenant_id=$1 AND user_id=$2',
    };
    const admin = this.infra.access.database.admin;
    await admin.query('BEGIN');
    try {
      await admin.query('SELECT pg_advisory_xact_lock($1,$2)', [key.first, key.second]);
      await admin.query(
        statements[kind],
        kind === 'disable' ? [binding.tenantId, binding.actorId] : [binding.tenantId],
      );
      await admin.query('COMMIT');
    } finally {
      await admin.query('ROLLBACK');
    }
    this.infra.observations.push({
      stage: 'fixture_T10X_change_committed',
      kind,
      tenantId: binding.tenantId,
    });
  }

  async binding(
    scenario: InfrastructureScenario,
    kind: InfrastructureKind,
  ): Promise<InfrastructureIdentity> {
    const ticket = await this.ticket(scenario, kind);
    this.revocation.retire(ticket.continuation);
    return ticket.identity;
  }
  close(): Promise<void> {
    return this.infra.close();
  }
}
