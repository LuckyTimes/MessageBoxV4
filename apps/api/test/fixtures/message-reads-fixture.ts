import type { MessageBoxMarkReadRequest } from '@app/contracts';
import type { NativeEvent } from './message-reads-native-client.js';
import { ReadHttpSupport } from './message-reads-http-support.js';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { MessageBoxSessionCommandResponse } from '@app/contracts';
import { openAccessFixture, type AccessFixture } from './access.js';
import { UserPolicyState } from './user-group-policy-state.js';
import type { PolicyScenario } from './user-group-policy.js';
import { HistorySeed, type HistorySubject, type HistoryMessageInput } from './history-seed.js';
import { HistoryState, historyAttempt } from './history-state.js';
import { MessageReadsNativeClient, MessageReadsAuth } from './message-reads-native-client.js';
import { readPins, readEvidence, readClosure } from './message-reads-closure.js';
export interface ReadCase {
  readonly subject: HistorySubject;
  readonly session: string;
  readonly message: string;
  readonly version: number;
}
export class MessageReadsFixture {
  readonly client = new MessageReadsNativeClient();
  readonly auth = new MessageReadsAuth(this.client);
  readonly policy: UserPolicyState;
  readonly seedState: HistorySeed;
  readonly state: HistoryState;
  readonly tenants: string[] = [];
  readonly observations: unknown[] = [];
  readonly http: ReadHttpSupport;
  private principal: PolicyScenario | undefined;
  private other: PolicyScenario | undefined;
  constructor(
    readonly access: AccessFixture,
    private readonly pins: Readonly<Record<string, string>>,
  ) {
    this.http = new ReadHttpSupport(this.client, access, () => this.owner);
    this.policy = new UserPolicyState(access);
    this.seedState = new HistorySeed(access.database.admin);
    this.state = new HistoryState(access.database.admin);
  }
  get owner(): PolicyScenario {
    if (!this.principal) throw new Error('Own real principal absent');
    return this.principal;
  }
  get viewer(): PolicyScenario {
    if (!this.other) throw new Error('Other real principal absent');
    return this.other;
  }
  async prepare(): Promise<void> {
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
    this.principal = { ...seeded, csrf: '' };
    await readEvidence({ phase: 'seeded', tenants: this.tenants });
  }
  async loginOwner(): Promise<void> {
    this.principal = await this.auth.login(this.owner);
    await readEvidence({
      phase: 'owner-login',
      tenants: this.tenants,
      bootstrapDigests: [...this.auth.hashes],
    });
  }
  async loginViewer(): Promise<void> {
    this.other = await this.auth.login({ ...this.owner, actorId: this.owner.targetId });
    await readEvidence({
      phase: 'viewer-login',
      tenants: this.tenants,
      bootstrapDigests: [...this.auth.hashes],
    });
  }
  async case(): Promise<ReadCase> {
    const subject = await this.seedState.subject(this.owner, { accountIds: this.owner.accountIds });
    const response = await this.http.request(
      '/api/v1/subjects/' + subject.id + '/session-commands',
      {
        action: 'start',
        idempotency_key: randomUUID(),
        expected_version: 0,
        dialog_generation: subject.generation,
      },
    );
    expect(response.status).toBe(200);
    const started = MessageBoxSessionCommandResponse.parse(await response.json());
    const responsibility = started.current.responsibility;
    if (responsibility?.state !== 'active' || responsibility.owner_user_id !== this.owner.actorId)
      throw new Error('Actual035 owner start absent');
    const session = responsibility.session_id;
    const message = await this.seedState.message(this.owner, subject, {
      sessionId: session,
      source: 'live',
    });
    return { subject, session, message, version: started.current.subject_version };
  }
  body(c: ReadCase, ids: readonly string[] = [c.message]): MessageBoxMarkReadRequest {
    return {
      session_id: c.session,
      dialog_generation: c.subject.generation,
      expected_assignment_version: 0,
      message_ids: [...ids],
    };
  }
  post(c: ReadCase, body: unknown = this.body(c), who = this.owner): Promise<Response> {
    return this.http.request('/api/v1/subjects/' + c.subject.id + '/read', body, who);
  }
  message(c: ReadCase, input: HistoryMessageInput = {}): Promise<string> {
    return this.seedState.message(this.owner, c.subject, {
      sessionId: c.session,
      source: 'live',
      ...input,
    });
  }
  async nullAccount(c: ReadCase, index = 1): Promise<void> {
    const account = this.seedState.route(c.subject, index).accountId;
    const result = await this.access.database.admin.query(
      'UPDATE connections.accounts SET accept_messages_after=NULL WHERE tenant_id=$1 AND id=$2',
      [this.owner.tenantId, account],
    );
    expect(result.rowCount).toBe(1);
  }
  async restoreAccounts(): Promise<void> {
    await this.seedState.configureAccounts(this.owner);
  }
  async arm(c: ReadCase, mode: string): Promise<void> {
    await this.client.request(
      { type: 'arm', tenantId: this.owner.tenantId, subjectId: c.subject.id, mode },
      'armed',
    );
  }
  hold(
    c: ReadCase,
    mode: string,
    accountId = this.seedState.route(c.subject).accountId,
  ): Promise<NativeEvent> {
    return this.client.request(
      {
        type: 'hold',
        tenantId: this.owner.tenantId,
        subjectId: c.subject.id,
        accountId,
        cookie: this.viewer.cookie,
        mode,
      },
      'held',
    );
  }
  release(): void {
    this.client.send({ type: 'release-read' });
    this.client.send({ type: 'release-writer' });
  }
  session(c: ReadCase, action: 'close' | 'takeover', who = this.owner): Promise<Response> {
    return this.http.request(
      '/api/v1/subjects/' + c.subject.id + '/session-commands',
      {
        action,
        idempotency_key: randomUUID(),
        expected_version: c.version,
        dialog_generation: c.subject.generation,
        expected_assignment_version: 0,
        session_id: c.session,
      },
      who,
    );
  }
  transfer(c: ReadCase): Promise<Response> {
    return this.http.request('/api/v1/subjects/' + c.subject.id + '/transfers', {
      idempotency_key: randomUUID(),
      expected_version: c.version,
      expected_assignment_version: 0,
      dialog_generation: c.subject.generation,
      target_group_id: this.seedState.group(this.owner, 1),
    });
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
    await readClosure(this.pins, {
      tenants: this.tenants,
      cleanup,
      bootstraps,
      policy,
      exit: this.client.exit,
      events: this.client.events,
      observations: [...this.observations, ...this.http.observations],
      failures: failures.length,
    });
    if (failures.length) throw new AggregateError(failures, 'Own039 closure failed');
    expect(this.client.exit).toEqual({ code: 0, signal: null, forced: false });
  }
}
export async function openMessageReadsFixture(): Promise<MessageReadsFixture> {
  const pins = await readPins(),
    access = await openAccessFixture();
  const f = new MessageReadsFixture(access, pins);
  try {
    await f.client.start(access.database.runtimeUrl);
    return f;
  } catch (error: unknown) {
    await f.close();
    throw error;
  }
}
