import { expect } from 'vitest';
import { z } from 'zod';
import { MessageBoxApiError, MessageBoxMarkReadResponse } from '@app/contracts';
import type { AccessFixture } from './access.js';
import type { PolicyScenario } from './user-group-policy.js';
import type { MessageReadsNativeClient } from './message-reads-native-client.js';
import type { ReadCase, MessageReadsFixture } from './message-reads-fixture.js';
const effectSchema = z.object({ receipts: z.number(), intents: z.number(), audits: z.number() });
export class ReadHttpSupport {
  readonly observations: unknown[] = [];
  constructor(
    private readonly client: MessageReadsNativeClient,
    private readonly access: AccessFixture,
    private readonly principal: () => PolicyScenario,
  ) {}
  get owner(): PolicyScenario {
    return this.principal();
  }
  headers(who = this.owner): Record<string, string> {
    return {
      cookie: who.cookie,
      'x-csrf-token': who.csrf,
      origin: 'https://user-policy.example.invalid',
      'content-type': 'application/json',
    };
  }
  request(path: string, body: unknown, who = this.owner): Promise<Response> {
    return fetch(this.client.base + path, {
      method: 'POST',
      headers: this.headers(who),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  }
  async ok(
    response: Response,
    ids: readonly string[],
    count: number,
  ): Promise<MessageBoxMarkReadResponse> {
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const result = MessageBoxMarkReadResponse.parse(await response.json());
    expect(result.accepted_message_ids).toEqual(ids);
    expect(result.unread_count).toBe(count);
    this.observations.push({ status: response.status, ...result });
    return result;
  }
  async deny(response: Response, status: number, code: string): Promise<void> {
    expect(response.status).toBe(status);
    const error = MessageBoxApiError.parse(await response.json()).error;
    expect(error.code).toBe(code);
    expect(Object.keys(error).sort()).toEqual(['code', 'correlationId', 'message']);
    this.observations.push({ status, code });
  }
  async effects(c: ReadCase): Promise<z.infer<typeof effectSchema>> {
    const result = await this.access.database.admin.query(
      "SELECT (SELECT count(*)::int FROM messaging.message_reads r JOIN messaging.messages m ON r.tenant_id=m.tenant_id AND r.message_id=m.id WHERE m.tenant_id=$1 AND m.subject_id=$2) AS receipts,(SELECT count(*)::int FROM messaging.change_intents WHERE tenant_id=$1 AND subject_id=$2 AND reason='message:read') AS intents,(SELECT count(*)::int FROM audit.events WHERE tenant_id=$1 AND entity_id=$2 AND action='message.read') AS audits",
      [this.owner.tenantId, c.subject.id],
    );
    return effectSchema.parse(result.rows[0]);
  }
  async unchanged(c: ReadCase): Promise<void> {
    expect(await this.effects(c)).toEqual({ receipts: 0, intents: 0, audits: 0 });
  }
}

export async function authorityNegative(
  f: MessageReadsFixture,
  c: ReadCase,
  kind: 'member' | 'tenant' | 'supervisor' | 'scope',
): Promise<void> {
  const sql = {
    member: [
      'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1 AND user_id=$2',
      'UPDATE identity.memberships SET enabled=true WHERE tenant_id=$1 AND user_id=$2',
    ],
    tenant: [
      "UPDATE workspaces.workspaces SET state='suspended' WHERE id=$1 AND $2::uuid IS NOT NULL",
      "UPDATE workspaces.workspaces SET state='active' WHERE id=$1 AND $2::uuid IS NOT NULL",
    ],
    supervisor: [
      "UPDATE identity.memberships SET role='supervisor' WHERE tenant_id=$1 AND user_id=$2",
      "UPDATE identity.memberships SET role='tenant_admin' WHERE tenant_id=$1 AND user_id=$2",
    ],
    scope: [
      'UPDATE messaging.subjects SET current_group_id=$3 WHERE tenant_id=$1 AND id=$2',
      'UPDATE messaging.subjects SET current_group_id=$3 WHERE tenant_id=$1 AND id=$2',
    ],
  } as const;
  const target =
    kind === 'scope' ? c.subject.id : kind === 'supervisor' ? f.viewer.actorId : f.owner.actorId;
  const before = [f.owner.tenantId, target];
  if (kind === 'scope') before.push(f.seedState.group(f.owner, 1));
  try {
    expect((await f.access.database.admin.query(sql[kind][0], before)).rowCount).toBe(1);
    const response = await f.post(c, f.body(c), kind === 'supervisor' ? f.viewer : f.owner);
    const expected = {
      member: { status: 401, code: 'SESSION_UNAVAILABLE' },
      tenant: { status: 404, code: 'RESOURCE_UNAVAILABLE' },
      supervisor: { status: 409, code: 'OWNERSHIP_CHANGED' },
      scope: { status: 404, code: 'RESOURCE_UNAVAILABLE' },
    };
    await f.http.deny(response, expected[kind].status, expected[kind].code);
    await f.http.unchanged(c);
  } finally {
    const restore = [f.owner.tenantId, target];
    if (kind === 'scope') restore.push(f.seedState.group(f.owner));
    expect((await f.access.database.admin.query(sql[kind][1], restore)).rowCount).toBe(1);
  }
}
