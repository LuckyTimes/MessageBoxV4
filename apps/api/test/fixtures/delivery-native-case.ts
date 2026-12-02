import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { expect } from 'vitest';
import {
  type MessageBoxDeliveryRetryRequest,
  MessageBoxDeliveryResponse,
  MessageBoxDeliveryRetryResponse,
  type MessageBoxOutgoingCommandRequest,
  type MessageBoxOutgoingCommandResponse,
} from '@app/contracts';
import type { VerifiedDeliveryEvent } from '../../src/modules/connections/domain/delivery-observation.js';
import type { DeliveryNativeFixture } from './delivery-native-fixture.js';
import { DeliveryNativeState } from './delivery-native-state.js';
export class DeliveryCase {
  readonly state: DeliveryNativeState;
  readonly actor;
  constructor(
    readonly f: DeliveryNativeFixture,
    readonly command: MessageBoxOutgoingCommandRequest,
    readonly sent: MessageBoxOutgoingCommandResponse,
    readonly event: VerifiedDeliveryEvent,
  ) {
    this.actor = f.principals.sender;
    this.state = new DeliveryNativeState(f.access.database.admin);
  }
  static async create(
    f: DeliveryNativeFixture,
    status: 'sending' | 'unknown' = 'sending',
  ): Promise<DeliveryCase> {
    const command = await f.command(),
      sent = await f.accept(f.principals.sender, command);
    const event = await new DeliveryNativeState(f.access.database.admin).dispatched(
      f.principals.sender.tenantId,
      sent.message_id,
      status,
    );
    return new DeliveryCase(f, command, sent, event);
  }
  body(key = randomUUID()): MessageBoxDeliveryRetryRequest {
    const c = this.command;
    return {
      subject_id: c.subject_id,
      account_id: c.account_id,
      conversation_id: c.conversation_id,
      session_id: c.session_id,
      expected_version: c.expected_version,
      expected_assignment_version: c.expected_assignment_version,
      dialog_generation: c.dialog_generation,
      expected_attempt_id: this.sent.initial_attempt_id,
      idempotency_key: key,
    };
  }
  async receive(
    delta: Partial<VerifiedDeliveryEvent> = {},
  ): Promise<
    Readonly<{
      operation: 'receive';
      ok: boolean;
      inserted?: boolean;
      changed?: boolean;
      pending?: boolean;
      code?: string;
    }>
  > {
    const offset = this.f.client.events.length;
    await this.f.client.control({
      type: 'delivery',
      action: 'receive',
      cookie: this.actor.cookie,
      csrf: this.actor.csrf,
      event: { ...this.event, ...delta },
    });
    const event = this.f.client.events
      .slice(offset)
      .filter((e) => e.type === 'delivery-result')
      .at(-1);
    return z
      .object({
        operation: z.literal('receive'),
        ok: z.boolean(),
        inserted: z.boolean().optional(),
        changed: z.boolean().optional(),
        pending: z.boolean().optional(),
        code: z.string().optional(),
      })
      .parse(event?.result);
  }
  async lookup(
    outcome: 'accepted' | 'delivered' | 'failed' | 'unavailable' | 'timeout',
    retryable = true,
    externalId: string | null = null,
  ): Promise<void> {
    await this.f.client.control({
      type: 'delivery',
      action: 'lookup',
      outcome,
      retryable,
      externalId,
    });
  }
  async reconcile(): Promise<Readonly<{ operation: 'reconcile'; ok: boolean; status?: string }>> {
    const offset = this.f.client.events.length;
    await this.f.client.control({
      type: 'delivery',
      action: 'reconcile',
      cookie: this.actor.cookie,
      csrf: this.actor.csrf,
      messageId: this.sent.message_id,
    });
    return z
      .object({ operation: z.literal('reconcile'), ok: z.boolean(), status: z.string().optional() })
      .parse(
        this.f.client.events
          .slice(offset)
          .filter((e) => e.type === 'delivery-result')
          .at(-1)?.result,
      );
  }
  async status(): Promise<MessageBoxDeliveryResponse> {
    const response = await this.f.client.get(
      this.actor,
      'messages/' + this.sent.message_id + '/delivery',
    );
    expect(response.status).toBe(200);
    return MessageBoxDeliveryResponse.parse(await response.json());
  }
  retry(body: unknown = this.body()): Promise<Response> {
    return this.f.client.post(this.actor, 'messages/' + this.sent.message_id + '/retry', body);
  }
  async accepted(): Promise<MessageBoxDeliveryRetryResponse> {
    const response = await this.retry();
    expect(response.status).toBe(202);
    return MessageBoxDeliveryRetryResponse.parse(await response.json());
  }
  async snapshot(): Promise<
    Readonly<{
      counts: Readonly<Record<string, string>>;
      rows: Awaited<ReturnType<DeliveryNativeState['rows']>>;
      facts: number;
    }>
  > {
    const counts = await this.f.state.counts(
      this.f.state.scope(this.actor.tenantId, this.actor.actorId, this.command),
    );
    const rows = await this.state.rows(this.actor.tenantId, this.sent.message_id);
    const facts = await this.f.access.database.admin.query(
      'SELECT count(*)::int AS count FROM messaging.delivery_observations WHERE tenant_id=$1 AND account_id=$2 AND conversation_id=$3',
      [this.actor.tenantId, this.command.account_id, this.command.conversation_id],
    );
    return { counts, rows, facts: z.object({ count: z.number() }).parse(facts.rows[0]).count };
  }
}
