import { Injectable, Inject } from '@nestjs/common';
import { and, eq, ne, or, sql } from 'drizzle-orm';
import { MessageBoxDialogSdkFrameMetadataV1 } from '@app/contracts';
import { z } from 'zod';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DatabaseRuntime } from '#platform/database/database.module';
import { boundedRead } from '#platform/database/control-operation.adapter';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  DialogRepository,
  hasExclusiveDialogAuthority,
} from '../application/dialog-embed-api.port.js';
import {
  DialogDenied,
  DialogUnavailable,
  type DialogAssertionReplay,
  type DialogState,
} from '../domain/dialog-embed-api.js';
import { cabinetCredential } from './cabinet-sso-adapter.js';
import { reserveD03Assertion } from './d03-assertion-replay.js';
import { dialogLaunches as table } from './persistence/dialog-embed-api.table.js';
const stateSchema = z.strictObject({
  id: z.uuid(),
  tenantId: z.uuid(),
  integrationId: z.uuid(),
  userId: z.uuid(),
  mappingId: z.uuid(),
  integrationRevision: z.number().int().positive(),
  mappingRevision: z.number().int().positive(),
  subject: z.string(),
  parentOrigin: z.string(),
  subjectId: z.uuid(),
  scopeRevision: z.number().int().positive(),
  accessConfigVersion: z.number().int().positive().optional(),
  callMediaRevision: z.number().int().positive().optional(),
  codeHash: z.string(),
  tokenHash: z.string().nullable(),
  expiresAt: z.string(),
  assertionExpiresAt: z.string(),
  consumed: z.boolean(),
  revoked: z.boolean(),
  sdkGrant: z
    .strictObject({
      externalSessionHash: z.string().regex(/^[a-f0-9]{64}$/u),
      binding: z
        .strictObject({
          correlation: MessageBoxDialogSdkFrameMetadataV1.shape.correlation,
          expiresAt: z.iso.datetime(),
        })
        .optional(),
    })
    .optional(),
  local: z.strictObject({
    membershipId: z.uuid(),
    membershipRevision: z.string(),
    credentialRevision: z.string(),
    authRevision: z.string(),
    lifecycleRevision: z.number().int().positive(),
    role: z.enum(['manager', 'supervisor', 'tenant_admin']),
  }),
});
@Injectable()
export class DrizzleDialogEmbed extends DialogRepository {
  constructor(
    private readonly runtime: DatabaseRuntime,
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  async lookup(
    raw: string,
    kind: 'code' | 'bearer',
    confirmation?: Readonly<{ tenantId: string; integrationId: string; reference: string }>,
  ): Promise<DialogState> {
    const c = cabinetCredential(raw, kind === 'code' ? 'mbdc1' : 'mbdb1');
    if (confirmation && (c.tenantId !== confirmation.tenantId || c.id !== confirmation.reference))
      throw new DialogDenied();
    const rows = await boundedRead(this.runtime.pool, undefined, async (checkout) => {
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose',$1,true),set_config('messagebox.lookup_tenant_id',$2,true),set_config('messagebox.lookup_credential_sha256',$3,true)",
        ['integrations.dialog.' + kind + '.lookup', c.tenantId, c.hash],
      );
      return (
        await checkout.client.query<Record<string, unknown>>(
          'SELECT payload FROM integrations.dialog_launches WHERE tenant_id=$1 AND id=$2 AND ' +
            (kind === 'code' ? 'code_hash' : 'token_hash') +
            '=$3 AND ($4::uuid IS NULL OR integration_id=$4) LIMIT 2',
          [c.tenantId, c.id, c.hash, confirmation?.integrationId ?? null],
        )
      ).rows;
    });
    if (rows.length !== 1) throw new DialogUnavailable();
    const s = stateSchema.parse(rows[0]?.['payload']);
    if (s.tenantId !== c.tenantId || s.id !== c.id) throw new DialogUnavailable();
    return s;
  }
  async find(scope: TransactionScope, id: string): Promise<DialogState> {
    const exclusive = hasExclusiveDialogAuthority(scope);
    const query = this.db(scope, exclusive ? 'exclusive' : 'shared')
      .select()
      .from(table)
      .where(and(eq(table.tenantId, scope.tenantId), eq(table.id, id)));
    const [row] = await (exclusive ? query.for('update') : query);
    if (row?.payload.id !== id || row.payload.tenantId !== scope.tenantId)
      throw new DialogUnavailable();
    return row.payload.sdkGrant === undefined ? row.payload : stateSchema.parse(row.payload);
  }
  async hasSdkReplay(scope: TransactionScope, state: DialogState): Promise<boolean> {
    const grant = state.sdkGrant;
    if (!grant?.binding) return false;
    const { correlation } = grant.binding;
    const [replay] = await this.db(scope)
      .select({ id: table.id })
      .from(table)
      .where(
        and(
          eq(table.tenantId, scope.tenantId),
          eq(table.integrationId, state.integrationId),
          ne(table.id, state.id),
          sql`${table.payload}->>'userId' = ${state.userId}`,
          sql`${table.payload} #>> '{sdkGrant,externalSessionHash}' = ${grant.externalSessionHash}`,
          or(
            sql`${table.payload} #>> '{sdkGrant,binding,correlation,requestNonce}' = ${correlation.requestNonce}`,
            and(
              sql`${table.payload} #>> '{sdkGrant,binding,correlation,instanceId}' = ${correlation.instanceId}`,
              sql`${table.payload} #> '{sdkGrant,binding,correlation,generation}' >= to_jsonb(${correlation.generation}::bigint)`,
            ),
          ),
        ),
      )
      .limit(1);
    return replay !== undefined;
  }
  reserveAssertion(
    scope: TransactionScope,
    replay: DialogAssertionReplay,
  ): Promise<'fresh' | 'retry' | 'used'> {
    return reserveD03Assertion(this.db(scope), scope.tenantId, replay);
  }
  async save(scope: TransactionScope, state: DialogState, create = false): Promise<void> {
    const values = {
      id: state.id,
      tenantId: scope.tenantId,
      integrationId: state.integrationId,
      codeHash: state.codeHash,
      tokenHash: state.tokenHash,
      payload: state,
      expiresAt: state.expiresAt,
      updatedAt: new Date(),
    };
    const db = this.db(scope);
    if (create) {
      await db.insert(table).values(values);
      return;
    }
    const rows = await db
      .update(table)
      .set(values)
      .where(and(eq(table.tenantId, scope.tenantId), eq(table.id, state.id)))
      .returning({ id: table.id });
    if (rows.length !== 1) throw new DialogUnavailable();
  }
  private db(scope: TransactionScope, mode: 'shared' | 'exclusive' = 'exclusive') {
    const b = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
    return this.database.resolve(scope, b);
  }
}
