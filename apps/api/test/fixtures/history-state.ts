import { createHash } from 'node:crypto';
import { request } from 'node:http';
import type { Client } from 'pg';
import { z } from 'zod';
import { BindingState } from './binding-state.js';

export async function historyAttempt(
  work: () => Promise<unknown>,
  failures: unknown[],
): Promise<unknown> {
  try {
    return await work();
  } catch (error: unknown) {
    failures.push(error);
    return null;
  }
}
export class HistoryState {
  private readonly business: BindingState;
  constructor(readonly admin: Client) {
    this.business = new BindingState(admin);
  }
  async snapshot(tenantId: string): Promise<Readonly<Record<string, string>>> {
    const result = z.record(z.string(), z.string()).parse(await this.business.snapshot(tenantId));
    for (const table of ['connections.accounts', 'connections.stop_intents']) {
      const rows = await this.admin.query(
        "SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb)::text AS rows FROM " +
          table +
          ' t WHERE tenant_id=$1',
        [tenantId],
      );
      result[table] = z.object({ rows: z.string() }).parse(rows.rows[0]).rows;
    }
    return Object.freeze(result);
  }
  async fingerprint(tenantId: string): Promise<string> {
    return createHash('sha256')
      .update(JSON.stringify(await this.snapshot(tenantId)))
      .digest('hex');
  }
  cleanup(tenants: readonly string[]): Promise<unknown> {
    return this.business.cleanup(tenants);
  }
}
export function rawHistoryGet(
  url: string,
  headers: Record<string, string>,
  body: string,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const call = request(
      url,
      {
        method: 'GET',
        headers: { ...headers, 'content-length': Buffer.byteLength(body).toString() },
        signal: AbortSignal.timeout(15000),
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: unknown) => {
          if (Buffer.isBuffer(chunk)) chunks.push(chunk);
          else reject(new Error('Unexpected native HTTP response chunk'));
        });
        response.on('error', reject);
        response.on('end', () => {
          const status = response.statusCode;
          if (status === undefined) {
            reject(new Error('Missing actual native HTTP status'));
            return;
          }
          const received: Record<string, string> = {};
          for (const [name, value] of Object.entries(response.headers))
            if (value !== undefined)
              received[name] = Array.isArray(value) ? value.join(',') : value;
          resolve(
            new Response(Buffer.concat(chunks).toString('utf8'), { status, headers: received }),
          );
        });
      },
    );
    call.on('error', reject);
    call.end(body);
  });
}
