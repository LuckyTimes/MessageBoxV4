import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import {
  MessageBoxAccountGeneration,
  MessageBoxConfigVersion,
  MessageBoxProvider,
  MessageBoxUuid,
} from '@app/contracts';
import { z } from 'zod';
import {
  AuditAccountLogReadPort,
  type AuditAccountLogReadQuery,
  type AuditReadTuple,
} from '#modules/audit';
import { AppConfig } from '#platform/config/app-config';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ConnectorLogCursor, ConnectorLogJournal } from '../application/connector-operations.js';
import {
  ConnectorDiagnosticsUnavailableError,
  ConnectorLogCursorExpiredError,
  ConnectorRuntimeHealth,
  connectorLogCodes,
  connectorLogDirections,
  connectorLogLevels,
  connectorLogOperations,
  connectorLogOutcomes,
  connectorLogPageSize,
  type ConnectorLogEntry,
  type ConnectorRuntimeReadiness,
} from '../domain/connector-operations.js';
import type {
  BoundPlatformConnector,
  PlatformConnectorRuntime,
} from './platform-connector-runtime.js';
import type { NativeAccountBinding, ProviderAccount } from '../domain/provider-accounts.js';

const runtimeReadDeadlineMs = 2_000;
const runtimeBinding = z.strictObject({
  tenantId: MessageBoxUuid,
  accountId: MessageBoxUuid,
  provider: MessageBoxProvider,
  connectorId: z.string().min(1),
  companyId: z.string().min(1),
  nativeAccountId: z.string().min(1),
  profile: z.string().min(1),
  accountGeneration: MessageBoxAccountGeneration,
  configVersion: MessageBoxConfigVersion,
  resourceRevision: z.int().positive(),
  connectorSelectionVersion: z.int().nonnegative().optional(),
});
const runtimeReport = z.strictObject({
  binding: runtimeBinding,
  runtimeEpoch: z.string().min(1).max(256),
  readiness: z.enum(['ready', 'unavailable']),
});

export type ConnectorRuntimeHealthBinding = Readonly<z.infer<typeof runtimeBinding>>;

/** Composition supplies the admitted runtime's account-bound observation, authenticated at source. */
export abstract class ConnectorRuntimeHealthSource {
  abstract read(binding: ConnectorRuntimeHealthBinding, signal: AbortSignal): Promise<unknown>;
}

export class BoundConnectorRuntimeHealth extends ConnectorRuntimeHealth {
  constructor(
    private readonly source: ConnectorRuntimeHealthSource,
    private readonly runtime?: PlatformConnectorRuntime,
  ) {
    super();
  }

  async read(account: ProviderAccount, signal: AbortSignal): Promise<ConnectorRuntimeReadiness> {
    const native = account.nativeBinding;
    if (signal.aborted || !account.enabled || account.archived || !native) return 'unknown';
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(runtimeReadDeadlineMs)]);
    try {
      return await this.observe(account, native, deadline);
    } catch {
      return 'unknown';
    }
  }

  private async observe(
    account: ProviderAccount,
    native: NativeAccountBinding,
    deadline: AbortSignal,
  ): Promise<ConnectorRuntimeReadiness> {
    const connector = {
      provider: account.provider,
      connectorId: native.connectorId,
      companyId: native.companyId,
      profile: native.profile,
      privateCredentialRef: native.credentialRef,
    };
    const selection = await this.runtime?.resolve(connector, deadline);
    if (this.runtime && !selection) return 'unknown';
    const binding = runtimeBinding.safeParse({
      tenantId: account.tenantId,
      accountId: account.id,
      provider: account.provider,
      connectorId: native.connectorId,
      companyId: native.companyId,
      nativeAccountId: native.nativeAccountId,
      profile: native.profile,
      accountGeneration: account.accountGeneration,
      configVersion: account.configVersion,
      resourceRevision: account.resourceRevision,
      ...(selection ? { connectorSelectionVersion: selection.selectionVersion } : {}),
    });
    if (!binding.success) return 'unknown';
    const readiness = await this.readBound(binding.data, deadline);
    return this.confirmReadiness(connector, selection, readiness, deadline);
  }

  private async readBound(
    binding: z.infer<typeof runtimeBinding>,
    deadline: AbortSignal,
  ): Promise<ConnectorRuntimeReadiness> {
    deadline.throwIfAborted();
    const { promise, resolve } = Promise.withResolvers<undefined>();
    const abort = (): void => {
      resolve(undefined);
    };
    deadline.addEventListener('abort', abort, { once: true });
    try {
      const payload = await Promise.race([
        this.source.read(Object.freeze(binding), deadline),
        promise,
      ]);
      deadline.throwIfAborted();
      const report = runtimeReport.safeParse(payload);
      return report.success && JSON.stringify(report.data.binding) === JSON.stringify(binding)
        ? report.data.readiness
        : 'unknown';
    } finally {
      deadline.removeEventListener('abort', abort);
    }
  }

  private async confirmReadiness(
    connector: Parameters<PlatformConnectorRuntime['resolve']>[0],
    selection: BoundPlatformConnector | undefined,
    readiness: ConnectorRuntimeReadiness,
    deadline: AbortSignal,
  ): Promise<ConnectorRuntimeReadiness> {
    if (!selection || readiness === 'unknown') return readiness;
    const current = await this.runtime?.resolve(connector, deadline);
    deadline.throwIfAborted();
    return current?.selectionVersion === selection.selectionVersion ? readiness : 'unknown';
  }
}

const timestamp = z.iso.datetime({ precision: 6 });
const logId = MessageBoxUuid.refine((value) => value === value.toLowerCase());
const position = z.strictObject({ occurredAt: timestamp, id: logId });
const journalRow = z.object({
  tenantId: MessageBoxUuid,
  accountId: MessageBoxUuid,
  ...position.shape,
  level: z.enum(connectorLogLevels),
  operation: z.enum(connectorLogOperations),
  direction: z.enum(connectorLogDirections),
  outcome: z.enum(connectorLogOutcomes),
  code: z.enum(connectorLogCodes).nullable().catch('operation_rejected'),
  httpStatus: z.int().min(100).max(599).nullable().catch(null),
});
const pageRows = z.array(journalRow).max(connectorLogPageSize + 1);

type JournalRequest = AuditAccountLogReadQuery;

/**
 * Audit-owned account journal input under the caller's live authority and account fences.
 * Filter in storage by scope tenant, account and level, then take limit in
 * descending (UTC microsecond occurredAt, internal UUID) order, strictly below after.
 */
export abstract class AuditAccountLogSource {
  abstract read(scope: TransactionScope, request: JournalRequest): Promise<unknown>;
}

function precedes(row: AuditReadTuple, before: AuditReadTuple): boolean {
  return (
    row.occurredAt < before.occurredAt ||
    (row.occurredAt === before.occurredAt && row.id < before.id)
  );
}

function validateRows(
  rows: z.infer<typeof pageRows>,
  tenantId: string,
  selection: Omit<JournalRequest, 'limit'>,
): void {
  let last = selection.after;
  for (const row of rows) {
    if (
      row.tenantId !== tenantId ||
      row.accountId !== selection.accountId ||
      (selection.level !== 'all' && row.level !== selection.level) ||
      (last && !precedes(row, last))
    )
      throw new ConnectorDiagnosticsUnavailableError();
    last = row;
  }
}

export class SafeConnectorLogJournal extends ConnectorLogJournal {
  constructor(private readonly source: AuditAccountLogSource | undefined) {
    super();
  }

  async read(
    scope: TransactionScope,
    selection: Omit<JournalRequest, 'limit'>,
  ): Promise<Readonly<{ items: readonly ConnectorLogEntry[]; next: AuditReadTuple | null }>> {
    if (!this.source) throw new ConnectorDiagnosticsUnavailableError();
    try {
      const rows = pageRows.parse(
        await this.source.read(scope, {
          ...selection,
          limit: connectorLogPageSize + 1,
        }),
      );
      validateRows(rows, scope.tenantId, selection);
      const items = rows
        .slice(0, connectorLogPageSize)
        .map(({ id, occurredAt, level, operation, direction, outcome, code, httpStatus }) => ({
          id,
          occurredAt,
          level,
          operation,
          direction,
          outcome,
          code,
          httpStatus,
        }));
      const tail = rows.length > connectorLogPageSize ? items.at(-1) : undefined;
      return { items, next: tail ? { id: tail.id, occurredAt: tail.occurredAt } : null };
    } catch {
      throw new ConnectorDiagnosticsUnavailableError();
    }
  }
}

const cursorLifetimeMs = 60 * 60 * 1000;
const cursorPrefix = 'cl1.';
const cursorFormat = /^cl1\.[A-Za-z0-9_-]{1,1024}$/;
const cursorPayload = z.strictObject({
  after: position,
  expiresAt: z.int().nonnegative(),
});
type Continuation = z.infer<typeof cursorPayload>;

export class EncryptedConnectorLogCursor extends ConnectorLogCursor {
  private readonly key: Buffer | undefined;

  constructor(
    base64Key: string | undefined,
    private readonly now: () => number = Date.now,
  ) {
    super();
    if (base64Key === undefined) return;
    const bytes = Buffer.from(base64Key, 'base64url');
    if (bytes.length !== 32 || bytes.toString('base64url') !== base64Key)
      throw new ConnectorDiagnosticsUnavailableError();
    this.key = createHmac('sha256', bytes).update('messagebox-connector-log-v1').digest();
  }

  open(context: string, token: string): Continuation {
    const key = this.requireKey();
    try {
      if (!cursorFormat.test(token)) throw new ConnectorLogCursorExpiredError();
      const encoded = token.slice(cursorPrefix.length);
      const bytes = Buffer.from(encoded, 'base64url');
      if (bytes.length <= 28 || bytes.toString('base64url') !== encoded)
        throw new ConnectorLogCursorExpiredError();
      const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12), {
        authTagLength: 16,
      });
      decipher.setAAD(Buffer.from(context));
      decipher.setAuthTag(bytes.subarray(12, 28));
      const plain = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
      const payload: unknown = JSON.parse(plain.toString('utf8'));
      const result = cursorPayload.parse(payload);
      this.requireCurrent(result);
      return result;
    } catch {
      throw new ConnectorLogCursorExpiredError();
    }
  }

  requireCurrent(continuation: Continuation): void {
    if (continuation.expiresAt <= this.now()) throw new ConnectorLogCursorExpiredError();
  }

  seal(context: string, after: AuditReadTuple, previous?: Continuation): string {
    if (previous) this.requireCurrent(previous);
    const expiresAt = previous?.expiresAt ?? this.now() + cursorLifetimeMs;
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.requireKey(), iv, { authTagLength: 16 });
    cipher.setAAD(Buffer.from(context));
    const encrypted = cipher.update(JSON.stringify({ after, expiresAt }), 'utf8');
    const ciphertext = Buffer.concat([encrypted, cipher.final()]);
    return (
      cursorPrefix + Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url')
    );
  }

  private requireKey(): Buffer {
    if (!this.key) throw new ConnectorDiagnosticsUnavailableError();
    return this.key;
  }
}

export const connectorLogProviders = [
  {
    provide: ConnectorLogJournal,
    useFactory: (audit: AuditAccountLogReadPort, config: AppConfig): ConnectorLogJournal =>
      new SafeConnectorLogJournal(config.listCursorKey === undefined ? undefined : audit),
    inject: [AuditAccountLogReadPort, AppConfig],
  },
  {
    provide: ConnectorLogCursor,
    useFactory: (config: AppConfig): ConnectorLogCursor =>
      new EncryptedConnectorLogCursor(config.listCursorKey),
    inject: [AppConfig],
  },
];
