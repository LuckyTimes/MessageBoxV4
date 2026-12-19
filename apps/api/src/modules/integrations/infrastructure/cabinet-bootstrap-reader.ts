import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { DatabaseRuntime } from '#platform/database/database.module';
import { boundedRead } from '#platform/database/control-operation.adapter';
import { CabinetLaunchUnavailable } from '../domain/cabinet-sso.js';
@Injectable()
export class CabinetBootstrapReader {
  constructor(private readonly runtime: DatabaseRuntime) {}
  async read(reference: string): Promise<Record<string, unknown>> {
    if (!z.uuid().safeParse(reference).success) throw new CabinetLaunchUnavailable();
    const rows = await boundedRead(this.runtime.pool, undefined, async (checkout) => {
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose','integrations.bootstrap.lookup',true), set_config('messagebox.lookup_reference',$1,true)",
        [reference],
      );
      return (
        await checkout.client.query<Record<string, unknown>>(
          'SELECT tenant_id AS "tenantId", payload, consumed, revoked, token_hash AS "tokenHash", expires_at::text AS "expiresAt" FROM integrations.cabinet_launches WHERE id=$1 AND NOT consumed AND NOT revoked AND expires_at>clock_timestamp()',
          [reference],
        )
      ).rows;
    });
    const [row] = rows;
    if (rows.length !== 1 || !row) throw new CabinetLaunchUnavailable();
    return row;
  }
}
