import {
  createOutgoingAttachmentFacts,
  dropOutgoingAttachmentFacts,
} from './outgoing-attachment-fixture.js';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, expect } from 'vitest';
import {
  MessageBoxApiError,
  MessageBoxUserGroupPolicyResponse,
  MessageBoxOutgoingCommandResponse,
  MessageBoxSessionCommandResponse,
  type MessageBoxOutgoingCommandRequest,
} from '@app/contracts';
import {
  openOutgoingNativeFixture,
  type OutgoingNativeFixture,
} from './outgoing-native-fixture.js';
import type { PolicyScenario } from './user-group-policy.js';
import type { OutgoingScope, OutgoingStored } from './outgoing-native-state.js';

export type OutgoingCaseGetter = () => OutgoingCase;
export class OutgoingCase {
  command: MessageBoxOutgoingCommandRequest | undefined;
  before: Readonly<Record<string, string>> = {};
  readonly restores: (() => Promise<unknown>)[] = [];
  private readonly pending: Promise<unknown>[] = [];
  private readonly acceptedIds = new Set<string>();
  actor: PolicyScenario;
  constructor(
    readonly f: OutgoingNativeFixture,
    readonly caseId: string,
  ) {
    this.actor = f.principals.sender;
  }
  get request(): MessageBoxOutgoingCommandRequest {
    if (!this.command) throw new Error('Case has no active command');
    return this.command;
  }
  get scope(): OutgoingScope {
    return this.f.state.scope(this.actor.tenantId, this.actor.actorId, this.request);
  }
  async initialize(actor = this.actor, accountIndex = 0): Promise<void> {
    this.actor = actor;
    this.command = await this.f.command(actor, accountIndex);
    await this.baseline();
  }
  async baseline(): Promise<void> {
    this.before = await this.f.state.counts(this.scope);
  }
  track<T>(promise: Promise<T>): Promise<T> {
    this.pending.push(Promise.allSettled([promise]));
    return promise;
  }
  send(body: unknown = this.request): Promise<Response> {
    return this.track(this.f.client.post(this.actor, 'messages', body));
  }
  async accepted(response: Response): Promise<MessageBoxOutgoingCommandResponse> {
    expect(response.status).toBe(202);
    const result = MessageBoxOutgoingCommandResponse.parse(await response.json());
    expect(Object.keys(result).sort()).toEqual([
      'current_attempt_id',
      'initial_attempt_id',
      'intent_id',
      'message_id',
      'status',
    ]);
    for (const [key, value] of Object.entries(result))
      if (key !== 'status') this.acceptedIds.add(value);
    this.f.observations.push({ caseId: this.caseId, responseStatus: 202, outcome: result });
    return result;
  }
  async denied(response: Response, status: number): Promise<MessageBoxApiError> {
    expect(response.status).toBe(status);
    const body: unknown = await response.json();
    const safe = MessageBoxApiError.parse(body);
    expect(body).toEqual(safe);
    expect(safe.error.correlationId).toMatch(/^[0-9a-f-]{36}$/u);
    const encoded = JSON.stringify(body);
    for (const id of [
      this.request.idempotency_key,
      this.request.subject_id,
      this.request.account_id,
      this.request.conversation_id,
      this.request.session_id,
      ...this.acceptedIds,
    ])
      expect(encoded).not.toContain(id);
    if (this.request.text && this.request.text.length >= 8)
      expect(encoded).not.toContain(this.request.text);
    this.f.observations.push({ caseId: this.caseId, responseStatus: status });
    return safe;
  }
  async unchanged(): Promise<void> {
    expect(await this.f.state.counts(this.scope)).toEqual(this.before);
  }
  async added(): Promise<void> {
    const after = await this.f.state.counts(this.scope);
    expect(after).toEqual(
      Object.fromEntries(
        Object.entries(this.before).map(([key, value]) => [key, String(Number(value) + 1)]),
      ),
    );
    this.f.observations.push({ caseId: this.caseId, responseStatus: 202, counts: after });
  }
  async stored(): Promise<OutgoingStored> {
    return this.f.state.stored(this.scope, this.request.idempotency_key);
  }
  async refresh(): Promise<void> {
    const state = await this.f.current(this.actor, this.request.subject_id);
    if (state.responsibility?.state !== 'active') throw new Error('No current active session');
    this.command = {
      ...this.request,
      session_id: state.responsibility.session_id,
      expected_version: state.subject_version,
      expected_assignment_version: state.assignment_version,
      dialog_generation: state.dialog_generation,
    };
  }
  async start(subjectId: string): Promise<MessageBoxSessionCommandResponse> {
    const response = await this.f.session(this.actor, subjectId, 'start');
    expect(response.status).toBe(200);
    return MessageBoxSessionCommandResponse.parse(await response.json());
  }
  async policyState(): Promise<MessageBoxUserGroupPolicyResponse> {
    const response = await this.f.client.get(
      this.f.principals.admin,
      'memberships/' + this.actor.actorId + '/group-policy',
    );
    expect(response.status).toBe(200);
    return MessageBoxUserGroupPolicyResponse.parse(await response.json());
  }
  async groups(ids: readonly string[]): Promise<void> {
    const actor = this.actor,
      restore = (await this.policyState()).groupIds;
    this.restores.push(async () => {
      expect((await this.f.groups(this.f.principals.admin, actor.actorId, restore)).status).toBe(
        200,
      );
    });
    expect((await this.f.groups(this.f.principals.admin, actor.actorId, ids)).status).toBe(200);
  }
  async selected(ids: readonly string[]): Promise<void> {
    const actor = this.actor,
      policy = (await this.policyState()).policy;
    this.restores.push(async () => {
      expect(
        (await this.f.policy(this.f.principals.admin, actor.actorId, 'send-policy', { policy }))
          .status,
      ).toBe(200);
    });
    expect(
      (
        await this.f.policy(this.f.principals.admin, actor.actorId, 'send-policy', {
          policy: { mode: 'selected', accountIds: ids },
        })
      ).status,
    ).toBe(200);
  }
  async setting(
    kind: Parameters<OutgoingNativeFixture['state']['setting']>[0]['kind'],
    id: string,
    value: boolean,
  ): Promise<void> {
    const tenantId = this.actor.tenantId;
    const queries = {
      'account-enabled':
        'SELECT enabled AS value FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
      'account-archived':
        'SELECT archived AS value FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
      'account-connected':
        'SELECT native_connected AS value FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
      'user-enabled': 'SELECT enabled AS value FROM identity.users WHERE tenant_id=$1 AND id=$2',
      'membership-enabled':
        'SELECT enabled AS value FROM identity.memberships WHERE tenant_id=$1 AND user_id=$2',
      'requires-ack':
        'SELECT requires_send_acknowledgement AS value FROM messaging.subjects WHERE tenant_id=$1 AND id=$2',
    } as const;
    const result = await this.f.state.admin.query(queries[kind], [tenantId, id]);
    const previous = z.object({ value: z.boolean() }).parse(result.rows[0]).value;
    this.restores.push(() => this.f.state.setting({ kind, tenantId, id, value: previous }));
    await this.f.state.setting({ kind, tenantId, id, value });
  }
  async close(): Promise<void> {
    const errors: unknown[] = [];
    try {
      await this.f.client.control({ type: 'reset' });
    } catch (error: unknown) {
      errors.push(error);
    }
    try {
      await this.drain();
    } catch (error: unknown) {
      errors.push(error);
    }
    for (const restore of this.restores.reverse()) {
      try {
        await restore();
      } catch (error: unknown) {
        errors.push(error);
      }
    }
    if (errors.length) throw new AggregateError(errors, 'Outgoing case restore failed');
  }
  private async drain(): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error('Pending outgoing request did not settle'));
      }, 4250);
    });
    try {
      await Promise.race([Promise.all(this.pending), deadline]);
    } finally {
      clearTimeout(timer);
    }
  }
}
export function outgoingSuite(): OutgoingCaseGetter {
  let fixture: OutgoingNativeFixture | undefined, current: OutgoingCase | undefined;
  let tainted = false;
  beforeAll(async () => {
    fixture = await openOutgoingNativeFixture();
    try {
      await createOutgoingAttachmentFacts(fixture);
    } catch (error: unknown) {
      await fixture.close();
      fixture = undefined;
      throw error;
    }
  });
  beforeEach(async (context) => {
    if (!fixture || tainted) throw new Error('Outgoing suite absent or prior teardown failed');
    current = new OutgoingCase(fixture, context.task.name);
    await current.initialize();
  });
  afterEach(async () => {
    try {
      await current?.close();
    } catch (error: unknown) {
      tainted = true;
      throw error;
    }
  });
  afterAll(async () => {
    try {
      if (fixture) await dropOutgoingAttachmentFacts(fixture);
    } finally {
      await fixture?.close();
    }
  });
  return () => {
    if (!current) throw new Error('Outgoing case absent');
    return current;
  };
}
export function freshKey(
  command: MessageBoxOutgoingCommandRequest,
): MessageBoxOutgoingCommandRequest {
  return { ...command, idempotency_key: randomUUID() };
}
