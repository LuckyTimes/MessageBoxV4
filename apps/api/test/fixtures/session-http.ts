import { MessageBoxSessionStateResponse, MessageBoxSessionCommandResponse } from '@app/contracts';
import { UserPolicyHttp } from './user-group-policy-http.js';
import { UserPolicyState, type PolicySeedOptions } from './user-group-policy-state.js';
import type { PolicyScenario } from './user-group-policy.js';
import { openAccessFixture, type AccessFixture } from './access.js';
import { SessionFixtureState, type SessionSubject } from './session-state.js';
import { sessionPins, recordSessionClosure } from './session-closure.js';

export class SessionHttpFixture {
  readonly state: SessionFixtureState;
  readonly policy: UserPolicyState;
  readonly tenants: string[] = [];
  readonly observations: unknown[] = [];
  constructor(
    readonly access: AccessFixture,
    readonly http: UserPolicyHttp,
    private readonly pins: Readonly<Record<string, string>>,
  ) {
    this.state = new SessionFixtureState(access.database.admin);
    this.policy = new UserPolicyState(access);
  }
  async seed(options: PolicySeedOptions = { actorRole: 'manager' }): Promise<PolicyScenario> {
    const actorRole = options.actorRole ?? 'manager';
    const s = await this.access.seed({
      role: actorRole === 'supervisor' ? 'manager' : actorRole,
      actorOwner: actorRole === 'tenant_admin',
      targetOwner: actorRole !== 'tenant_admin',
    });
    this.tenants.push(s.tenantId);
    const seeded = await this.policy.seed(s, {
      ...options,
      actorRole,
      targetOwner: options.targetOwner ?? actorRole !== 'tenant_admin',
    });
    return { ...seeded, ...(await this.http.login(s)) };
  }
  async other(s: PolicyScenario): Promise<PolicyScenario> {
    return { ...s, ...(await this.http.login({ ...s, actorId: s.targetId, targetId: s.actorId })) };
  }
  command(
    s: PolicyScenario,
    subject: SessionSubject,
    body: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    return this.http.request(s, {
      method: 'POST',
      path: 'subjects/' + subject.id + '/session-commands',
      body,
      headers,
    });
  }
  async current(s: PolicyScenario, id: string): Promise<MessageBoxSessionStateResponse> {
    const response = await this.http.session(s, id);
    if (response.status !== 200)
      throw new Error('Current session HTTP failed:' + String(response.status));
    return MessageBoxSessionStateResponse.parse(await response.json());
  }
  async successful(response: Response): Promise<MessageBoxSessionCommandResponse> {
    if (response.status !== 200)
      throw new Error(
        'Session command failed:' + String(response.status) + ':' + (await response.text()),
      );
    return MessageBoxSessionCommandResponse.parse(await response.json());
  }
  async arm(
    s: PolicyScenario,
    id: string,
    mode: Parameters<UserPolicyHttp['arm']>[1],
  ): Promise<void> {
    await this.http.arm({ ...s, targetId: id }, mode);
  }
  async close(): Promise<void> {
    const failures: unknown[] = [];
    let cleanup: unknown = null,
      bootstraps: unknown = null;
    try {
      await this.http.close();
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      cleanup = await this.state.cleanup(this.tenants);
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      bootstraps = await this.policy.cleanupBootstraps([...this.http.bootstrapHashes]);
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      await this.policy.cleanup();
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      await this.access.close();
    } catch (error: unknown) {
      failures.push(error);
    }
    await recordSessionClosure(this.pins, {
      tenantIds: this.tenants,
      cleanup,
      bootstraps,
      exit: this.http.exit,
      bootstrapHashes: [...this.http.bootstrapHashes],
      events: this.http.events,
      observations: this.observations,
      closeFailures: failures.length,
    });
    if (failures.length !== 0) throw new AggregateError(failures, 'Session fixture close failed');
  }
}
export async function openSessionHttpFixture(): Promise<SessionHttpFixture> {
  const pins = await sessionPins(),
    access = await openAccessFixture(),
    http = new UserPolicyHttp(access.database.runtimeUrl);
  const fixture = new SessionHttpFixture(access, http, pins);
  try {
    await http.start();
    return fixture;
  } catch (error: unknown) {
    await fixture.close();
    throw error;
  }
}
