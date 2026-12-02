import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { MessageBoxContactBindingResponse, MessageBoxApiError } from '@app/contracts';
import { openAccessFixture, type AccessFixture } from './access.js';
import { UserPolicyHttp } from './user-group-policy-http.js';
import { UserPolicyState, type PolicySeedOptions } from './user-group-policy-state.js';
import type { PolicyScenario } from './user-group-policy.js';
import { BindingSeed, type BindingSubject } from './binding-seed.js';
import { BindingState } from './binding-state.js';
import { bindingPins, recordBindingClosure } from './binding-closure.js';

async function attempt(work: () => Promise<unknown>, failures: unknown[]): Promise<unknown> {
  try {
    return await work();
  } catch (error: unknown) {
    failures.push(error);
    return null;
  }
}
export class BindingHttpFixture {
  readonly seedState: BindingSeed;
  readonly state: BindingState;
  readonly policy: UserPolicyState;
  readonly tenants: string[] = [];
  readonly observations: unknown[] = [];
  constructor(
    readonly access: AccessFixture,
    readonly http: UserPolicyHttp,
    private readonly pins: Readonly<Record<string, string>>,
  ) {
    this.seedState = new BindingSeed(access.database.admin, http);
    this.state = new BindingState(access.database.admin);
    this.policy = new UserPolicyState(access);
  }
  async seed(options: PolicySeedOptions = { actorRole: 'tenant_admin' }): Promise<PolicyScenario> {
    const actorRole = options.actorRole ?? 'tenant_admin';
    const seed = await this.access.seed({
      role: actorRole === 'supervisor' ? 'manager' : actorRole,
      actorOwner: actorRole === 'tenant_admin',
      targetOwner: actorRole !== 'tenant_admin',
    });
    this.tenants.push(seed.tenantId);
    const s = await this.policy.seed(seed, {
      ...options,
      actorRole,
      targetOwner: actorRole !== 'tenant_admin',
    });
    await this.access.database.admin.query(
      "UPDATE connections.accounts SET native_binding=jsonb_build_object('connectorId',$3::text,'companyId',$1::text,'nativeAccountId',id::text,'credentialRef','synthetic-only-reference','profile','synthetic-policy'),native_connected=true WHERE tenant_id=$1 AND id=ANY($2::uuid[])",
      [s.tenantId, s.accountIds, randomUUID()],
    );
    const authenticated = { ...s, ...(await this.http.login(s)) };
    this.observations.push({
      caseName: expect.getState().currentTestName ?? null,
      kind: 'seed',
      tenantId: s.tenantId,
      actorId: s.actorId,
      role: actorRole,
    });
    return authenticated;
  }
  async other(s: PolicyScenario): Promise<PolicyScenario> {
    return { ...s, ...(await this.http.login({ ...s, actorId: s.targetId, targetId: s.actorId })) };
  }
  payload(
    source: BindingSubject,
    target: BindingSubject | null,
    patch: Readonly<Record<string, unknown>> = {},
  ): Readonly<Record<string, unknown>> {
    return {
      source_subject_id: source.id,
      account_id: source.accountId,
      expected_source_version: source.version,
      expected_source_assignment_version: source.assignmentVersion,
      expected_source_generation: source.generation,
      idempotency_key: randomUUID(),
      target:
        target === null
          ? { kind: 'new', display_name: 'New binding contact', phones: [] }
          : {
              kind: 'existing',
              contact_id: target.id,
              expected_version: target.version,
              expected_assignment_version: target.assignmentVersion,
              expected_generation: target.generation,
            },
      ...patch,
    };
  }
  endpoint(source: BindingSubject): string {
    const url = new URL(this.http.sessionEndpoint(source.id));
    url.pathname = '/api/v1/conversations/' + source.conversationId + '/bind';
    url.search = '';
    return url.href;
  }
  post(s: PolicyScenario, source: BindingSubject, body: unknown): Promise<Response> {
    return this.observe(s, source, body, () =>
      this.http.request(s, {
        method: 'POST',
        path: 'conversations/' + source.conversationId + '/bind',
        body,
      }),
    );
  }
  raw(
    s: PolicyScenario,
    source: BindingSubject,
    body: string,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    return this.observe(s, source, { rawBody: body }, () =>
      fetch(this.endpoint(source), {
        method: 'POST',
        headers: { ...this.http.headers(s), ...headers },
        body,
        signal: AbortSignal.timeout(15000),
      }),
    );
  }
  async bound(response: Response): Promise<MessageBoxContactBindingResponse> {
    const body: unknown = await response.json();
    expect(response.status).toBe(200);
    return MessageBoxContactBindingResponse.parse(body);
  }
  async error(response: Response, status: number, code: string): Promise<void> {
    expect(response.status).toBe(status);
    const body = MessageBoxApiError.parse(await response.json());
    expect(body.error.code).toBe(code);
    expect(Object.keys(body.error).sort()).toEqual(['code', 'correlationId', 'message']);
  }
  private async observe(
    s: PolicyScenario,
    source: BindingSubject,
    input: unknown,
    work: () => Promise<Response>,
  ): Promise<Response> {
    if (!this.tenants.includes(s.tenantId)) throw new Error('Unknown own binding tenant');
    const observation: Record<string, unknown> = {
      caseName: expect.getState().currentTestName ?? null,
      tenantId: s.tenantId,
      actorId: s.actorId,
      sourceId: source.id,
      conversationId: source.conversationId,
      request: structuredClone(input),
      before: await this.state.snapshot(s.tenantId),
    };
    this.observations.push(observation);
    try {
      const response = await work();
      observation['result'] = { status: response.status, body: await response.clone().text() };
      return response;
    } catch (error: unknown) {
      observation['failure'] = error instanceof Error ? error.name : 'UnknownError';
      throw error;
    } finally {
      observation['after'] = await this.state.snapshot(s.tenantId);
    }
  }
  async close(): Promise<void> {
    const failures: unknown[] = [];
    await attempt(() => this.http.close(), failures);
    const cleanup = await attempt(() => this.state.cleanup(this.tenants), failures);
    const bootstraps = await attempt(
      () => this.policy.cleanupBootstraps([...this.http.bootstrapHashes]),
      failures,
    );
    const policy = await attempt(() => this.policy.cleanup(), failures);
    await attempt(() => this.access.close(), failures);
    await recordBindingClosure(this.pins, {
      tenantIds: this.tenants,
      bootstrapHashes: [...this.http.bootstrapHashes],
      cleanup,
      bootstraps,
      policy,
      exit: this.http.exit,
      events: this.http.events,
      observations: this.observations,
      closeFailures: failures.length,
    });
    if (failures.length) throw new AggregateError(failures, 'Own binding fixture cleanup failed');
  }
}
export async function openBindingHttpFixture(): Promise<BindingHttpFixture> {
  const pins = await bindingPins(),
    access = await openAccessFixture(),
    http = new UserPolicyHttp(access.database.runtimeUrl);
  const fixture = new BindingHttpFixture(access, http, pins);
  try {
    await http.start();
    return fixture;
  } catch (error: unknown) {
    await fixture.close();
    throw error;
  }
}
