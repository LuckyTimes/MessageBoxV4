import { expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  MessageBoxTransferStateResponse,
  MessageBoxTransferResponse,
  MessageBoxChannelConsentResponse,
  MessageBoxSessionCommandResponse,
} from '@app/contracts';
import { openAccessFixture, type AccessFixture } from './access.js';
import { UserPolicyHttp, type PolicyLogin } from './user-group-policy-http.js';
import { UserPolicyState, type PolicySeedOptions } from './user-group-policy-state.js';
import type { PolicyScenario } from './user-group-policy.js';
import { SessionFixtureState, type SessionSubject } from './session-state.js';
import { TransferFixtureState } from './transfer-state.js';
import { transferPins, recordTransferClosure } from './transfer-closure.js';

async function attempt(work: () => Promise<unknown>, failures: unknown[]): Promise<unknown> {
  try {
    return await work();
  } catch (error: unknown) {
    failures.push(error);
    return null;
  }
}
export class TransferHttpFixture {
  readonly state: SessionFixtureState;
  readonly own: TransferFixtureState;
  readonly policy: UserPolicyState;
  readonly tenants: string[] = [];
  readonly observations: unknown[] = [];
  constructor(
    readonly access: AccessFixture,
    readonly http: UserPolicyHttp,
    private readonly pins: Readonly<Record<string, string>>,
  ) {
    this.state = new SessionFixtureState(access.database.admin);
    this.own = new TransferFixtureState(access.database.admin);
    this.policy = new UserPolicyState(access);
    const consume = http.channelConsent.bind(http);
    http.channelConsent = (scenario, input) => {
      const captured = structuredClone(input);
      return this.observe(scenario, 'consumer-check', captured, () => consume(scenario, captured));
    };
  }
  async seed(options: PolicySeedOptions = { actorRole: 'tenant_admin' }): Promise<PolicyScenario> {
    const actorRole = options.actorRole ?? 'tenant_admin';
    const seed = await this.access.seed({
      role: actorRole === 'supervisor' ? 'manager' : actorRole,
      actorOwner: actorRole === 'tenant_admin',
      targetOwner: actorRole !== 'tenant_admin',
    });
    this.tenants.push(seed.tenantId);
    this.observations.push({
      caseName: expect.getState().currentTestName ?? null,
      kind: 'seed',
      tenantId: seed.tenantId,
      actorId: seed.actorId,
    });
    const s = await this.policy.seed(seed, {
      ...options,
      actorRole,
      targetOwner: actorRole !== 'tenant_admin',
    });
    await this.access.database.admin.query(
      "UPDATE connections.accounts SET native_binding=jsonb_build_object('connectorId',$3::text,'companyId',$1::text,'nativeAccountId',id::text,'credentialRef','synthetic-only-reference','profile','synthetic-policy'),native_connected=true WHERE tenant_id=$1 AND id=ANY($2::uuid[])",
      [s.tenantId, s.accountIds, randomUUID()],
    );
    return { ...s, ...(await this.http.login(s)) };
  }
  async other(s: PolicyScenario): Promise<PolicyScenario> {
    return { ...s, ...(await this.http.login({ ...s, actorId: s.targetId, targetId: s.actorId })) };
  }
  get(s: PolicyScenario, id: string): Promise<Response> {
    return this.observe(s, 'GET transfer-state', { subjectId: id }, () =>
      fetch(this.http.sessionEndpoint(id).replace(/\/session$/, '/transfer-state'), {
        headers: { cookie: s.cookie },
        signal: AbortSignal.timeout(15000),
      }),
    );
  }
  async current(s: PolicyScenario, id: string): Promise<MessageBoxTransferStateResponse> {
    return MessageBoxTransferStateResponse.parse(await this.json(await this.get(s, id)));
  }
  transfer(
    s: PolicyScenario,
    subject: SessionSubject,
    patch: Readonly<Record<string, unknown>> = {},
  ): Promise<Response> {
    return this.command(s, {
      method: 'POST',
      path: 'subjects/' + subject.id + '/transfers',
      body: {
        idempotency_key: randomUUID(),
        expected_version: 0,
        expected_assignment_version: 0,
        dialog_generation: 7,
        target_group_id: s.groupIds[1],
        ...patch,
      },
    });
  }
  ack(
    s: PolicyScenario,
    subject: SessionSubject,
    sessionId: string,
    patch: Readonly<Record<string, unknown>> = {},
  ): Promise<Response> {
    return this.command(s, {
      method: 'POST',
      path: 'subjects/' + subject.id + '/channel-consents',
      body: {
        idempotency_key: randomUUID(),
        expected_assignment_version: 1,
        dialog_generation: 7,
        session_id: sessionId,
        conversation_id: subject.conversationId,
        account_id: subject.accountId,
        ...patch,
      },
    });
  }
  async start(
    s: PolicyScenario,
    subject: SessionSubject,
    version = 0,
    assignment = 0,
  ): Promise<string> {
    const response = await this.command(s, {
      method: 'POST',
      path: 'subjects/' + subject.id + '/session-commands',
      body: {
        action: 'start',
        idempotency_key: randomUUID(),
        expected_version: version,
        expected_assignment_version: assignment,
        dialog_generation: 7,
        group_id: subject.groupId,
      },
    });
    const parsed = MessageBoxSessionCommandResponse.parse(await this.json(response));
    if (parsed.current.responsibility?.state !== 'active')
      throw new Error('Actual started session missing');
    return parsed.current.responsibility.session_id;
  }
  async json(response: Response): Promise<unknown> {
    const body: unknown = await response.json();
    if (response.status !== 200)
      throw new Error(
        'Own HTTP not successful: ' + String(response.status) + ':' + JSON.stringify(body),
      );
    return body;
  }
  async transferred(response: Response): Promise<MessageBoxTransferResponse> {
    return MessageBoxTransferResponse.parse(await this.json(response));
  }
  async acknowledged(response: Response): Promise<MessageBoxChannelConsentResponse> {
    return MessageBoxChannelConsentResponse.parse(await this.json(response));
  }
  private command(
    s: PolicyScenario,
    input: Readonly<{ method: 'POST'; path: string; body: unknown }>,
  ): Promise<Response> {
    const captured = { ...input, body: structuredClone(input.body) };
    return this.observe(s, 'POST ' + captured.path, captured.body, () =>
      this.http.request(s, captured),
    );
  }
  private async authority(s: PolicyLogin): Promise<Readonly<Record<string, unknown>>> {
    const state = await this.policy.read({ ...s, targetId: s.actorId });
    return {
      identityVersion: state.identityVersion,
      membershipRevision: state.membershipRevision,
      credentialRevision: state.credentialRevision,
      authRevision: state.authRevision,
      accessVersion: state.accessVersion,
      accessRevision: state.accessRevision,
      mode: state.mode,
      groups: state.groups,
      selected: state.selected,
    };
  }
  private async publicResult(result: unknown): Promise<unknown> {
    if (!(result instanceof Response)) return result;
    const body: unknown = await result.clone().json();
    return { status: result.status, body };
  }
  private async observe<Result>(
    s: PolicyLogin,
    operation: string,
    input: unknown,
    work: () => Promise<Result>,
  ): Promise<Result> {
    if (!this.tenants.includes(s.tenantId)) throw new Error('Unowned fixture tenant');
    const observation: Record<string, unknown> = {
      caseName: expect.getState().currentTestName ?? null,
      tenantId: s.tenantId,
      actorId: s.actorId,
      operation,
      request: input,
      before: await this.own.snapshot(s),
      authorityBefore: await this.authority(s),
    };
    this.observations.push(observation);
    try {
      const result = await work();
      observation['result'] = await this.publicResult(result);
      return result;
    } catch (error: unknown) {
      observation['failure'] = error instanceof Error ? error.name : 'UnknownError';
      throw error;
    } finally {
      observation['after'] = await this.own.snapshot(s);
      observation['authorityAfter'] = await this.authority(s);
    }
  }
  async close(): Promise<void> {
    const failures: unknown[] = [];
    await attempt(() => this.http.close(), failures);
    const cleanup = await attempt(() => this.own.cleanup(this.tenants), failures);
    const bootstraps = await attempt(
      () => this.policy.cleanupBootstraps([...this.http.bootstrapHashes]),
      failures,
    );
    const policy = await attempt(() => this.policy.cleanup(), failures);
    await attempt(() => this.access.close(), failures);
    await recordTransferClosure(this.pins, {
      tenantIds: this.tenants,
      bootstrapHashes: [...this.http.bootstrapHashes],
      cleanup,
      bootstraps,
      policy,
      exit: this.http.exit,
      events: this.http.events,
      observations: this.observations,
      dbObservations: this.own.observations,
      closeFailures: failures.length,
    });
    if (failures.length !== 0)
      throw new AggregateError(failures, 'Transfer fixture cleanup failed');
  }
}
export async function openTransferHttpFixture(): Promise<TransferHttpFixture> {
  const pins = await transferPins(),
    access = await openAccessFixture(),
    http = new UserPolicyHttp(access.database.runtimeUrl);
  const fixture = new TransferHttpFixture(access, http, pins);
  try {
    await http.start();
    return fixture;
  } catch (error: unknown) {
    await fixture.close();
    throw error;
  }
}
