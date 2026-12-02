import type { Client } from 'pg';
import { z } from 'zod';

const tables = [
  ['messaging.delivery_observations', 'tenant'],
  ['access.account_groups', 'tenant'],
  ['access.authority_revisions', 'tenant'],
  ['access.change_intents', 'tenant'],
  ['access.user_groups', 'tenant'],
  ['access.user_send_accounts', 'tenant'],
  ['audit.account_logs', 'tenant'],
  ['audit.events', 'tenant'],
  ['audit.platform_security_failures', 'tenant'],
  ['connections.stop_intents', 'tenant'],
  ['identity.change_intent_receipts', 'tenant'],
  ['identity.local_auth_bootstraps', 'bootstrap'],
  ['identity.local_auth_sessions', 'tenant'],
  ['identity.local_login_attempts', 'login'],
  ['identity.password_credentials', 'tenant'],
  ['identity.platform_auth_sessions', 'untouched'],
  ['identity.platform_credentials', 'untouched'],
  ['identity.platform_grants', 'untouched'],
  ['media.attachments', 'tenant'],
  ['messaging.change_intents', 'tenant'],
  ['messaging.channel_consents', 'tenant'],
  ['messaging.contacts', 'tenant'],
  ['messaging.dialog_commands', 'tenant'],
  ['messaging.message_reads', 'tenant'],
  ['messaging.outgoing_outbox', 'tenant'],
  ['messaging.provider_read_boundaries', 'tenant'],
  ['messaging.provider_read_boundary_commands', 'tenant'],
  ['messaging.provider_read_change_intents', 'tenant'],
  ['messaging.provider_read_watermarks', 'tenant'],
  ['messaging.transfer_reply_accounts', 'tenant'],
  ['workspaces.provisioning_intents', 'tenant'],
  ['workspaces.workspaces', 'workspace'],
  ['access.account_assignment_states', 'tenant'],
  ['access.groups', 'tenant'],
  ['access.user_send_policies', 'tenant'],
  ['connections.accounts', 'tenant'],
  ['identity.change_intents', 'tenant'],
  ['identity.memberships', 'tenant'],
  ['identity.platform_principals', 'untouched'],
  ['messaging.send_attempts', 'tenant'],
  ['identity.users', 'tenant'],
  ['messaging.messages', 'tenant'],
  ['messaging.conversations', 'tenant'],
  ['messaging.responsibilities', 'tenant'],
  ['messaging.subjects', 'tenant'],
] as const;
export type OutgoingOwnedIds = Readonly<{
  tenants: readonly string[];
  bootstraps: readonly string[];
  loginBuckets: readonly string[];
}>;
const digestRow = z.strictObject({ count: z.string(), digest: z.string() });
function selection(
  kind: string,
  ids: OutgoingOwnedIds,
): Readonly<{ sql: string; values: readonly string[] }> {
  if (kind === 'tenant') return { sql: 'tenant_id=ANY($1::uuid[])', values: ids.tenants };
  if (kind === 'workspace') return { sql: 'id=ANY($1::uuid[])', values: ids.tenants };
  if (kind === 'bootstrap')
    return { sql: "encode(token_hash,'hex')=ANY($1::text[])", values: ids.bootstraps };
  if (kind === 'login')
    return { sql: "encode(bucket_digest,'hex')=ANY($1::text[])", values: ids.loginBuckets };
  return { sql: 'false AND $1::text[] IS NOT NULL', values: [] };
}
/** Fixed45-table registry; identifiers never come from IPC or request input. */
export class DeliveryNativeCleanup {
  readonly failures: Readonly<{
    stage: string;
    errorClass: string;
    code?: string;
    locations: string[];
  }>[] = [];
  foreignComparison: Readonly<Record<string, unknown>> | undefined;
  record(stage: string, error: unknown): void {
    const parsed = z
      .object({ code: z.unknown().optional(), stack: z.string().optional() })
      .safeParse(error);
    const name = error instanceof Error ? error.constructor.name : 'Unknown';
    const code = parsed.success ? parsed.data.code : undefined;
    const locations = (parsed.success ? (parsed.data.stack ?? '') : '')
      .split('\n')
      .slice(1)
      .flatMap((line) => {
        const found =
          /\/workspace\/apps\/api\/(?:dist|test)\/[A-Za-z0-9_./-]+\/([a-z0-9.-]+\.(?:js|mjs|ts)):(\d+):(\d+)/u.exec(
            line,
          );
        return found ? [found.slice(1, 4).join(':')] : [];
      })
      .slice(0, 5);
    this.failures.push({
      stage,
      errorClass: /^[A-Z][A-Za-z0-9]{1,79}$/u.test(name) ? name : 'Unknown',
      ...(typeof code === 'string' &&
      ['23505', '23514', '23503', '23502', '42501', '42P01', '42703', 'ECONNREFUSED'].includes(code)
        ? { code }
        : {}),
      locations,
    });
  }
  safeFailure(original: unknown, cleanup?: unknown): AggregateError {
    const safe = (value: unknown): Error => {
      const name = value instanceof Error ? value.constructor.name : 'Unknown';
      return new Error(/^[A-Z][A-Za-z0-9]{1,79}$/u.test(name) ? name : 'Unknown');
    };
    return new AggregateError(
      [safe(original), ...(cleanup === undefined ? [] : [safe(cleanup)])],
      'Outgoing setup failed; safe diagnostics recorded',
    );
  }
  constructor(private readonly admin: Client) {}
  async snapshot(
    ids: OutgoingOwnedIds,
    foreign: boolean,
  ): Promise<Readonly<Record<string, unknown>>> {
    const snapshot: Record<string, unknown> = {};
    for (const [table, kind] of tables) {
      const selected = selection(kind, ids);
      const where = foreign ? '(' + selected.sql + ') IS NOT TRUE' : selected.sql;
      const result = await this.admin.query(
        "SELECT count(*)::text AS count,md5(coalesce(string_agg(h,'' ORDER BY h),'')) AS digest FROM (SELECT md5(row_to_json(t)::text) AS h FROM (SELECT * FROM " +
          table +
          ' WHERE ' +
          where +
          ') t) hashes',
        [selected.values],
      );
      snapshot[table] = digestRow.parse(result.rows[0]);
    }
    return Object.freeze(snapshot);
  }
  async remove(ids: OutgoingOwnedIds): Promise<Readonly<Record<string, unknown>>> {
    for (const [table, kind] of tables) {
      if (kind === 'untouched') continue;
      const selected = selection(kind, ids);
      await this.admin.query('DELETE FROM ' + table + ' WHERE ' + selected.sql, [selected.values]);
    }
    const after = await this.snapshot(ids, false);
    for (const value of Object.values(after))
      if (digestRow.parse(value).count !== '0') throw new Error('Outgoing owned rows remain');
    return after;
  }
  async assertForeign(
    before: Readonly<Record<string, unknown>>,
    ids: OutgoingOwnedIds,
  ): Promise<void> {
    const after = await this.snapshot(ids, true);
    const changed = Object.keys(before).filter(
      (table) => JSON.stringify(before[table]) !== JSON.stringify(after[table]),
    );
    this.foreignComparison = { before, after, changed };
    if (changed.length) throw new Error('Outgoing fixture changed foreign rows');
  }
}
