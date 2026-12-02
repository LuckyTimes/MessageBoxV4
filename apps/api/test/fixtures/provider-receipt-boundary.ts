import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { z } from 'zod';
import {
  MessageBoxApiError,
  MessageBoxProviderBoundaryResponse,
  MessageBoxHistoryResponse,
  type MessageBoxHistoryMessage,
  MessageBoxSessionCommandResponse,
  MessageBoxDialogListResponse,
  type MessageBoxProviderBoundaryRequest,
} from '@app/contracts';
import type { ProviderReceiptFixture } from './provider-receipt-fixture.js';
import type { HistorySubject } from './history-seed.js';
import type { PolicyScenario } from './user-group-policy.js';
export interface ProviderRoute {
  readonly subject: HistorySubject;
  readonly peer: string;
  readonly scenario: PolicyScenario;
}
export class ProviderBoundarySupport {
  constructor(readonly f: ProviderReceiptFixture) {}
  async route(peer: string, scenario = this.f.principal): Promise<ProviderRoute> {
    return { subject: await this.f.seed.route(scenario, peer), peer, scenario };
  }
  async archive(c: ProviderRoute, archived: boolean): Promise<void> {
    const result = await this.f.access.database.admin.query(
      'UPDATE messaging.subjects SET archived_at=CASE WHEN $3 THEN now() ELSE NULL END WHERE tenant_id=$1 AND id=$2',
      [c.scenario.tenantId, c.subject.id, archived],
    );
    expect(result.rowCount).toBe(1);
  }
  async command(
    c: ProviderRoute,
    operation: 'block' | 'reopen',
  ): Promise<MessageBoxProviderBoundaryRequest> {
    const route = this.f.seed.history.route(c.subject);
    const result = await this.f.access.database.admin.query(
      'SELECT s.version::text AS version,s.dialog_generation::text AS generation,a.account_generation::text AS account,coalesce(b.epoch,0)::text AS epoch FROM messaging.subjects s JOIN connections.accounts a ON a.tenant_id=s.tenant_id AND a.id=$3 LEFT JOIN messaging.provider_read_boundaries b ON b.tenant_id=s.tenant_id AND b.account_id=a.id AND b.external_conversation_id=$4 WHERE s.tenant_id=$1 AND s.id=$2',
      [c.scenario.tenantId, c.subject.id, route.accountId, c.peer],
    );
    const row = z
      .object({
        version: z.string(),
        generation: z.string(),
        account: z.string(),
        epoch: z.string(),
      })
      .parse(result.rows[0]);
    return {
      command_id: randomUUID(),
      operation,
      expected_subject_version: Number(row.version),
      expected_dialog_generation: Number(row.generation),
      expected_account_generation: Number(row.account),
      expected_epoch: Number(row.epoch),
    };
  }
  headers(who = this.f.administrator): Record<string, string> {
    return {
      cookie: who.cookie,
      'x-csrf-token': who.csrf,
      origin: 'https://user-policy.example.invalid',
      'content-type': 'application/json',
    };
  }
  request(c: ProviderRoute, body: MessageBoxProviderBoundaryRequest): Promise<Response> {
    return fetch(
      this.f.client.base +
        '/api/v1/subjects/' +
        c.subject.id +
        '/conversations/' +
        this.f.seed.history.route(c.subject).id +
        '/provider-read-boundary',
      {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(3500),
      },
    );
  }
  async publish(
    c: ProviderRoute,
    body: MessageBoxProviderBoundaryRequest,
  ): Promise<MessageBoxProviderBoundaryResponse> {
    const response = await this.request(c, body);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const result = MessageBoxProviderBoundaryResponse.parse(await response.json());
    this.f.observations.push({ kind: 'boundary', ...result });
    return result;
  }
  async deny(
    c: ProviderRoute,
    body: MessageBoxProviderBoundaryRequest,
    status: number,
    code: string,
  ): Promise<void> {
    const before = await this.f.effects.snapshot();
    const response = await this.request(c, body);
    expect(response.status).toBe(status);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(code);
    expect(await this.f.effects.snapshot()).toEqual(before);
  }
  async cycle(
    c: ProviderRoute,
  ): Promise<
    Readonly<{
      block: MessageBoxProviderBoundaryRequest;
      applied: MessageBoxProviderBoundaryResponse;
      reopened: MessageBoxProviderBoundaryResponse;
    }>
  > {
    await this.archive(c, true);
    const block = await this.command(c, 'block');
    const applied = await this.publish(c, block);
    await this.archive(c, false);
    const reopened = await this.publish(c, await this.command(c, 'reopen'));
    return { block, applied, reopened };
  }
  async history(c: ProviderRoute, suffix = ''): Promise<MessageBoxHistoryResponse> {
    const response = await fetch(
      this.f.client.base + '/api/v1/subjects/' + c.subject.id + '/history' + suffix,
      {
        headers: this.headers(this.f.principal),
        signal: AbortSignal.timeout(3500),
      },
    );
    expect(response.status).toBe(200);
    return MessageBoxHistoryResponse.parse(await response.json());
  }
  async startSession(c: ProviderRoute): Promise<string> {
    const response = await fetch(
      this.f.client.base + '/api/v1/subjects/' + c.subject.id + '/session-commands',
      {
        method: 'POST',
        headers: this.headers(this.f.principal),
        body: JSON.stringify({
          action: 'start',
          idempotency_key: randomUUID(),
          expected_version: 0,
          dialog_generation: c.subject.generation,
        }),
        signal: AbortSignal.timeout(3500),
      },
    );
    expect(response.status).toBe(200);
    const active = MessageBoxSessionCommandResponse.parse(await response.json()).current
      .responsibility;
    if (active?.state !== 'active' || active.owner_user_id !== this.f.principal.actorId)
      throw Error('Actual035 session owner absent');
    return active.session_id;
  }
  async unread(c: ProviderRoute): Promise<number> {
    const response = await fetch(this.f.client.base + '/api/v1/subjects?mode=mine', {
      headers: this.headers(this.f.principal),
      signal: AbortSignal.timeout(3500),
    });
    expect(response.status).toBe(200);
    const row = MessageBoxDialogListResponse.parse(await response.json()).items.find(
      (item) => item.id === c.subject.id,
    );
    if (!row) throw Error('Actual own dialog absent');
    return row.unread_count;
  }
  async identity(c: ProviderRoute, identity: unknown): Promise<void> {
    await this.f.access.database.admin.query(
      'UPDATE messaging.conversations SET identity=$3::jsonb WHERE tenant_id=$1 AND id=$2',
      [c.scenario.tenantId, this.f.seed.history.route(c.subject).id, JSON.stringify(identity)],
    );
  }
  async kind(c: ProviderRoute, kind: 'direct' | 'group' | 'channel'): Promise<void> {
    await this.f.access.database.admin.query(
      'UPDATE messaging.conversations SET kind=$3 WHERE tenant_id=$1 AND id=$2',
      [c.scenario.tenantId, this.f.seed.history.route(c.subject).id, kind],
    );
  }
  async message(
    c: ProviderRoute,
    externalId = c.peer + ':10',
    direction: 'inbound' | 'outbound' = 'outbound',
  ): Promise<string> {
    return this.f.seed.history.message(c.scenario, c.subject, {
      externalId,
      direction,
      status: 'delivered',
    });
  }
  async projection(c: ProviderRoute, id: string): Promise<MessageBoxHistoryMessage> {
    const entry = (await this.history(c)).items.find((item) => item.id === id);
    if (entry?.kind !== 'message') throw Error('Allowed history message absent');
    return entry;
  }
}
