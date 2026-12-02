import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type {
  PatchTelegramCompanySettingsRequest,
  TelegramCompanySettingsResponse,
} from '@app/contracts';
import { AuditFacade } from '#modules/audit';
import { AccessFacade } from '#modules/access';
import { WorkspaceFacade } from '#modules/workspaces';
import {
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
  LocalMutationSessionFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type {
  LockKey,
  TransactionScope,
  TrustedTenantBinding,
} from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';

export type TelegramApplicationPair = Readonly<{ appId: number; appHash: string }>;
export type TelegramCompanyMetadata = Readonly<{
  apiId: number;
  configVersion: string;
  storeReference: string;
}>;
export abstract class TelegramCompanyRepository {
  abstract find(scope: TransactionScope): Promise<TelegramCompanyMetadata | null>;
  abstract compareAndSwap(
    scope: TransactionScope,
    next: TelegramCompanyMetadata,
    expectedVersion: string | null,
  ): Promise<void>;
}
export abstract class TelegramCompanyStorage {
  abstract read(tenantId: string, reference: string): Promise<TelegramApplicationPair>;
  abstract write(tenantId: string, pair: TelegramApplicationPair): Promise<string>;
  abstract discard(tenantId: string, reference: string): Promise<void>;
}

export class TelegramCompanyVersionConflict extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Telegram application settings changed.');
  }
}
class TelegramCompanyHashRequired extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('A fresh Telegram application hash is required.');
  }
}
class TelegramCompanyAccessDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Telegram application settings are unavailable.');
  }
}

export function telegramCompanyLock(tenantId: string, mode: LockKey['mode']): LockKey {
  return {
    rank: 20,
    namespace: 'connections-telegram-company-settings',
    tenantId,
    resourceId: tenantId,
    mode,
  };
}

@Injectable()
export class TelegramCompanyPairs {
  constructor(
    private readonly repository: TelegramCompanyRepository,
    private readonly storage: TelegramCompanyStorage,
    private readonly transactions: TransactionRunner,
  ) {}

  find(scope: TransactionScope): Promise<TelegramCompanyMetadata | null> {
    return this.repository.find(scope);
  }

  async read(
    scope: TransactionScope,
    metadata: TelegramCompanyMetadata,
  ): Promise<TelegramApplicationPair> {
    const lock = telegramCompanyLock(scope.tenantId, 'shared');
    this.transactions.assertActive(scope, lock);
    const pair = await this.storage.read(scope.tenantId, metadata.storeReference);
    this.transactions.assertActive(scope, lock);
    if (pair.appId !== metadata.apiId) throw new DatabaseUnavailableError();
    return pair;
  }

  async save(
    scope: TransactionScope,
    change: PatchTelegramCompanySettingsRequest,
  ): Promise<SettingsChange> {
    const current = await this.find(scope);
    const expected = change.expected_config_version?.toLowerCase() ?? null;
    if ((current?.configVersion ?? null) !== expected) throw new TelegramCompanyVersionConflict();
    const previous = current ? await this.read(scope, current) : null;
    const pair = { appId: change.api_id, appHash: nextHash(change, previous) };
    const next = {
      apiId: pair.appId,
      configVersion: randomUUID(),
      storeReference: await this.storage.write(scope.tenantId, pair),
    };
    try {
      await this.repository.compareAndSwap(scope, next, expected);
      return { next, previousReference: current?.storeReference ?? null, tenantId: scope.tenantId };
    } catch (error) {
      await this.discard(scope.tenantId, next.storeReference);
      throw error;
    }
  }

  discard(tenantId: string, reference: string): Promise<void> {
    return this.storage.discard(tenantId, reference);
  }
}

type SettingsChange = Readonly<{
  next: TelegramCompanyMetadata;
  previousReference: string | null;
  tenantId: string;
}>;

function nextHash(
  change: PatchTelegramCompanySettingsRequest,
  previous: TelegramApplicationPair | null,
): string {
  const hash = change.api_hash;
  if (previous?.appId === change.api_id) return hash ?? previous.appHash;
  if (!hash) throw new TelegramCompanyHashRequired();
  return hash;
}

type SettingsRequest = Readonly<{
  headers: LocalMutationHeaders;
  correlationId: string;
  signal: AbortSignal;
}> &
  (
    | Readonly<{ mode: 'read' }>
    | Readonly<{ mode: 'save'; change: PatchTelegramCompanySettingsRequest }>
  );

@Injectable()
export class TelegramCompanyScope {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly mutation: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
  ) {}

  async run<T>(
    request: SettingsRequest,
    work: (scope: TransactionScope, authority: SettingsAuthority) => Promise<T>,
  ): Promise<T> {
    const { headers, signal } = request;
    const intent =
      request.mode === 'save' ? await this.mutation.prepare(headers, signal) : undefined;
    try {
      const proof = intent
        ? this.mutation.proof(intent)
        : await this.cookies.verify(headers, signal);
      const binding = this.authentication.resolve(proof);
      const { tenantId } = binding;
      return await this.transactions.run(
        {
          admission: proof,
          operationId: randomUUID(),
          signal,
          locks: [
            {
              rank: 10,
              namespace: 'tenant-authority',
              tenantId,
              resourceId: tenantId,
              mode: 'shared',
            },
            telegramCompanyLock(tenantId, intent ? 'exclusive' : 'shared'),
          ],
        },
        (scope) => work(scope, { binding, proof }),
      );
    } finally {
      if (intent) this.mutation.finish(intent);
    }
  }
}

type SettingsAuthority = Readonly<{ binding: TrustedTenantBinding; proof: object }>;

@Injectable()
export class TelegramCompanyAuthority {
  constructor(
    private readonly access: AccessFacade,
    private readonly workspaces: WorkspaceFacade,
  ) {}

  async requireAdministration(scope: TransactionScope, proof: object): Promise<void> {
    await this.workspaces.requireActive(scope);
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const current = await this.access.currentProjection(scope, context);
    if (current.role !== 'tenant_admin') throw new TelegramCompanyAccessDenied();
  }
}

@Injectable()
export class TelegramCompanySettings {
  constructor(
    private readonly scopes: TelegramCompanyScope,
    private readonly authority: TelegramCompanyAuthority,
    private readonly pairs: TelegramCompanyPairs,
    private readonly audit: AuditFacade,
  ) {}

  async execute(request: SettingsRequest): Promise<TelegramCompanySettingsResponse> {
    if (request.mode === 'read') {
      const metadata = await this.scopes.run(request, async (scope, { proof }) => {
        await this.authority.requireAdministration(scope, proof);
        const row = await this.pairs.find(scope);
        if (row) await this.pairs.read(scope, row);
        return row;
      });
      return metadata
        ? this.project(metadata)
        : { api_id: null, hash_configured: false, config_version: null };
    }
    const change = await this.scopes.run(request, async (scope, { binding, proof }) => {
      await this.authority.requireAdministration(scope, proof);
      return this.save(scope, binding, request);
    });
    // Only a known commit can retire its predecessor. Lost acknowledgements leave both files.
    if (change.previousReference)
      await this.pairs.discard(change.tenantId, change.previousReference);
    return this.project(change.next);
  }

  private project(metadata: TelegramCompanyMetadata): TelegramCompanySettingsResponse {
    return {
      api_id: metadata.apiId,
      hash_configured: true,
      config_version: metadata.configVersion,
    };
  }

  private async save(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    request: Extract<SettingsRequest, { mode: 'save' }>,
  ): Promise<SettingsChange> {
    const changed = await this.pairs.save(scope, request.change);
    try {
      const staged = await this.audit.execute(scope, binding, {
        schemaVersion: 1,
        id: randomUUID(),
        tenantId: binding.tenantId,
        actorId: binding.actorId,
        entityId: changed.next.configVersion,
        correlationId: request.correlationId,
        occurredAt: new Date().toISOString(),
        action: 'telegram_app.update',
        level: 'info',
        outcome: 'staged',
        reason: 'none',
      });
      if (staged !== 'staged') throw new DatabaseUnavailableError();
      return changed;
    } catch (error) {
      await this.pairs.discard(scope.tenantId, changed.next.storeReference);
      throw error;
    }
  }
}
