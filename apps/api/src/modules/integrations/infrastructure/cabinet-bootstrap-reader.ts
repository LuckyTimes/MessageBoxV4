import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { MessageBoxCabinetBootstrapResponse } from '@app/contracts';
import { DatabaseRuntime } from '#platform/database/database.module';
import { boundedRead } from '#platform/database/control-operation.adapter';
import { CabinetLaunchUnavailable } from '../domain/cabinet-sso.js';
@Injectable()
export class CabinetBootstrapReader {
  constructor(private readonly runtime: DatabaseRuntime) {}
  async read(reference: string): Promise<unknown> {
    if (!z.uuid().safeParse(reference).success) throw new CabinetLaunchUnavailable();
    const rows = await boundedRead(this.runtime.pool, undefined, async (checkout) => {
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose','integrations.bootstrap.lookup',true), set_config('messagebox.lookup_reference',$1,true)",
        [reference],
      );
      return (
        await checkout.client.query<Record<string, unknown>>(
          'SELECT id AS reference, payload->>\'parentOrigin\' AS "parentOrigin", \'cabinet\' AS purpose, expires_at::text AS "expiresAt" FROM integrations.cabinet_launches WHERE id=$1 AND NOT consumed AND NOT revoked AND expires_at>clock_timestamp()',
          [reference],
        )
      ).rows;
    });
    if (rows.length !== 1) throw new CabinetLaunchUnavailable();
    const row = rows[0];
    if (!row || typeof row['expiresAt'] !== 'string') throw new CabinetLaunchUnavailable();
    return MessageBoxCabinetBootstrapResponse.parse({
      ...row,
      expiresAt: new Date(row['expiresAt']).toISOString(),
    });
  }
}
