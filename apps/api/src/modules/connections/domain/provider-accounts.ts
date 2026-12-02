import { DomainError } from '#shared/domain/domain-error';

export type AccountProvider = 'telegram' | 'whatsapp' | 'max';
export type NativeAccountBinding = Readonly<{
  connectorId: string;
  companyId: string;
  nativeAccountId: string;
  credentialRef: string;
  profile: string;
}>;
export type ProviderAccount = Readonly<{
  id: string;
  tenantId: string;
  provider: AccountProvider;
  name: string;
  enabled: boolean;
  archived: boolean;
  resourceRevision: number;
  configVersion: number;
  accountGeneration: number;
  nativeBinding: NativeAccountBinding | null;
  nativeConnected: boolean | null;
}>;
export type AccountMutation =
  | Readonly<{ kind: 'rename'; expectedVersion: number; name: string }>
  | Readonly<{ kind: 'set_enabled'; expectedVersion: number; enabled: boolean }>
  | Readonly<{ kind: 'archive'; expectedVersion: number }>;
export type AccountChange = Readonly<{
  account: ProviderAccount;
  changed: boolean;
  stopReason: 'disable' | 'archive' | null;
}>;
export type AccountStopIntent = Readonly<{
  id: string;
  accountId: string;
  accountGeneration: number;
  reason: 'disable' | 'archive';
  state: 'pending' | 'unsupported' | 'unknown' | 'completed';
  nativeBinding: NativeAccountBinding | null;
}>;
export class ProviderAccountUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Account is unavailable.');
  }
}
export class ProviderAccountConflictError extends DomainError {
  readonly code = 'CONFIG_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Account configuration changed.');
  }
}
export class ProviderAccountAdministrationDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Account administration is not permitted.');
  }
}
export class InvalidProviderAccountError extends DomainError {
  readonly code = 'INVALID_ACCOUNT';
  readonly kind = 'validation';
  constructor() {
    super('Account input is invalid.');
  }
}
export function requireAccountCounter(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new InvalidProviderAccountError();
}
export function requireAccountName(value: string): void {
  if (!value.length || !value.isWellFormed() || value.includes('\0'))
    throw new InvalidProviderAccountError();
}
function nextCounter(value: number): number {
  requireAccountCounter(value);
  if (value === Number.MAX_SAFE_INTEGER) throw new ProviderAccountConflictError();
  return value + 1;
}
export class ProviderAccountEntity {
  private constructor(private readonly value: ProviderAccount) {}
  static create(
    input: Readonly<{
      id: string;
      tenantId: string;
      provider: AccountProvider;
      name: string;
    }>,
  ): ProviderAccountEntity {
    requireAccountName(input.name);
    if (!['telegram', 'whatsapp', 'max'].includes(input.provider))
      throw new InvalidProviderAccountError();
    return new ProviderAccountEntity(
      Object.freeze({
        id: input.id,
        tenantId: input.tenantId,
        provider: input.provider,
        name: input.name,
        enabled: true,
        archived: false,
        resourceRevision: 1,
        configVersion: 0,
        accountGeneration: 0,
        nativeBinding: null,
        nativeConnected: null,
      }),
    );
  }
  static restore(value: ProviderAccount): ProviderAccountEntity {
    return new ProviderAccountEntity(Object.freeze({ ...value }));
  }
  snapshot(): ProviderAccount {
    return this.value;
  }
  change(input: AccountMutation): AccountChange {
    requireAccountCounter(input.expectedVersion);
    if (!['rename', 'set_enabled', 'archive'].includes(input.kind))
      throw new InvalidProviderAccountError();
    if (input.kind === 'archive' && this.value.archived)
      return Object.freeze({ account: this.value, changed: false, stopReason: null });
    if (this.value.archived) throw new ProviderAccountUnavailableError();
    if (input.expectedVersion !== this.value.configVersion)
      throw new ProviderAccountConflictError();
    if (input.kind === 'rename') {
      requireAccountName(input.name);
      return this.replace({ name: input.name }, null);
    }
    if (input.kind === 'set_enabled') {
      if (typeof input.enabled !== 'boolean') throw new InvalidProviderAccountError();
      return this.replace({ enabled: input.enabled }, input.enabled ? null : 'disable');
    }
    return this.replace({ archived: true, enabled: false }, 'archive');
  }
  private replace(
    update: Readonly<{ name?: string; enabled?: boolean; archived?: boolean }>,
    stopReason: AccountChange['stopReason'],
  ): AccountChange {
    const candidate = { ...this.value, ...update };
    if (
      candidate.name === this.value.name &&
      candidate.enabled === this.value.enabled &&
      candidate.archived === this.value.archived
    )
      return Object.freeze({ account: this.value, changed: false, stopReason: null });
    const changesAuthority = update.enabled !== undefined || update.archived !== undefined;
    const account = Object.freeze({
      ...this.value,
      ...update,
      nativeConnected: changesAuthority ? null : this.value.nativeConnected,
      resourceRevision: changesAuthority
        ? nextCounter(this.value.resourceRevision)
        : this.value.resourceRevision,
      configVersion: nextCounter(this.value.configVersion),
      accountGeneration: changesAuthority
        ? nextCounter(this.value.accountGeneration)
        : this.value.accountGeneration,
    });
    return Object.freeze({ account, changed: true, stopReason });
  }
}
