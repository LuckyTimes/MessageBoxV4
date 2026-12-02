import type {
  ProviderAuthBinding,
  ProviderAuthCommand,
  ProviderAuthObservation,
  ProviderAuthState,
  ProviderAuthStore,
} from '../domain/provider-auth.js';

import type { TelegramApplicationPair } from './telegram-company-settings.js';

type ProviderAuthRuntimeInput = Readonly<{
  binding: ProviderAuthBinding;
  state: ProviderAuthState;
  command: ProviderAuthCommand;
  store: ProviderAuthStore;
  signal: AbortSignal;
}>;

export type RequestTelegramCompanyPair = (
  requiredFields: unknown,
) => Promise<TelegramApplicationPair>;

/** Fixed native adapter owns action-specific service scope. Not a capability/STOP grant. */
export interface ProviderAuthBackend {
  readonly provider: ProviderAuthBinding['provider'];
  requireAction(binding: ProviderAuthBinding, action: ProviderAuthCommand['action']): Promise<void>;
  /** Only start may register a missing native account, under its server canRegisterAccounts scope. */
  execute(input: ProviderAuthRuntimeInput): Promise<ProviderAuthObservation>;
  /** Read-only exact operation reconciliation; no login/QR/identity initiation. */
  inspect(input: ProviderAuthRuntimeInput): Promise<ProviderAuthObservation>;
  /** Optional start only. Request the pair after the bound native flow asks for both fields. */
  startWithTelegramCompanyPair?(
    input: ProviderAuthRuntimeInput,
    requestPair: RequestTelegramCompanyPair,
  ): Promise<ProviderAuthObservation>;
}
export abstract class ProviderAuthPrivateRuntime {
  abstract execute(input: ProviderAuthRuntimeInput): Promise<ProviderAuthObservation>;

  startWithTelegramCompanyPair(
    _input: ProviderAuthRuntimeInput,
    _readPair: () => Promise<TelegramApplicationPair>,
  ): Promise<ProviderAuthObservation | null> {
    return Promise.resolve(null);
  }
}
export abstract class ProviderAuthPrivateStorage {
  abstract read(binding: ProviderAuthBinding, reference: string): Promise<ProviderAuthStore>;
  abstract write(binding: ProviderAuthBinding, store: ProviderAuthStore): Promise<string>;
}

export abstract class ProviderAuthRegistration extends ProviderAuthPrivateRuntime {
  abstract register(backend: ProviderAuthBackend): void;
}
