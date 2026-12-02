import type { Client } from 'pg';
import { z } from 'zod';

const tables = [
  'media.attachments',
  'messaging.channel_consents',
  'messaging.transfer_reply_accounts',
  'messaging.dialog_commands',
  'messaging.change_intents',
  'messaging.message_reads',
  'messaging.provider_read_watermarks',
  'messaging.messages',
  'messaging.responsibilities',
  'messaging.conversations',
  'messaging.contacts',
  'messaging.subjects',
  'audit.events',
];
const rowSchema = z.record(z.string(), z.unknown());
export class BindingState {
  constructor(readonly admin: Client) {}
  async snapshot(tenantId: string): Promise<Readonly<Record<string, unknown>>> {
    const result: Record<string, unknown> = {};
    for (const table of tables) {
      const rows = await this.admin.query<{ rows: unknown }>(
        "SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb)::text AS rows FROM " +
          table +
          ' t WHERE tenant_id=$1',
        [tenantId],
      );
      result[table] = z.string().parse(rows.rows[0]?.rows);
    }
    return result;
  }
  async rows(tenantId: string, table: string): Promise<readonly Record<string, unknown>[]> {
    if (!tables.includes(table)) throw new Error('Unreviewed fixture table');
    const result = await this.admin.query<{ rows: unknown }>(
      "SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb) AS rows FROM " +
        table +
        ' t WHERE tenant_id=$1',
      [tenantId],
    );
    return z.array(rowSchema).parse(result.rows[0]?.rows);
  }
  async subject(tenantId: string, id: string): Promise<Readonly<Record<string, unknown>>> {
    const result = await this.admin.query(
      'SELECT id,kind,current_group_id,version::int,assignment_version::int,dialog_generation::int,requires_send_acknowledgement FROM messaging.subjects WHERE tenant_id=$1 AND id=$2',
      [tenantId, id],
    );
    return rowSchema.parse(result.rows[0]);
  }
  async cleanup(
    tenantIds: readonly string[],
  ): Promise<readonly Readonly<{ table: string; count: number }>[]> {
    const counts = [];
    for (const table of tables) {
      await this.admin.query('DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])', [
        tenantIds,
      ]);
      const result = await this.admin.query(
        'SELECT count(*)::int AS count FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [tenantIds],
      );
      counts.push({
        table,
        count: z.strictObject({ count: z.literal(0) }).parse(result.rows[0]).count,
      });
    }
    return counts;
  }
}
