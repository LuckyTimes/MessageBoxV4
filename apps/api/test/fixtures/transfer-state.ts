import { expect } from 'vitest';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { z } from 'zod';
import type { PolicyScenario } from './user-group-policy.js';
import type { SessionSubject } from './session-state.js';
const tables = [
  'channel_consents',
  'transfer_reply_accounts',
  'dialog_commands',
  'change_intents',
  'message_reads',
  'provider_read_watermarks',
  'messages',
  'responsibilities',
  'conversations',
  'contacts',
  'subjects',
];
export class TransferFixtureState {
  readonly probes = new Map<string, number>();
  readonly knownProbes = new Set<string>();
  async createCallProbe(): Promise<string> {
    const name = 'call_mb4036_probe_' + randomUUID().replaceAll('-', '');
    if (!/^call_mb4036_probe_[a-f0-9]{32}$/.test(name)) throw new Error('Invalid own probe');
    await this.admin.query('CREATE TABLE messaging.' + name + ' (marker boolean)');
    this.knownProbes.add(name);
    const result = await this.admin.query(
      "SELECT c.oid::int AS oid,current_database() AS database,pg_get_userbyid(c.relowner) AS owner,jsonb_build_object('SELECT',has_table_privilege('mb4_runtime',c.oid,'SELECT'),'INSERT',has_table_privilege('mb4_runtime',c.oid,'INSERT'),'UPDATE',has_table_privilege('mb4_runtime',c.oid,'UPDATE'),'DELETE',has_table_privilege('mb4_runtime',c.oid,'DELETE'),'TRUNCATE',has_table_privilege('mb4_runtime',c.oid,'TRUNCATE'),'TRIGGER',has_table_privilege('mb4_runtime',c.oid,'TRIGGER'),'REFERENCES',has_table_privilege('mb4_runtime',c.oid,'REFERENCES')) AS runtime_privileges,(SELECT count(*)::int FROM messaging." +
        name +
        ") AS rows FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='messaging' AND c.relname=$1",
      [name],
    );
    const oid = z.object({ oid: z.int().positive() }).parse(result.rows[0]).oid;
    this.probes.set(name, oid);
    const identity = z
      .strictObject({
        oid: z.int().positive(),
        database: z.string(),
        owner: z.string(),
        runtime_privileges: z.strictObject({
          SELECT: z.literal(false),
          INSERT: z.literal(false),
          UPDATE: z.literal(false),
          DELETE: z.literal(false),
          TRUNCATE: z.literal(false),
          TRIGGER: z.literal(false),
          REFERENCES: z.literal(false),
        }),
        rows: z.literal(0),
      })
      .parse(result.rows[0]);
    await this.recordProbe({ name, created: true, identity });
    return name;
  }
  async dropCallProbe(name: string): Promise<void> {
    const oid = this.probes.get(name);
    if (oid === undefined || oid <= 0 || !/^call_mb4036_probe_[a-f0-9]{32}$/.test(name))
      throw new Error('Not own created probe');
    const result = await this.admin.query('SELECT to_regclass($1)::oid::int AS oid', [
      'messaging.' + name,
    ]);
    const current = z.strictObject({ oid: z.int().positive() }).parse(result.rows[0]).oid;
    if (current !== oid) throw new Error('Own probe identity changed');
    await this.admin.query('DROP TABLE messaging.' + name);
    this.probes.delete(name);
    await this.recordProbe({
      name,
      created: false,
      oid: current,
      absent: await this.callProbeAbsent(name),
    });
  }
  async callProbeAbsent(name: string): Promise<boolean> {
    if (!this.knownProbes.has(name)) throw new Error('Unknown own probe');
    const result = await this.admin.query('SELECT to_regclass($1) IS NULL AS absent', [
      'messaging.' + name,
    ]);
    return z.strictObject({ absent: z.literal(true) }).parse(result.rows[0]).absent;
  }
  private async recordProbe(
    input: Readonly<{ name: string; created: boolean; [key: string]: unknown }>,
  ): Promise<void> {
    const directory = new URL(
      '../../../../.cache/messagebox-v4/MB4-036/sequential-20261113/probes/',
      import.meta.url,
    );
    await mkdir(directory, { recursive: true });
    const body = {
      ...input,
      purpose: 'Own empty physical readiness guard probe; no real call participant',
    };
    await writeFile(
      new URL(input.name + (input.created ? '-created.json' : '-dropped.json'), directory),
      JSON.stringify(body, null, 2) + '\n',
      { flag: 'wx' },
    );
    this.observations.push({
      caseName: expect.getState().currentTestName ?? null,
      kind: 'own-call-probe',
      ...body,
    });
  }

  readonly observations: unknown[] = [];
  constructor(readonly admin: Client) {}
  async snapshot(s: Pick<PolicyScenario, 'tenantId'>): Promise<Readonly<Record<string, unknown>>> {
    const result: Record<string, unknown> = {};
    for (const table of tables) {
      const rows = await this.admin.query<{ rows: unknown }>(
        "SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb) AS rows FROM messaging." +
          table +
          ' t WHERE tenant_id=$1',
        [s.tenantId],
      );
      result[table] = rows.rows[0]?.rows;
    }
    this.observations.push({
      caseName: expect.getState().currentTestName ?? null,
      tenantId: s.tenantId,
      kind: 'snapshot',
      projection: result,
    });
    return result;
  }
  async subject(
    s: PolicyScenario,
    id: string,
  ): Promise<
    Readonly<{
      id: string;
      version: number;
      assignment_version: number;
      current_group_id: string | null;
      requires_send_acknowledgement: boolean;
    }>
  > {
    const result = await this.admin.query(
      'SELECT id,version::int,assignment_version::int,current_group_id,requires_send_acknowledgement FROM messaging.subjects WHERE tenant_id=$1 AND id=$2',
      [s.tenantId, id],
    );
    const projection = z
      .strictObject({
        id: z.uuid(),
        version: z.int(),
        assignment_version: z.int(),
        current_group_id: z.uuid().nullable(),
        requires_send_acknowledgement: z.boolean(),
      })
      .parse(result.rows[0]);
    this.observations.push({
      caseName: expect.getState().currentTestName ?? null,
      tenantId: s.tenantId,
      kind: 'subject',
      projection,
    });
    return projection;
  }
  async route(
    s: PolicyScenario,
    subject: SessionSubject,
    accountId: string,
  ): Promise<SessionSubject> {
    const id = randomUUID();
    await this.admin.query(
      "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,($1::uuid)::text,'{}'::jsonb,'direct')",
      [id, s.tenantId, subject.id, accountId],
    );
    return { ...subject, conversationId: id, accountId };
  }
  async cleanup(
    tenantIds: readonly string[],
  ): Promise<readonly Readonly<{ table: string; count: number }>[]> {
    for (const name of [...this.probes.keys()]) await this.dropCallProbe(name);
    for (const name of this.knownProbes) await this.callProbeAbsent(name);
    const counts = [];
    for (const table of tables) {
      await this.admin.query(
        'DELETE FROM messaging.' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [tenantIds],
      );
      const result = await this.admin.query(
        'SELECT count(*)::int AS count FROM messaging.' +
          table +
          ' WHERE tenant_id=ANY($1::uuid[])',
        [tenantIds],
      );
      const count = z.strictObject({ count: z.literal(0) }).parse(result.rows[0]).count;
      counts.push({ table, count });
    }
    return counts;
  }
}
