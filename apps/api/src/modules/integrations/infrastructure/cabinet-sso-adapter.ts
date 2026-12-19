import { CabinetBootstrapReader } from './cabinet-bootstrap-reader.js';
import { stageCabinetRevocation } from './cabinet-revocation-intent.js';
import { randomUUID, createHash } from 'node:crypto';
import { Injectable, Inject } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { MessageBoxIntegrationConfig } from '@app/contracts';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { reserveD03Assertion } from './d03-assertion-replay.js';
import { DatabaseRuntime } from '#platform/database/database.module';
import { boundedRead } from '#platform/database/control-operation.adapter';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CabinetSsoRepository } from '../application/cabinet-sso.port.js';
import type { IntegrationTrust } from '../application/integration-admin.port.js';
import {
  CabinetDenied,
  CabinetLaunchUnavailable,
  type CabinetState,
  type CabinetCandidate,
} from '../domain/cabinet-sso.js';
import {
  cabinetLaunches as launches,
  cabinetRevocations as revocations,
} from './persistence/cabinet-sso.table.js';
export function cabinetHash(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}
export function cabinetCredential(
  raw: string,
  prefix: string,
): Readonly<{ tenantId: string; id: string; hash: string; secret: string }> {
  const parsed = z
    .string()
    .regex(new RegExp('^' + prefix + '\\.[a-f0-9-]{36}\\.[a-f0-9-]{36}\\.[A-Za-z0-9_-]{43}$'))
    .safeParse(raw);
  if (!parsed.success) throw new CabinetDenied();
  const [, tenantId, id, secret] = raw.split('.');
  if (
    !z.uuid().safeParse(tenantId).success ||
    !z.uuid().safeParse(id).success ||
    !tenantId ||
    !id ||
    !secret
  )
    throw new CabinetDenied();
  if (Buffer.from(secret, 'base64url').toString('base64url') !== secret) throw new CabinetDenied();
  return { tenantId, id, secret, hash: cabinetHash(raw) };
}
const candidateSchema = z.strictObject({
  tenantId: z.uuid(),
  integrationId: z.uuid(),
  revision: z.coerce.number().int().positive(),
  config: MessageBoxIntegrationConfig,
  mappingId: z.uuid(),
  mappingRevision: z.coerce.number().int().positive(),
  userId: z.uuid(),
});
const cabinetStateSchema = z.strictObject({
  id: z.uuid(),
  tenantId: z.uuid(),
  integrationId: z.uuid(),
  userId: z.uuid(),
  mappingId: z.uuid(),
  integrationRevision: z.number().int().positive(),
  mappingRevision: z.number().int().positive(),
  subject: z.string(),
  parentOrigin: z.string(),
  externalHash: z.string(),
  jtiHash: z.string(),
  codeHash: z.string(),
  tokenHash: z.string().nullable(),
  expiresAt: z.string(),
  assertionExpiresAt: z.string(),
  consumed: z.boolean(),
  revoked: z.boolean(),
  lineageId: z.uuid(),
  lineageGeneration: z.number().int().positive(),
  predecessorId: z.uuid().nullable(),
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
export class DrizzleCabinetSso extends CabinetSsoRepository {
  constructor(
    private readonly runtime: DatabaseRuntime,
    private readonly bootstrapReader: CabinetBootstrapReader,
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  async lookupReference(reference: string): Promise<CabinetState> {
    const row = await this.bootstrapReader.read(reference);
    const state = this.parseLookup(row);
    if (state.id !== reference.toLowerCase() || state.tenantId !== row['tenantId'])
      throw new CabinetLaunchUnavailable();
    return state;
  }
  async candidate(
    credential: string,
    subject: string,
  ): Promise<Readonly<{ candidate: CabinetCandidate; trust: IntegrationTrust }>> {
    const c = cabinetCredential(credential, 'mbi1');
    const rows = await boundedRead(this.runtime.pool, undefined, async (checkout) => {
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose','integrations.service.lookup',true),set_config('messagebox.lookup_tenant_id',$1,true),set_config('messagebox.lookup_credential_sha256',$2,true)",
        [c.tenantId, cabinetHash(c.secret)],
      );
      return (
        await checkout.client.query<Record<string, unknown>>(
          'SELECT c.tenant_id AS "tenantId", c.id AS "integrationId", c.revision, c.config, m.id AS "mappingId", m.revision AS "mappingRevision", m.user_id AS "userId" FROM integrations.configurations c JOIN integrations.mappings m ON m.tenant_id=c.tenant_id AND m.integration_id=c.id WHERE c.tenant_id=$1 AND c.id=$2 AND c.token_hash=$3 AND c.enabled AND NOT c.deleted AND m.subject=$4 AND m.enabled AND NOT m.deleted LIMIT 2',
          [c.tenantId, c.id, cabinetHash(c.secret), subject],
        )
      ).rows;
    });
    const parsed = z.array(candidateSchema).length(1).safeParse(rows);
    const trust = parsed.success ? parsed.data[0] : undefined;
    if (!trust) throw new CabinetDenied();
    return { candidate: { tenantId: c.tenantId, integrationId: c.id, secret: c.secret }, trust };
  }
  async lookup(credential: string, kind: 'code' | 'bearer'): Promise<CabinetState> {
    const c = cabinetCredential(credential, kind === 'code' ? 'mbc1' : 'mbs1');
    const rows = await boundedRead(this.runtime.pool, undefined, async (checkout) => {
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose',$1,true),set_config('messagebox.lookup_tenant_id',$2,true),set_config('messagebox.lookup_credential_sha256',$3,true)",
        ['integrations.' + kind + '.lookup', c.tenantId, c.hash],
      );
      return (
        await checkout.client.query<Record<string, unknown>>(
          'SELECT payload, consumed, revoked, token_hash AS "tokenHash", expires_at::text AS "expiresAt" FROM integrations.cabinet_launches WHERE tenant_id=$1 AND id=$2 AND ' +
            (kind === 'code' ? 'code_hash' : 'token_hash') +
            '=$3 LIMIT 2',
          [c.tenantId, c.id, c.hash],
        )
      ).rows;
    });
    const row = rows[0];
    if (rows.length !== 1 || !row || typeof row['payload'] !== 'object' || row['payload'] === null)
      throw new CabinetLaunchUnavailable();
    const current = this.parseLookup(row);
    if (current.tenantId !== c.tenantId || current.id !== c.id) throw new CabinetDenied();
    return current;
  }
  private parseLookup(row: Readonly<Record<string, unknown>>): CabinetState {
    // The typed owner projection is obtained through the same Drizzle table decoder.
    const parsed = z
      .object({
        payload: cabinetStateSchema,
        consumed: z.boolean(),
        revoked: z.boolean(),
        tokenHash: z.string().nullable(),
        expiresAt: z.string(),
      })
      .parse(row);
    return {
      ...parsed.payload,
      consumed: parsed.consumed,
      revoked: parsed.revoked,
      tokenHash: parsed.tokenHash,
      expiresAt: new Date(parsed.expiresAt).toISOString(),
    };
  }
  async find(scope: TransactionScope, id: string): Promise<CabinetState> {
    const [row] = await this.db(scope)
      .select()
      .from(launches)
      .where(and(eq(launches.tenantId, scope.tenantId), eq(launches.id, id)));
    if (!row) throw new CabinetLaunchUnavailable();
    return {
      ...row.payload,
      consumed: row.consumed,
      revoked: row.revoked,
      tokenHash: row.tokenHash,
      expiresAt: new Date(row.expiresAt).toISOString(),
    };
  }
  async create(scope: TransactionScope, state: CabinetState): Promise<void> {
    const db = this.db(scope, 'exclusive');
    const reserved = await reserveD03Assertion(db, scope.tenantId, {
      integrationId: state.integrationId,
      jtiHash: state.jtiHash,
      retainUntil: new Date(Date.parse(state.assertionExpiresAt) + 30_000).toISOString(),
    });
    if (reserved !== 'fresh') throw new CabinetLaunchUnavailable();
    const rows = await db
      .insert(launches)
      .values({
        id: state.id,
        tenantId: scope.tenantId,
        integrationId: state.integrationId,
        codeHash: state.codeHash,
        jtiHash: state.jtiHash,
        externalHash: state.externalHash,
        payload: state,
        expiresAt: state.expiresAt,
      })
      .onConflictDoNothing()
      .returning({ id: launches.id });
    if (rows.length !== 1) throw new CabinetLaunchUnavailable();
  }
  async consume(
    scope: TransactionScope,
    id: string,
    tokenHash: string,
    expiresAt: string,
  ): Promise<void> {
    const rows = await this.db(scope, 'exclusive')
      .update(launches)
      .set({ consumed: true, tokenHash, expiresAt, updatedAt: new Date() })
      .where(
        and(
          eq(launches.tenantId, scope.tenantId),
          eq(launches.id, id),
          eq(launches.consumed, false),
          eq(launches.revoked, false),
          sql`${launches.expiresAt} > clock_timestamp()`,
        ),
      )
      .returning({ id: launches.id });
    if (rows.length !== 1) throw new CabinetLaunchUnavailable();
  }
  async revoke(
    scope: TransactionScope,
    integrationId: string,
    externalHash: string,
    revision: number,
  ): Promise<void> {
    const db = this.db(scope, 'exclusive');
    await db
      .insert(revocations)
      .values({ id: randomUUID(), tenantId: scope.tenantId, integrationId, externalHash, revision })
      .onConflictDoNothing();
    await db
      .update(launches)
      .set({ revoked: true, updatedAt: new Date() })
      .where(
        and(
          eq(launches.tenantId, scope.tenantId),
          eq(launches.integrationId, integrationId),
          eq(launches.externalHash, externalHash),
        ),
      );
  }
  async invalidate(
    scope: TransactionScope,
    state: CabinetState,
    target: Readonly<{ kind: 'session' | 'lineage' | 'external'; key: string }>,
  ): Promise<void> {
    await stageCabinetRevocation(this.db(scope, 'exclusive'), state, target);
  }
  async revokeLineage(scope: TransactionScope, lineageId: string): Promise<void> {
    await this.db(scope, 'exclusive')
      .update(launches)
      .set({ revoked: true, updatedAt: new Date() })
      .where(
        and(
          eq(launches.tenantId, scope.tenantId),
          sql`${launches.payload}->>'lineageId' = ${lineageId}`,
        ),
      );
  }
  async retire(scope: TransactionScope, id: string): Promise<void> {
    await this.db(scope, 'exclusive')
      .update(launches)
      .set({ revoked: true, updatedAt: new Date() })
      .where(and(eq(launches.tenantId, scope.tenantId), eq(launches.id, id)));
  }
  async isRevoked(scope: TransactionScope, state: CabinetState): Promise<boolean> {
    const rows = await this.db(scope)
      .select({ id: revocations.id })
      .from(revocations)
      .where(
        and(
          eq(revocations.tenantId, scope.tenantId),
          eq(revocations.integrationId, state.integrationId),
          eq(revocations.externalHash, state.externalHash),
          eq(revocations.revision, state.integrationRevision),
        ),
      );
    return rows.length > 0;
  }
  private db(scope: TransactionScope, mode: 'shared' | 'exclusive' = 'shared') {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
    return this.database.resolve(scope, binding);
  }
}
