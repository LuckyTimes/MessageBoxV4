import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Client } from 'pg';
export class ProviderReceiptEffects {
  constructor(
    readonly admin: Client,
    readonly tenants: readonly string[],
  ) {}
  async snapshot(): Promise<Readonly<Record<string, string>>> {
    const result: Record<string, string> = {};
    for (const table of [
      'messaging.provider_read_watermarks',
      'messaging.provider_read_change_intents',
      'messaging.provider_read_boundaries',
      'messaging.provider_read_boundary_commands',
      'messaging.message_reads',
      'messaging.change_intents',
      'audit.events',
    ]) {
      const rows = await this.admin.query(
        "SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]')::text AS value FROM " +
          table +
          ' t WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
      result[table] = createHash('sha256')
        .update(z.object({ value: z.string() }).parse(rows.rows[0]).value)
        .digest('hex');
    }
    return result;
  }
  async peer(
    tenant: string,
    account: string,
    peer: string,
  ): Promise<Readonly<{ watermarks: number; hints: number }>> {
    const result = await this.admin.query(
      'SELECT (SELECT count(*)::int FROM messaging.provider_read_watermarks WHERE tenant_id=$1 AND account_id=$2 AND external_conversation_id=$3) AS watermarks,(SELECT count(*)::int FROM messaging.provider_read_change_intents WHERE tenant_id=$1 AND account_id=$2 AND external_conversation_id=$3) AS hints',
      [tenant, account, peer],
    );
    return z.object({ watermarks: z.int(), hints: z.int() }).parse(result.rows[0]);
  }
  async watermark(
    tenant: string,
    account: string,
    peer: string,
  ): Promise<
    readonly Readonly<{
      maximum: number;
      epoch: string | null;
      fingerprint: string | null;
      observed: string;
    }>[]
  > {
    const result = await this.admin.query(
      'SELECT max_message_id::int AS maximum,boundary_epoch::text AS epoch,native_identity_fingerprint AS fingerprint,observed_at::text AS observed FROM messaging.provider_read_watermarks WHERE tenant_id=$1 AND account_id=$2 AND external_conversation_id=$3',
      [tenant, account, peer],
    );
    return z
      .array(
        z.object({
          maximum: z.int(),
          epoch: z.string().nullable(),
          fingerprint: z.string().nullable(),
          observed: z.string(),
        }),
      )
      .parse(result.rows);
  }
  async cleanupProvider(): Promise<void> {
    for (const table of [
      'messaging.provider_read_change_intents',
      'messaging.provider_read_boundary_commands',
      'messaging.provider_read_boundaries',
      'messaging.provider_read_watermarks',
    ])
      await this.admin.query('DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])', [
        this.tenants,
      ]);
  }
  async globalPlatform(): Promise<Readonly<Record<string, string>>> {
    const result: Record<string, string> = {};
    for (const table of [
      'platform_auth_sessions',
      'platform_credentials',
      'platform_grants',
      'platform_principals',
    ]) {
      const rows = await this.admin.query(
        "SELECT count(*)::text AS count,md5(coalesce(string_agg(digest,'' ORDER BY digest),'')) AS digest FROM (SELECT md5(row_to_json(t)::text) AS digest FROM identity." +
          table +
          ' t) rows',
      );
      const row = z.object({ count: z.string(), digest: z.string() }).parse(rows.rows[0]);
      result['identity.' + table] = row.count + ':' + row.digest;
    }
    return result;
  }
  async cleanupLoginBuckets(digests: readonly string[]): Promise<void> {
    if (digests.some((value) => !/^[a-f0-9]{64}$/u.test(value)))
      throw Error('Invalid own login digest');
    await this.admin.query(
      'DELETE FROM identity.local_login_attempts WHERE bucket_digest=ANY($1::bytea[])',
      [digests.map((value) => Buffer.from(value, 'hex'))],
    );
  }
  async remainingGlobal(
    bootstraps: readonly string[],
    buckets: readonly string[],
  ): Promise<unknown> {
    const result = await this.admin.query(
      'SELECT (SELECT count(*)::int FROM identity.local_auth_bootstraps WHERE token_hash=ANY($1::bytea[])) AS bootstraps,(SELECT count(*)::int FROM identity.local_login_attempts WHERE bucket_digest=ANY($2::bytea[])) AS buckets',
      [
        bootstraps.map((value) => Buffer.from(value, 'hex')),
        buckets.map((value) => Buffer.from(value, 'hex')),
      ],
    );
    return z.object({ bootstraps: z.literal(0), buckets: z.literal(0) }).parse(result.rows[0]);
  }
  async remaining(): Promise<readonly Readonly<{ table: string; count: number }>[]> {
    const rows = await this.admin.query(
      "SELECT table_schema,table_name FROM information_schema.columns WHERE column_name='tenant_id' AND table_schema IN ('identity','access','workspaces','connections','messaging','audit','media') ORDER BY table_schema,table_name",
    );
    const tables = z
      .array(
        z.object({
          table_schema: z.string().regex(/^[a-z_]+$/u),
          table_name: z.string().regex(/^[a-z_]+$/u),
        }),
      )
      .parse(rows.rows);
    const result = [];
    for (const table of tables) {
      const name = table.table_schema + '.' + table.table_name;
      const count = await this.admin.query(
        'SELECT count(*)::int AS count FROM ' + name + ' WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
      result.push({ table: name, ...z.object({ count: z.int() }).parse(count.rows[0]) });
    }
    const workspaces = await this.admin.query(
      'SELECT count(*)::int AS count FROM workspaces.workspaces WHERE id=ANY($1::uuid[])',
      [this.tenants],
    );
    result.push({
      table: 'workspaces.workspaces',
      ...z.object({ count: z.int() }).parse(workspaces.rows[0]),
    });
    return result;
  }
}
