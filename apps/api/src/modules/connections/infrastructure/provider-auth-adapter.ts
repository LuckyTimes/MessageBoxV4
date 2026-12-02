import type { ProviderAuthActionResponse } from '@app/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import {
  ProviderAuthEffects,
  type AuthEffectInput,
  type AuthEffectResult,
} from '../application/provider-auth.js';
import {
  ProviderAuthPrivateRuntime,
  ProviderAuthPrivateStorage,
} from '../application/provider-auth-private.js';
import {
  authCounter,
  requireAuthSignal,
  ProviderAuthUnavailableError,
  type ProviderAuthBinding,
  type ProviderAuthState,
  type ProviderAuthStore,
} from '../domain/provider-auth.js';
import { projectProviderAuth } from './provider-auth-projection.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { TelegramCompanyPairs } from '../application/telegram-company-settings.js';

const observationSchema = z.strictObject({
  attemptId: z.uuid(),
  attemptGeneration: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  phase: z.enum([
    'credentials_required',
    'waiting_qr',
    'waiting_code',
    'waiting_password',
    'confirming',
    'expired',
    'connected',
    'error',
  ]),
  expiresAt: z.iso.datetime().nullable(),
  qr: z.string().min(1).optional(),
  graph: z
    .array(z.strictObject({ name: z.string().min(1), bytes: z.instanceof(Uint8Array) }))
    .optional(),
  completeGraph: z.boolean().optional(),
  firstConnectedAt: z.iso.datetime().optional(),
});
@Injectable()
export class ProviderAuthAdapter extends ProviderAuthEffects {
  constructor(
    private readonly runtime: ProviderAuthPrivateRuntime,
    private readonly storage: ProviderAuthPrivateStorage,
    private readonly company: TelegramCompanyPairs,
  ) {
    super();
  }
  async read(binding: ProviderAuthBinding, state: ProviderAuthState): Promise<void> {
    if (state.storeReference) await this.storage.read(binding, state.storeReference);
    else if (state.phase === 'connected') throw new ProviderAuthUnavailableError();
  }
  project(state: ProviderAuthState, qr?: string): ProviderAuthActionResponse {
    const projected = projectProviderAuth(state);
    return {
      state: projected,
      ...(qr &&
      projected.phase === 'waiting_qr' &&
      projected.expiresAt !== null &&
      Date.parse(projected.expiresAt) > Date.now()
        ? { qr }
        : {}),
    };
  }
  async execute(scope: TransactionScope, input: AuthEffectInput): Promise<AuthEffectResult> {
    try {
      return await this.perform(scope, input);
    } catch {
      return {
        state: {
          ...input.state,
          stateRevision: authCounter(input.state.stateRevision),
          phase: 'uncertain',
          safeError: 'outcome_unknown',
        },
      };
    }
  }
  private async perform(
    scope: TransactionScope,
    input: AuthEffectInput,
  ): Promise<AuthEffectResult> {
    const store: ProviderAuthStore = input.state.storeReference
      ? await this.storage.read(input.binding, input.state.storeReference)
      : { graph: [] };
    requireAuthSignal(input.signal);
    if (input.command.action === 'credentials') return this.credentials(input, store);
    if (
      input.binding.provider === 'telegram' &&
      !store.credentials &&
      input.command.action === 'start'
    )
      return this.startWithCompanyPair(scope, input, store);
    return this.applyObservation(input, store, await this.runtime.execute({ ...input, store }));
  }

  private async startWithCompanyPair(
    scope: TransactionScope,
    input: AuthEffectInput,
    store: ProviderAuthStore,
  ): Promise<AuthEffectResult> {
    if (input.binding.tenantId !== scope.tenantId) throw new ProviderAuthUnavailableError();
    const metadata = await this.company.find(scope);
    const observation = metadata
      ? await this.runtime.startWithTelegramCompanyPair({ ...input, store }, () =>
          this.company.read(scope, metadata),
        )
      : null;
    if (observation) return this.applyObservation(input, store, observation);
    return {
      state: {
        ...input.state,
        stateRevision: authCounter(input.state.stateRevision),
        phase: 'credentials_required',
        safeError: null,
      },
    };
  }

  private applyObservation(
    input: AuthEffectInput,
    store: ProviderAuthStore,
    received: unknown,
  ): Promise<AuthEffectResult> {
    const observation = observationSchema.parse(received);
    this.validateObservation(input, observation);
    return this.saveObservation(input, store, observation);
  }
  private validateObservation(
    input: AuthEffectInput,
    observation: z.infer<typeof observationSchema>,
  ): void {
    requireAuthSignal(input.signal);
    if (
      observation.attemptId !== input.state.attemptId ||
      observation.attemptGeneration !== input.state.attemptGeneration
    )
      throw new ProviderAuthUnavailableError();
    this.validateGraph(observation);
  }
  private validateGraph(observation: z.infer<typeof observationSchema>): void {
    if (
      observation.phase === 'connected' &&
      (!observation.completeGraph || !observation.graph?.length || !observation.firstConnectedAt)
    )
      throw new ProviderAuthUnavailableError();
    this.validateQr(observation);
  }
  private validateQr(observation: z.infer<typeof observationSchema>): void {
    if (
      observation.qr &&
      (observation.phase !== 'waiting_qr' ||
        !observation.expiresAt ||
        Date.parse(observation.expiresAt) <= Date.now())
    )
      throw new ProviderAuthUnavailableError();
  }
  private async saveObservation(
    input: AuthEffectInput,
    store: ProviderAuthStore,
    observation: z.infer<typeof observationSchema>,
  ): Promise<AuthEffectResult> {
    const reference = observation.graph
      ? await this.storage.write(input.binding, { ...store, graph: observation.graph })
      : input.state.storeReference;
    const state: ProviderAuthState = {
      ...input.state,
      stateRevision: authCounter(input.state.stateRevision),
      phase: observation.phase,
      expiresAt: observation.expiresAt,
      firstConnectedAt:
        input.state.firstConnectedAt ??
        (observation.phase === 'connected' ? (observation.firstConnectedAt ?? null) : null),
      storeReference: reference,
      storeRevision: observation.graph
        ? authCounter(input.state.storeRevision)
        : input.state.storeRevision,
      safeError: observation.phase === 'error' ? 'provider_unavailable' : null,
    };
    return { state, ...(observation.qr ? { qr: observation.qr } : {}) };
  }
  private async credentials(
    input: AuthEffectInput,
    store: ProviderAuthStore,
  ): Promise<AuthEffectResult> {
    const appId = input.command.appId;
    const appHash = input.command.value;
    if (input.binding.provider !== 'telegram' || !appId || !appHash)
      throw new ProviderAuthUnavailableError();
    const reference = await this.storage.write(input.binding, {
      ...store,
      credentials: { appId, appHash },
    });
    return {
      state: {
        ...input.state,
        stateRevision: authCounter(input.state.stateRevision),
        storeReference: reference,
        storeRevision: authCounter(input.state.storeRevision),
        credentialsConfigured: true,
        safeError: null,
        phase: input.previousPhase === 'connected' && store.graph.length ? 'connected' : 'idle',
      },
    };
  }
}
