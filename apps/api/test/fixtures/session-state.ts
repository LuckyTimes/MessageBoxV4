import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { z } from 'zod';
import type { PolicyScenario } from './user-group-policy.js';

export interface SessionSubject {
  readonly id: string;
  readonly tenantId: string;
  readonly groupId: string;
  readonly conversationId: string;
  readonly accountId: string;
}
export interface PendingMessage {
  readonly historyGroupId?: string | null;
  readonly sessionId?: string | null;
  readonly conversation?: SessionSubject;
}
export class SessionFixtureState {
  readonly probes = new Set<string>();
  readonly knownProbes = new Set<string>();
  constructor(readonly admin: Client) {}
  async subject(s: PolicyScenario, unassigned = false): Promise<SessionSubject> {
    const id = randomUUID(),
      conversationId = randomUUID();
    const groupId = s.groupIds[0],
      accountId = s.accountIds[0];
    if (!groupId || !accountId) throw new Error('Missing seeded actual group/account');
    await this.admin.query(
      "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation) VALUES($1,$2,'contact','Session synthetic',$3,7)",
      [id, s.tenantId, unassigned ? null : groupId],
    );
    await this.admin.query(
      "INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,'[]'::jsonb)",
      [id, s.tenantId],
    );
    await this.admin.query(
      "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,$6::jsonb,'direct')",
      [
        conversationId,
        s.tenantId,
        id,
        accountId,
        conversationId,
        JSON.stringify({
          messenger: 'telegram',
          external_peer_id: conversationId,
          username: null,
          phone: null,
        }),
      ],
    );
    return { id, tenantId: s.tenantId, groupId, conversationId, accountId };
  }
  async responsibility(
    s: PolicyScenario,
    subject: SessionSubject,
    input: Readonly<{ owner?: string; group?: string; ended?: boolean }> = {},
  ): Promise<string> {
    const id = randomUUID();
    await this.admin.query(
      "INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,started_by_user_id,group_id,ended_at,ended_by_user_id,close_reason) VALUES($1,$2,$3,$4,$4,$5,CASE WHEN $6 THEN now() ELSE NULL END,CASE WHEN $6 THEN $4::uuid ELSE NULL END,CASE WHEN $6 THEN 'closed' ELSE NULL END)",
      [
        id,
        s.tenantId,
        subject.id,
        input.owner ?? s.actorId,
        input.group ?? subject.groupId,
        input.ended ?? false,
      ],
    );
    return id;
  }
  async message(
    s: PolicyScenario,
    subject: SessionSubject,
    input: PendingMessage = {},
  ): Promise<string> {
    const id = randomUUID(),
      route = input.conversation ?? subject;
    await this.admin.query(
      "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,direction,source,author,text) VALUES($1,$2,$3,$4,$5,$6,$7,'inbound','history',$8::jsonb,'Pending synthetic')",
      [
        id,
        s.tenantId,
        subject.id,
        route.conversationId,
        route.accountId,
        input.sessionId ?? null,
        input.historyGroupId ?? null,
        JSON.stringify({ type: 'external', original_id: id }),
      ],
    );
    return id;
  }
  async snapshot(s: PolicyScenario): Promise<Readonly<Record<string, unknown>>> {
    const result: Record<string, unknown> = {};
    for (const table of [
      'subjects',
      'contacts',
      'conversations',
      'responsibilities',
      'messages',
      'dialog_commands',
      'change_intents',
    ]) {
      const rows = await this.admin.query<{ rows: unknown }>(
        "SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb) AS rows FROM messaging." +
          table +
          ' t WHERE tenant_id=$1',
        [s.tenantId],
      );
      result[table] = rows.rows[0]?.rows;
    }
    return result;
  }
  async messages(s: PolicyScenario): Promise<readonly Record<string, unknown>[]> {
    return (
      await this.admin.query<Record<string, unknown>>(
        'SELECT id,session_id,history_group_id,author,attachment_ids FROM messaging.messages WHERE tenant_id=$1 ORDER BY id',
        [s.tenantId],
      )
    ).rows;
  }
  async createCallProbe(): Promise<string> {
    const name = 'call_mb4035_probe_' + randomUUID().replaceAll('-', '');
    if (!/^call_mb4035_probe_[a-f0-9]{32}$/.test(name)) throw new Error('Invalid own probe');
    await this.admin.query('CREATE TABLE messaging.' + name + ' (marker boolean)');
    this.probes.add(name);
    this.knownProbes.add(name);
    await this.recordProbe(name, true);
    return name;
  }
  async dropCallProbe(name: string): Promise<void> {
    if (!this.probes.has(name)) throw new Error('Probe was not created by this fixture');
    await this.admin.query('DROP TABLE messaging.' + name);
    this.probes.delete(name);
    await this.recordProbe(name, false);
  }
  private async recordProbe(name: string, created: boolean): Promise<void> {
    const directory = new URL(
      '../../../../.cache/messagebox-v4/MB4-035/sequential-20261113/probes/',
      import.meta.url,
    );
    await mkdir(directory, { recursive: true });
    await writeFile(
      new URL(name + (created ? '-created' : '-dropped') + '.json', directory),
      JSON.stringify(
        { name, created, purpose: 'fixture-only unsupported physical-owner guard; no data/grants' },
        null,
        2,
      ) + String.fromCharCode(10),
      { flag: 'wx' },
    );
  }
  async cleanup(tenantIds: readonly string[]): Promise<unknown> {
    const probes = [...this.probes];
    for (const name of probes) await this.dropCallProbe(name);
    for (const table of [
      'dialog_commands',
      'change_intents',
      'message_reads',
      'provider_read_watermarks',
      'messages',
      'responsibilities',
      'conversations',
      'contacts',
      'subjects',
    ])
      await this.admin.query(
        'DELETE FROM messaging.' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [tenantIds],
      );
    const counts = await this.counts(tenantIds);
    const probe: unknown = (
      await this.admin.query(
        "SELECT count(*)::int AS count FROM pg_tables WHERE schemaname='messaging' AND tablename LIKE 'call_mb4035_probe_%'",
      )
    ).rows[0];
    if (
      counts.some((row) => row.count !== 0) ||
      !z.strictObject({ count: z.literal(0) }).safeParse(probe).success
    )
      throw new Error('Own session fixture cleanup incomplete');
    return { tenantIds, counts, probesDropped: probes, probeAbsent: true };
  }
  private async counts(
    tenantIds: readonly string[],
  ): Promise<Readonly<{ table: string; count: number }>[]> {
    const counts = [];
    for (const table of [
      'dialog_commands',
      'change_intents',
      'message_reads',
      'provider_read_watermarks',
      'messages',
      'responsibilities',
      'conversations',
      'contacts',
      'subjects',
    ]) {
      const result = await this.admin.query(
        'SELECT count(*)::int AS count FROM messaging.' +
          table +
          ' WHERE tenant_id=ANY($1::uuid[])',
        [tenantIds],
      );
      counts.push({
        table,
        count: z.strictObject({ count: z.int().nonnegative() }).parse(result.rows[0]).count,
      });
    }
    return counts;
  }
}
