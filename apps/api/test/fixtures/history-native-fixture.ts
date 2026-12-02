import { expect } from 'vitest';
import { MessageBoxApiError, MessageBoxHistoryResponse } from '@app/contracts';
import { openAccessFixture, type AccessFixture } from './access.js';
import { UserPolicyState } from './user-group-policy-state.js';
import type { PolicyScenario } from './user-group-policy.js';
import { HistorySeed, type HistorySubject } from './history-seed.js';
import { HistoryDatasets } from './history-datasets.js';
import { HistoryState, historyAttempt } from './history-state.js';
import { historyPins, recordHistoryClosure } from './history-closure.js';
import { HistoryNativeClient, type NativeIdentity } from './history-native-client.js';
import { HistoryNativeAuth } from './history-native-auth.js';
export interface NativeCase {
  readonly s: PolicyScenario;
  readonly writer: PolicyScenario;
  readonly subject: HistorySubject;
  readonly message: string;
}
export class HistoryNativeFixture {
  readonly client = new HistoryNativeClient();
  readonly auth = new HistoryNativeAuth(this.client);
  readonly tenants: string[] = [];
  readonly seedState: HistorySeed;
  readonly policy: UserPolicyState;
  readonly state: HistoryState;
  readonly datasets: HistoryDatasets;
  readonly observations: unknown[] = [];
  constructor(
    readonly access: AccessFixture,
    private readonly pins: Readonly<Record<string, string>>,
  ) {
    this.seedState = new HistorySeed(access.database.admin);
    this.policy = new UserPolicyState(access);
    this.state = new HistoryState(access.database.admin);
    this.datasets = new HistoryDatasets(access.database.admin, this.seedState);
  }
  async seed(): Promise<NativeCase> {
    const initial = await this.access.seed({
      role: 'manager',
      actorOwner: false,
      targetOwner: false,
    });
    this.tenants.push(initial.tenantId);
    const seeded = await this.policy.seed(initial, {
      actorRole: 'manager',
      targetRole: 'tenant_admin',
      accounts: 3,
    });
    await this.seedState.configureAccounts(seeded);
    const s = await this.auth.login({ ...seeded, csrf: '' });
    const writer = await this.auth.login({ ...s, actorId: s.targetId });
    const subject = await this.seedState.subject(s);
    const message = await this.seedState.message(s, subject);
    return { s, writer, subject, message };
  }
  identity(c: NativeCase, writer = false): NativeIdentity {
    if (!this.tenants.includes(c.s.tenantId)) throw new Error('Unknown native tenant');
    return {
      cookie: writer ? c.writer.cookie : c.s.cookie,
      tenantId: c.s.tenantId,
      subjectId: c.subject.id,
      accountId: this.seedState.route(c.subject).accountId,
    };
  }
  get(c: NativeCase, query = ''): Promise<Response> {
    return fetch(this.client.base + '/api/v1/subjects/' + c.subject.id + '/history?' + query, {
      headers: this.auth.headers(c.s),
      signal: AbortSignal.timeout(15000),
    });
  }
  async page(response: Response): Promise<MessageBoxHistoryResponse> {
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const page = MessageBoxHistoryResponse.parse(await response.json());
    this.observations.push({ status: response.status, ids: page.items.map((item) => item.id) });
    return page;
  }
  async error(response: Response, status: number, code: string): Promise<void> {
    expect(response.status).toBe(status);
    const body = MessageBoxApiError.parse(await response.json());
    expect(body.error.code).toBe(code);
    expect(Object.keys(body.error).sort()).toEqual(['code', 'correlationId', 'message']);
    this.observations.push({ status, code });
  }
  continuation(page: MessageBoxHistoryResponse): string {
    if (page.newer_cursor === null) throw new Error('Native cursor absent');
    return new URLSearchParams({ cursor: page.newer_cursor, direction: 'newer' }).toString();
  }
  async close(): Promise<void> {
    const failures: unknown[] = [];
    await historyAttempt(() => this.client.close(), failures);
    const cleanup = await historyAttempt(() => this.state.cleanup(this.tenants), failures);
    const bootstraps = await historyAttempt(
      () => this.policy.cleanupBootstraps([...this.auth.hashes]),
      failures,
    );
    const policy = await historyAttempt(() => this.policy.cleanup(), failures);
    await historyAttempt(() => this.access.close(), failures);
    await recordHistoryClosure(this.pins, {
      tenantIds: this.tenants,
      cleanup,
      bootstraps,
      policy,
      exit: this.client.exit,
      events: this.client.events,
      observations: this.observations,
      closeFailures: failures.length,
    });
    if (failures.length > 0) throw new AggregateError(failures, 'Native fixture closure failed');
    expect(this.client.exit).toEqual({ code: 0, signal: null, forced: false });
  }
}
export async function openHistoryNativeFixture(): Promise<HistoryNativeFixture> {
  const pins = await historyPins(),
    access = await openAccessFixture();
  const f = new HistoryNativeFixture(access, pins);
  try {
    await f.client.start(access.database.runtimeUrl);
    return f;
  } catch (error: unknown) {
    await f.close();
    throw error;
  }
}
