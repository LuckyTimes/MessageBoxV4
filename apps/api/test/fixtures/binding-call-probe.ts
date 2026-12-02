import { expect } from 'vitest';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { z } from 'zod';
const probeIdentity = z.strictObject({
  oid: z.int().positive(),
  database: z.literal('mb4_synthetic_verify'),
  owner: z.literal('mb4_fixture_admin'),
  kind: z.literal('r'),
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
});
export class BindingCallProbe {
  readonly probes = new Map<string, number>();
  readonly knownProbes = new Set<string>();
  async createCallProbe(): Promise<string> {
    const name = 'call_mb4037_probe_' + randomUUID().replaceAll('-', '');
    if (!/^call_mb4037_probe_[a-f0-9]{32}$/.test(name)) throw new Error('Invalid own probe');
    await this.admin.query('CREATE TABLE messaging.' + name + ' (marker boolean)');
    this.knownProbes.add(name);
    const row = await this.readIdentity(name);
    const oid = z.object({ oid: z.int().positive() }).parse(row).oid;
    this.probes.set(name, oid);
    const identity = probeIdentity.parse(row);
    await this.recordProbe({ name, created: true, identity });
    return name;
  }
  async dropCallProbe(name: string): Promise<void> {
    const oid = this.probes.get(name);
    if (oid === undefined || oid <= 0 || !/^call_mb4037_probe_[a-f0-9]{32}$/.test(name))
      throw new Error('Not own created probe');
    const identity = probeIdentity.parse(await this.readIdentity(name));
    const current = identity.oid;
    if (current !== oid) throw new Error('Own probe identity changed');
    await this.admin.query('DROP TABLE messaging.' + name);
    this.probes.delete(name);
    await this.recordProbe({
      name,
      created: false,
      oid: current,
      identity,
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
  private async readIdentity(name: string): Promise<unknown> {
    const result = await this.admin.query<Record<string, unknown>>(
      "SELECT c.oid::int AS oid,current_database() AS database,pg_get_userbyid(c.relowner) AS owner,c.relkind AS kind,jsonb_build_object('SELECT',has_table_privilege('mb4_runtime',c.oid,'SELECT'),'INSERT',has_table_privilege('mb4_runtime',c.oid,'INSERT'),'UPDATE',has_table_privilege('mb4_runtime',c.oid,'UPDATE'),'DELETE',has_table_privilege('mb4_runtime',c.oid,'DELETE'),'TRUNCATE',has_table_privilege('mb4_runtime',c.oid,'TRUNCATE'),'TRIGGER',has_table_privilege('mb4_runtime',c.oid,'TRIGGER'),'REFERENCES',has_table_privilege('mb4_runtime',c.oid,'REFERENCES')) AS runtime_privileges,(SELECT count(*)::int FROM messaging." +
        name +
        ") AS rows FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='messaging' AND c.relname=$1",
      [name],
    );
    return result.rows[0];
  }
  private async recordProbe(
    input: Readonly<{ name: string; created: boolean; [key: string]: unknown }>,
  ): Promise<void> {
    const directory = new URL(
      '../../../../.cache/messagebox-v4/MB4-037/remaining/probes/',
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
}
