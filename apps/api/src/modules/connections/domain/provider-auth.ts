import { DomainError } from '#shared/domain/domain-error';
import type { NativeAccountBinding, ProviderAccount } from './provider-accounts.js';

export type AuthPhase =
  | 'idle'
  | 'credentials_required'
  | 'waiting_qr'
  | 'waiting_code'
  | 'waiting_password'
  | 'confirming'
  | 'expired'
  | 'connected'
  | 'error'
  | 'uncertain';
export type AuthAction = 'start' | 'refresh' | 'code' | 'password' | 'credentials' | 'recover';
export interface ProviderAuthState {
  readonly tenantId: string;
  readonly accountId: string;
  readonly attemptId: string;
  readonly attemptGeneration: number;
  readonly accountGeneration: number;
  readonly configVersion: number;
  readonly stateRevision: number;
  readonly phase: AuthPhase;
  readonly expiresAt: string | null;
  readonly firstConnectedAt: string | null;
  readonly storeReference: string | null;
  readonly storeRevision: number;
  readonly credentialsConfigured: boolean;
  readonly safeError: 'provider_unavailable' | 'store_unavailable' | 'outcome_unknown' | null;
}
export interface ProviderAuthCommand {
  readonly action: AuthAction;
  readonly expectedRevision: number;
  readonly attemptId?: string;
  readonly value?: string;
  readonly appId?: number;
}
export interface ProviderAuthGraphEntry {
  readonly name: string;
  readonly bytes: Uint8Array;
}
export interface ProviderAuthStore {
  readonly credentials?: Readonly<{ appId: number; appHash: string }>;
  readonly graph: readonly ProviderAuthGraphEntry[];
}
export interface ProviderAuthBinding {
  readonly tenantId: string;
  readonly accountId: string;
  readonly provider: ProviderAccount['provider'];
  readonly native: NativeAccountBinding;
}
export interface ProviderAuthObservation {
  readonly attemptId: string;
  readonly attemptGeneration: number;
  readonly phase: Exclude<AuthPhase, 'idle' | 'uncertain'>;
  readonly expiresAt: string | null;
  readonly qr?: string;
  readonly graph?: readonly ProviderAuthGraphEntry[];
  /** Provider must supply a quiescent complete graph, never an open SQLite file without WAL. */
  readonly completeGraph?: boolean;
  readonly firstConnectedAt?: string;
}
export class ProviderAuthConflictError extends DomainError {
  readonly code = 'AUTH_STATE_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Authorization state changed. Reload current state.');
  }
}
export class ProviderAuthUnavailableError extends DomainError {
  readonly code = 'AUTH_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Provider authorization is unavailable.');
  }
}
export function requireAuthAccount(
  account: ProviderAccount,
): asserts account is ProviderAccount & { readonly nativeBinding: NativeAccountBinding } {
  if (!account.enabled || account.archived || !account.nativeBinding)
    throw new ProviderAuthUnavailableError();
}
export function initialAuthState(account: ProviderAccount, attemptId: string): ProviderAuthState {
  return {
    tenantId: account.tenantId,
    accountId: account.id,
    attemptId,
    attemptGeneration: 0,
    accountGeneration: account.accountGeneration,
    configVersion: account.configVersion,
    stateRevision: 0,
    phase: 'idle',
    expiresAt: null,
    firstConnectedAt: null,
    storeReference: null,
    storeRevision: 0,
    credentialsConfigured: false,
    safeError: null,
  };
}
export function authCounter(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0 || value >= Number.MAX_SAFE_INTEGER)
    throw new ProviderAuthConflictError();
  return value + 1;
}
export function requireAuthCommand(
  state: ProviderAuthState,
  command: ProviderAuthCommand,
  provider: ProviderAccount['provider'],
): void {
  if (state.stateRevision !== command.expectedRevision) throw new ProviderAuthConflictError();
  if (command.action === 'recover') return;
  requireProviderAction(provider, command.action);
  requireAuthStart(state, command);
  if (state.phase === 'uncertain' || state.phase === 'confirming')
    throw new ProviderAuthConflictError();
  if (command.action === 'code' || command.action === 'password')
    requireAuthSecretPhase(state, command);
  if (command.action === 'refresh' && !['waiting_qr', 'expired'].includes(state.phase))
    throw new ProviderAuthConflictError();
}
function requireProviderAction(provider: ProviderAccount['provider'], action: AuthAction): void {
  if (action === 'credentials' && provider !== 'telegram') throw new ProviderAuthConflictError();
  if (provider === 'whatsapp' && (action === 'code' || action === 'password'))
    throw new ProviderAuthConflictError();
}
function requireAuthStart(state: ProviderAuthState, command: ProviderAuthCommand): void {
  if (
    command.action === 'start' &&
    !['idle', 'credentials_required', 'expired', 'error', 'connected'].includes(
      projectAuthPhase(state, Date.now()),
    )
  )
    throw new ProviderAuthConflictError();
}
function requireAuthSecretPhase(state: ProviderAuthState, command: ProviderAuthCommand): void {
  const phase = command.action === 'code' ? 'waiting_code' : 'waiting_password';
  if (
    state.phase !== phase ||
    state.attemptId !== command.attemptId ||
    (state.expiresAt !== null && Date.parse(state.expiresAt) <= Date.now())
  )
    throw new ProviderAuthConflictError();
}
export function requireAuthSignal(signal: AbortSignal): void {
  if (signal.aborted) throw new ProviderAuthUnavailableError();
}
export function projectAuthPhase(state: ProviderAuthState, now: number): AuthPhase {
  return state.expiresAt !== null &&
    Date.parse(state.expiresAt) <= now &&
    ['waiting_qr', 'waiting_code', 'waiting_password'].includes(state.phase)
    ? 'expired'
    : state.phase;
}
