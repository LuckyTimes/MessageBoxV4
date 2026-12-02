import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { DatabaseRuntime } from '#platform/database/database.module';
import type { OutboundWorkerSeed } from '../application/outbound-worker.repository.js';

const routingRow = z.object({
  tenantId: z.uuid(),
  actorId: z.uuid(),
  outboxId: z.uuid(),
  subjectId: z.uuid(),
  accountId: z.uuid(),
  messageId: z.uuid(),
  reference: z.string(),
  attemptId: z.uuid(),
  nextRunAt: z.string(),
});
/** Finite routing lookup only. No content read, principal, permission or worker claim. */
@Injectable()
export class OutboundWorkerDiscovery {
  private after: Readonly<{ at: string; id: string }> | null = null;
  constructor(private readonly runtime: DatabaseRuntime) {}
  async pending(signal: AbortSignal): Promise<readonly OutboundWorkerSeed[]> {
    const checkout = await this.runtime.pool.checkout(signal);
    try {
      await this.runtime.pool.verify(checkout);
      await checkout.client.query('BEGIN READ ONLY');
      await checkout.client.query("SET LOCAL statement_timeout='1000ms'");
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose','outbound-worker-routing',true)",
      );
      const result = await checkout.client.query(
        `SELECT tenant_id AS "tenantId",actor_user_id AS "actorId",
        id AS "outboxId",subject_id AS "subjectId",account_id AS "accountId",message_id AS "messageId",
        original_session_reference AS reference,current_attempt_id AS "attemptId", next_run_at::text AS "nextRunAt"
        FROM messaging.outgoing_outbox
        WHERE original_session_reference IS NOT NULL AND original_command_key IS NOT NULL
          AND next_run_at<=statement_timestamp() AND ($1::timestamptz IS NULL OR (next_run_at,id)>($1::timestamptz,$2::uuid))
          AND (lease_expires_at IS NULL OR lease_expires_at<=statement_timestamp())
        ORDER BY next_run_at,id LIMIT 16`,
        [this.after?.at ?? null, this.after?.id ?? null],
      );
      const rows = routingRow.array().max(16).parse(result.rows);
      const last = rows.at(-1);
      this.after = last ? { at: last.nextRunAt, id: last.outboxId } : null;
      await checkout.client.query('COMMIT');
      await this.runtime.pool.release(checkout);
      return rows.map((row) => Object.freeze({ ...row, accountIds: Object.freeze([]) }));
    } catch (error) {
      this.runtime.pool.discard(checkout);
      throw error;
    }
  }
}
