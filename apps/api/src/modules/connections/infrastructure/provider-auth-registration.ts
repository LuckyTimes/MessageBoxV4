import { Injectable, type Provider } from '@nestjs/common';
import { z } from 'zod';
import {
  ProviderAuthRegistration,
  ProviderAuthPrivateRuntime,
  type ProviderAuthBackend,
  type RequestTelegramCompanyPair,
} from '../application/provider-auth-private.js';
import {
  ProviderAuthUnavailableError,
  requireAuthSignal,
  type ProviderAuthObservation,
} from '../domain/provider-auth.js';

import type { TelegramApplicationPair } from '../application/telegram-company-settings.js';

const requiredTelegramFields = z.union([
  z.tuple([z.literal('api_id'), z.literal('api_hash')]),
  z.tuple([z.literal('api_hash'), z.literal('api_id')]),
]);

function telegramPairRequest(signal: AbortSignal, read: () => Promise<TelegramApplicationPair>) {
  let open = true;
  let requested = false;
  let supplied = false;
  const requireOpen = (): void => {
    requireAuthSignal(signal);
    if (!open) throw new ProviderAuthUnavailableError();
  };
  const request: RequestTelegramCompanyPair = async (requiredFields) => {
    requireOpen();
    if (requested || !requiredTelegramFields.safeParse(requiredFields).success)
      throw new ProviderAuthUnavailableError();
    requested = true;
    const pair = await read();
    requireOpen();
    supplied = true;
    return pair;
  };
  return {
    request,
    close: () => {
      open = false;
    },
    supplied: () => supplied,
  };
}

@Injectable()
export class CurrentProviderAuthRegistration extends ProviderAuthRegistration {
  private readonly backends = new Map<string, ProviderAuthBackend>();
  private sealed = false;
  register(backend: ProviderAuthBackend): void {
    if (this.sealed || this.backends.has(backend.provider))
      throw new ProviderAuthUnavailableError();
    this.backends.set(backend.provider, backend);
  }
  async execute(
    input: Parameters<ProviderAuthBackend['execute']>[0],
  ): Promise<ProviderAuthObservation> {
    this.sealed = true;
    const backend = this.backends.get(input.binding.provider);
    if (!backend || input.signal.aborted) throw new ProviderAuthUnavailableError();
    await backend.requireAction(input.binding, input.command.action);
    requireAuthSignal(input.signal);
    return input.command.action === 'recover' ? backend.inspect(input) : backend.execute(input);
  }

  override async startWithTelegramCompanyPair(
    input: Parameters<ProviderAuthBackend['execute']>[0],
    readPair: () => Promise<TelegramApplicationPair>,
  ): Promise<ProviderAuthObservation | null> {
    if (
      input.binding.provider !== 'telegram' ||
      input.command.action !== 'start' ||
      input.store.credentials
    )
      throw new ProviderAuthUnavailableError();
    this.sealed = true;
    const backend = this.backends.get('telegram');
    if (!backend?.startWithTelegramCompanyPair) return null;

    requireAuthSignal(input.signal);
    await backend.requireAction(input.binding, 'start');
    requireAuthSignal(input.signal);
    const pair = telegramPairRequest(input.signal, readPair);
    try {
      const observed = await backend.startWithTelegramCompanyPair(input, pair.request);
      return pair.supplied() ? observed : null;
    } finally {
      pair.close();
    }
  }
}

export const providerAuthRuntimeProviders: readonly Provider[] = [
  { provide: ProviderAuthRegistration, useClass: CurrentProviderAuthRegistration },
  { provide: ProviderAuthPrivateRuntime, useExisting: ProviderAuthRegistration },
];
