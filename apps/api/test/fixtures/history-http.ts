import { randomBytes } from 'node:crypto';
import { expect } from 'vitest';
import { MessageBoxApiError, MessageBoxHistoryResponse } from '@app/contracts';
import type { MessageBoxHistoryEntry } from '@app/contracts';
import { openAccessFixture, type AccessFixture } from './access.js';
import { UserPolicyHttp } from './user-group-policy-http.js';
import { UserPolicyState, type PolicySeedOptions } from './user-group-policy-state.js';
import type { PolicyScenario } from './user-group-policy.js';
import { HistorySeed } from './history-seed.js';
import {
  HistoryDatasets,
  type ExpectedHistoryFact,
  type HistoryDataset,
} from './history-datasets.js';
import { HistoryState, historyAttempt } from './history-state.js';
import { archiveHistoryClosure, historyPins, recordHistoryClosure } from './history-closure.js';
import {
  verifyArchiveHistoryDatabase,
  type ArchiveHistoryAdmission,
} from './history-archive-admission.js';
import { HistoryArchiveHttp } from './history-archive-http.js';

type HistoryHttpTransport = Pick<
  UserPolicyHttp,
  'bootstrapHashes' | 'events' | 'exit' | 'close' | 'headers' | 'login' | 'sessionEndpoint'
>;

export class HistoryHttpFixture<Http extends HistoryHttpTransport = HistoryHttpTransport> {
  readonly seedState: HistorySeed;
  readonly datasets: HistoryDatasets;
  readonly state: HistoryState;
  readonly policy: UserPolicyState;
  readonly tenants: string[] = [];
  readonly observations: unknown[] = [];
  constructor(
    readonly access: AccessFixture,
    readonly http: Http,
    private readonly pins: Readonly<Record<string, string>>,
    private readonly archive?: ArchiveHistoryAdmission,
  ) {
    this.seedState = new HistorySeed(access.database.admin);
    this.datasets = new HistoryDatasets(access.database.admin, this.seedState);
    this.state = new HistoryState(access.database.admin);
    this.policy = new UserPolicyState(access);
  }
  async seed(options: PolicySeedOptions = {}): Promise<PolicyScenario> {
    const actorRole = options.actorRole ?? 'tenant_admin';
    const seed = await this.access.seed({
      role: actorRole === 'supervisor' ? 'manager' : actorRole,
      actorOwner: actorRole === 'tenant_admin',
      targetOwner: false,
    });
    this.tenants.push(seed.tenantId);
    const s = await this.policy.seed(seed, { ...options, actorRole, accounts: 3 });
    await this.seedState.configureAccounts(s);
    const authenticated = { ...s, ...(await this.http.login(s)) };
    this.observations.push({
      kind: 'seed',
      tenantId: s.tenantId,
      actorId: s.actorId,
      role: actorRole,
      caseName: expect.getState().currentTestName ?? null,
    });
    return authenticated;
  }
  async otherPrincipal(s: PolicyScenario): Promise<PolicyScenario> {
    if (!this.tenants.includes(s.tenantId)) throw new Error('Unknown own history tenant');
    return { ...s, ...(await this.http.login({ ...s, actorId: s.targetId })) };
  }
  endpoint(subjectId: string, query = ''): string {
    const url = new URL(this.http.sessionEndpoint(subjectId));
    url.pathname = '/api/v1/subjects/' + subjectId + '/history';
    url.search = query;
    return url.href;
  }
  get(s: PolicyScenario, subjectId: string, query = ''): Promise<Response> {
    if (!this.tenants.includes(s.tenantId)) throw new Error('Unknown own history tenant');
    return fetch(this.endpoint(subjectId, query), {
      headers: this.http.headers(s),
      signal: AbortSignal.timeout(15000),
    });
  }
  async page(response: Response): Promise<MessageBoxHistoryResponse> {
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const result = MessageBoxHistoryResponse.parse(await response.json());
    this.observations.push({
      caseName: expect.getState().currentTestName ?? null,
      status: response.status,
      subjectId: result.subject_id,
      entries: result.items.map(({ id, kind, order_key: orderKey }) => ({
        id,
        kind,
        order_key: orderKey,
      })),
      hasMore: result.has_more,
      older: result.older_cursor !== null,
      newer: result.newer_cursor !== null,
    });
    return result;
  }
  async error(response: Response, status: number, code: string): Promise<void> {
    expect(response.status).toBe(status);
    const body = MessageBoxApiError.parse(await response.json());
    expect(body.error.code).toBe(code);
    expect(Object.keys(body.error).sort()).toEqual(['code', 'correlationId', 'message']);
    this.observations.push({
      caseName: expect.getState().currentTestName ?? null,
      status: response.status,
      code: body.error.code,
    });
  }
  continuation(page: MessageBoxHistoryResponse, direction: 'older' | 'newer'): string {
    const cursor = direction === 'older' ? page.older_cursor : page.newer_cursor;
    if (cursor === null) throw new Error('Actual continuation is absent');
    return new URLSearchParams({ cursor, direction }).toString();
  }
  async oracle(
    items: readonly MessageBoxHistoryEntry[],
    facts: readonly ExpectedHistoryFact[],
  ): Promise<void> {
    const ids = new Set(items.map((item) => item.id));
    const expected = await this.datasets.oracle(facts.filter((fact) => ids.has(fact.id)));
    expect(
      items.map(({ id, kind, order_key: orderKey }) => ({ id, kind, order_key: orderKey })),
    ).toEqual(expected);
    expect(items.filter((item) => item.kind === 'message').length).toBeLessThanOrEqual(50);
    expect(items.filter((item) => item.kind !== 'message').length).toBeLessThanOrEqual(50);
  }
  async complete(
    pages: readonly MessageBoxHistoryResponse[],
    dataset: HistoryDataset,
  ): Promise<void> {
    const items = pages.flatMap((page) => page.items),
      ids = items.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(dataset.facts.map((fact) => fact.id).sort());
    for (const page of pages) await this.oracle(page.items, dataset.facts);
  }
  async walk(
    s: PolicyScenario,
    first: MessageBoxHistoryResponse,
    direction: 'older' | 'newer',
  ): Promise<readonly MessageBoxHistoryResponse[]> {
    const pages = [first];
    let page = first;
    for (let count = 0; page.has_more; count += 1) {
      if (count >= 20) throw new Error('Finite synthetic history traversal exceeded');
      page = await this.page(
        await this.get(s, first.subject_id, this.continuation(page, direction)),
      );
      pages.push(page);
    }
    return pages;
  }
  async close(): Promise<void> {
    const failures: unknown[] = [];
    await historyAttempt(() => this.http.close(), failures);
    const cleanup = await historyAttempt(() => this.state.cleanup(this.tenants), failures);
    const bootstraps = await historyAttempt(
      () => this.policy.cleanupBootstraps([...this.http.bootstrapHashes]),
      failures,
    );
    const policy = await historyAttempt(() => this.policy.cleanup(), failures);
    const admission = this.archive;
    const migrationsAfter =
      admission &&
      (await historyAttempt(
        () => verifyArchiveHistoryDatabase(this.access.database.admin, admission),
        failures,
      ));
    await historyAttempt(() => this.access.close(), failures);
    await recordHistoryClosure(
      this.pins,
      {
        tenantIds: this.tenants,
        bootstrapHashes: [...this.http.bootstrapHashes],
        cleanup,
        bootstraps,
        policy,
        exit: this.http.exit,
        events: this.http.events,
        observations: this.observations,
        closeFailures: failures.length,
        migrationsAfter,
      },
      admission !== undefined,
    );
    if (failures.length > 0) throw new AggregateError(failures, 'Own history cleanup failed');
    expect(this.http.exit).toEqual({ code: 0, signal: null, forced: false });
  }
}
async function open(key: string | undefined): Promise<HistoryHttpFixture<UserPolicyHttp>> {
  const pins = await historyPins(),
    access = await openAccessFixture();
  const http = new UserPolicyHttp(access.database.runtimeUrl);
  const fixture = new HistoryHttpFixture(access, http, pins);
  try {
    await http.start(key);
    return fixture;
  } catch (error: unknown) {
    await fixture.close();
    throw error;
  }
}
export function openHistoryHttpFixture(): Promise<HistoryHttpFixture<UserPolicyHttp>> {
  return open(randomBytes(32).toString('base64url'));
}
export function openHistoryWithoutKeyFixture(): Promise<HistoryHttpFixture<UserPolicyHttp>> {
  return open(undefined);
}

export async function openArchiveHistoryHttpFixture(): Promise<
  HistoryHttpFixture<HistoryArchiveHttp>
> {
  const { pins, admission } = await archiveHistoryClosure();
  const access = await openAccessFixture();
  const http = new HistoryArchiveHttp();
  const fixture = new HistoryHttpFixture(access, http, pins, admission);
  try {
    if (new URL(access.database.runtimeUrl).href !== new URL(admission.runtimeUrl).href)
      throw new Error('Archive history runtime target does not match the admission');
    const actual = await verifyArchiveHistoryDatabase(access.database.admin, admission);
    fixture.observations.push({ kind: 'postgres-migration-ledger-before', actual });
    await http.start(access.database.runtimeUrl, randomBytes(32).toString('base64url'));
    return fixture;
  } catch (error: unknown) {
    await fixture.close().catch((cleanup: unknown) => {
      throw new AggregateError([error, cleanup], 'Archive history fixture did not open');
    });
    throw error;
  }
}
