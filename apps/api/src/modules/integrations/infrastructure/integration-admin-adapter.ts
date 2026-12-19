import type {
  IntegrationChangesFacade,
  IntegrationChangeIntent,
} from '../application/integration-admin.port.js';
import { randomUUID, createHash, createPublicKey, randomBytes, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt, notExists } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  IntegrationAdminRepository,
  type IntegrationPage,
} from '../application/integration-admin.port.js';
import {
  IntegrationConflictError,
  IntegrationInvalidError,
  type IntegrationConfig,
  type IntegrationMapping,
  type IntegrationState,
} from '../domain/integration-admin.js';
import {
  integrationConfigurations as configurations,
  integrationMappings as mappings,
  integrationChangeIntents as intents,
  integrationIntentReceipts as receipts,
} from './persistence/integration-admin.table.js';

@Injectable()
export class DrizzleIntegrationAdmin
  extends IntegrationAdminRepository
  implements IntegrationChangesFacade
{
  constructor(
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  validate(config: IntegrationConfig): void {
    for (const origin of config.origins) {
      if (new URL(origin).origin !== origin) throw new IntegrationInvalidError();
    }
    for (const key of config.keys) validateKey(key.publicKey);
  }
  secret(): Readonly<{ raw: string; hash: string }> {
    const raw = randomBytes(32).toString('base64url');
    return { raw, hash: hash(raw) };
  }
  matches(raw: string, expected: string): boolean {
    return (
      /^[A-Za-z0-9_-]{43}$/.test(raw) &&
      /^[a-f0-9]{64}$/.test(expected) &&
      timingSafeEqual(Buffer.from(hash(raw), 'hex'), Buffer.from(expected, 'hex'))
    );
  }
  async find(scope: TransactionScope, id: string): Promise<IntegrationState | null> {
    const [row] = await this.connection(scope, 'shared')
      .select()
      .from(configurations)
      .where(and(eq(configurations.tenantId, scope.tenantId), eq(configurations.id, id)));
    return row ?? null;
  }
  async list(scope: TransactionScope, page: IntegrationPage): Promise<readonly IntegrationState[]> {
    return this.connection(scope, 'shared')
      .select()
      .from(configurations)
      .where(
        and(
          eq(configurations.tenantId, scope.tenantId),
          eq(configurations.deleted, false),
          page.after ? gt(configurations.id, page.after) : undefined,
        ),
      )
      .orderBy(asc(configurations.id))
      .limit(page.limit + 1);
  }
  async mappings(
    scope: TransactionScope,
    id: string,
    page: IntegrationPage,
  ): Promise<readonly IntegrationMapping[]> {
    return this.connection(scope, 'shared')
      .select()
      .from(mappings)
      .where(
        and(
          eq(mappings.tenantId, scope.tenantId),
          eq(mappings.integrationId, id),
          eq(mappings.deleted, false),
          page.after ? gt(mappings.id, page.after) : undefined,
        ),
      )
      .orderBy(asc(mappings.id))
      .limit(page.limit + 1);
  }
  async mapping(
    scope: TransactionScope,
    id: string,
    mappingId: string,
  ): Promise<IntegrationMapping | null> {
    const [row] = await this.connection(scope, 'shared')
      .select()
      .from(mappings)
      .where(
        and(
          eq(mappings.tenantId, scope.tenantId),
          eq(mappings.integrationId, id),
          eq(mappings.id, mappingId),
        ),
      );
    return row ?? null;
  }
  async subject(
    scope: TransactionScope,
    id: string,
    subject: string,
  ): Promise<IntegrationMapping | null> {
    const [row] = await this.connection(scope, 'shared')
      .select()
      .from(mappings)
      .where(
        and(
          eq(mappings.tenantId, scope.tenantId),
          eq(mappings.integrationId, id),
          eq(mappings.subject, subject),
        ),
      );
    return row ?? null;
  }
  async save(
    scope: TransactionScope,
    state: IntegrationState,
    expected: number | null,
  ): Promise<void> {
    const db = this.connection(scope, 'exclusive');
    const values = { ...state, tenantId: scope.tenantId, updatedAt: new Date() };
    const rows =
      expected === null
        ? await db
            .insert(configurations)
            .values(values)
            .onConflictDoNothing()
            .returning({ id: configurations.id })
        : await db
            .update(configurations)
            .set(values)
            .where(
              and(
                eq(configurations.tenantId, scope.tenantId),
                eq(configurations.id, state.id),
                eq(configurations.revision, expected),
              ),
            )
            .returning({ id: configurations.id });
    if (rows.length !== 1) throw new IntegrationConflictError();
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    await db.insert(intents).values({
      id: randomUUID(),
      tenantId: binding.tenantId,
      actorId: binding.actorId,
      integrationId: state.id,
      revision: state.revision,
    });
  }
  async saveMapping(
    scope: TransactionScope,
    state: IntegrationMapping,
    expected: number | null,
  ): Promise<void> {
    const db = this.connection(scope, 'exclusive');
    const values = { ...state, tenantId: scope.tenantId, updatedAt: new Date() };
    const rows =
      expected === null
        ? await db
            .insert(mappings)
            .values(values)
            .onConflictDoNothing()
            .returning({ id: mappings.id })
        : await db
            .update(mappings)
            .set(values)
            .where(
              and(
                eq(mappings.tenantId, scope.tenantId),
                eq(mappings.integrationId, state.integrationId),
                eq(mappings.id, state.id),
                eq(mappings.revision, expected),
              ),
            )
            .returning({ id: mappings.id });
    if (rows.length !== 1) throw new IntegrationConflictError();
  }

  async pending(
    scope: TransactionScope,
    limit: number,
  ): Promise<readonly IntegrationChangeIntent[]> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new IntegrationInvalidError();
    const db = this.connection(scope, 'shared');
    return db
      .select({
        id: intents.id,
        tenantId: intents.tenantId,
        integrationId: intents.integrationId,
        actorId: intents.actorId,
        targetKind: intents.targetKind,
        targetKey: intents.targetKey,
        revision: intents.revision,
      })
      .from(intents)
      .where(
        and(
          eq(intents.tenantId, scope.tenantId),
          notExists(
            db
              .select({ id: receipts.id })
              .from(receipts)
              .where(
                and(
                  eq(receipts.tenantId, scope.tenantId),
                  eq(receipts.eventId, intents.id),
                  eq(receipts.consumer, 'realtime'),
                ),
              ),
          ),
        ),
      )
      .orderBy(intents.createdAt, intents.id)
      .limit(limit);
  }
  async acknowledge(scope: TransactionScope, eventId: string): Promise<void> {
    const db = this.connection(scope, 'exclusive');
    const [event] = await db
      .select({ id: intents.id })
      .from(intents)
      .where(and(eq(intents.tenantId, scope.tenantId), eq(intents.id, eventId)));
    if (!event) throw new IntegrationInvalidError();
    await db
      .insert(receipts)
      .values({ id: randomUUID(), tenantId: scope.tenantId, eventId, consumer: 'realtime' })
      .onConflictDoNothing();
  }
  private connection(scope: TransactionScope, mode: 'shared' | 'exclusive') {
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
function hash(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}
function validateKey(pem: string): void {
  try {
    if (!/^-----BEGIN (RSA )?PUBLIC KEY-----\r?\n/.test(pem) || pem.includes('PRIVATE'))
      throw new IntegrationInvalidError();
    const key = createPublicKey(pem);
    if (key.asymmetricKeyType !== 'rsa' || (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048)
      throw new IntegrationInvalidError();
  } catch {
    throw new IntegrationInvalidError();
  }
}
