import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { ProviderAuthActionResponse } from '@app/contracts';
import { CommitUnknownError } from '#platform/database/transaction-runner';
import type { LocalMutationHeaders } from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ProviderAuthScope, type ProviderAuthLogCode } from './provider-auth-scope.js';
import { ProviderAuthAccess, type AuthAuthority } from './provider-auth-access.js';
import {
  authCounter,
  initialAuthState,
  requireAuthCommand,
  ProviderAuthConflictError,
  ProviderAuthUnavailableError,
  type ProviderAuthState,
  type ProviderAuthCommand,
  type ProviderAuthBinding,
} from '../domain/provider-auth.js';

export abstract class ProviderAuthRepository {
  abstract find(scope: TransactionScope, accountId: string): Promise<ProviderAuthState | null>;
  abstract save(
    scope: TransactionScope,
    state: ProviderAuthState,
    previousRevision: number,
  ): Promise<void>;
}
export interface AuthEffectInput {
  readonly binding: ProviderAuthBinding;
  readonly previousPhase: ProviderAuthState['phase'];
  readonly state: ProviderAuthState;
  readonly command: ProviderAuthCommand;
  readonly signal: AbortSignal;
}
export interface AuthEffectResult {
  readonly state: ProviderAuthState;
  readonly qr?: string;
}
export abstract class ProviderAuthEffects {
  abstract execute(scope: TransactionScope, input: AuthEffectInput): Promise<AuthEffectResult>;
  abstract read(binding: ProviderAuthBinding, state: ProviderAuthState): Promise<void>;
  abstract project(state: ProviderAuthState, qr?: string): ProviderAuthActionResponse;
}
interface PreparedAuth {
  readonly authority: AuthAuthority;
  readonly state: ProviderAuthState;
  readonly noEffect: boolean;
  readonly previousPhase: ProviderAuthState['phase'];
}
interface AuthRequest {
  readonly headers: LocalMutationHeaders;
  readonly accountId: string;
  readonly command?: ProviderAuthCommand;
  readonly signal: AbortSignal;
}
function privateBinding(authority: AuthAuthority): ProviderAuthBinding {
  const account = authority.account;
  return {
    tenantId: account.tenantId,
    accountId: account.id,
    provider: account.provider,
    native: account.nativeBinding,
  };
}
function effectInput(
  prepared: PreparedAuth,
  command: ProviderAuthCommand,
  signal: AbortSignal,
): AuthEffectInput {
  return {
    previousPhase: prepared.previousPhase,
    binding: privateBinding(prepared.authority),
    state: prepared.state,
    command,
    signal,
  };
}

@Injectable()
export class ProviderAuthUseCase {
  constructor(
    private readonly scopes: ProviderAuthScope,
    private readonly access: ProviderAuthAccess,
    private readonly repository: ProviderAuthRepository,
    private readonly effects: ProviderAuthEffects,
  ) {}
  async execute(request: AuthRequest): Promise<ProviderAuthActionResponse> {
    const { accountId, command, headers, signal } = request;
    const proof = await this.scopes.prepare(headers, command !== undefined, signal);
    const scopeInput = { proof, accountId, signal };
    const prepared = await this.scopes.run(scopeInput, (scope) =>
      this.prepare(scope, proof, request),
    );
    const effect = { started: false };
    try {
      const binding = privateBinding(prepared.authority);
      if (prepared.noEffect || !command) {
        await this.effects.read(binding, prepared.state);
        return await this.scopes.run(scopeInput, async (scope) => {
          await this.access.checkpoint(scope, proof, prepared.authority);
          if (prepared.state.stateRevision > 0) await this.requireCurrent(scope, prepared.state);
          return this.effects.project(prepared.state);
        });
      }
      const effectScope = {
        ...scopeInput,
        companyStart: binding.provider === 'telegram' && command.action === 'start',
      };
      const result = await this.scopes.run(effectScope, async (scope) => {
        await this.access.checkpoint(scope, proof, prepared.authority);
        await this.requireCurrent(scope, prepared.state);
        effect.started = true;
        return this.effects.execute(scope, effectInput(prepared, command, signal));
      });
      const response = await this.scopes.run(scopeInput, async (scope) => {
        await this.access.checkpoint(scope, proof, prepared.authority);
        await this.requireCurrent(scope, prepared.state);
        await this.repository.save(scope, result.state, prepared.state.stateRevision);
        await this.access.checkpoint(scope, proof, prepared.authority);
        return this.effects.project(result.state, result.qr);
      });
      if (result.state.phase === 'uncertain' || result.state.phase === 'error')
        await this.recordFailure(proof, prepared.authority, 'connector_unavailable');
      return response;
    } catch (error) {
      if (effect.started && !(error instanceof CommitUnknownError))
        await this.recordFailure(proof, prepared.authority, 'operation_rejected');
      throw error;
    } finally {
      this.access.retire(prepared.authority);
    }
  }
  private recordFailure(
    proof: object,
    authority: AuthAuthority,
    code: ProviderAuthLogCode,
  ): Promise<void> {
    return this.scopes.recordFailure(proof, authority.account.id, code, (scope) =>
      this.access.checkpoint(scope, proof, authority),
    );
  }

  private async prepare(
    scope: TransactionScope,
    proof: object,
    request: AuthRequest,
  ): Promise<PreparedAuth> {
    const authority = await this.access.capture(scope, proof, request.accountId);
    try {
      const stored = await this.repository.find(scope, request.accountId);
      const state = stored ?? initialAuthState(authority.account, randomUUID());
      if (!stored && authority.account.nativeConnected === true)
        throw new ProviderAuthUnavailableError();
      this.requireAccountRevision(authority, state, request.command);
      if (!request.command) return { authority, state, noEffect: true, previousPhase: state.phase };
      requireAuthCommand(state, request.command, authority.account.provider);
      if (state.phase === 'connected' && request.command.action === 'start')
        return { authority, state, noEffect: true, previousPhase: state.phase };
      const claimed = this.claim(authority, state, request.command);
      await this.repository.save(scope, claimed, state.stateRevision);
      await this.access.checkpoint(scope, proof, authority);
      return { authority, state: claimed, noEffect: false, previousPhase: state.phase };
    } catch (error) {
      this.access.retire(authority);
      throw error;
    }
  }
  private requireAccountRevision(
    authority: AuthAuthority,
    state: ProviderAuthState,
    command: ProviderAuthCommand | undefined,
  ): void {
    const same =
      state.accountGeneration === authority.account.accountGeneration &&
      state.configVersion === authority.account.configVersion;
    if (!same && command?.action !== 'recover') throw new ProviderAuthConflictError();
  }
  private claim(
    authority: AuthAuthority,
    state: ProviderAuthState,
    command: ProviderAuthCommand,
  ): ProviderAuthState {
    const fresh = command.action === 'start' || command.action === 'refresh';
    return {
      ...state,
      attemptId: fresh ? randomUUID() : state.attemptId,
      attemptGeneration: fresh ? authCounter(state.attemptGeneration) : state.attemptGeneration,
      accountGeneration: authority.account.accountGeneration,
      configVersion: authority.account.configVersion,
      stateRevision: authCounter(state.stateRevision),
      phase: 'uncertain',
      safeError: 'outcome_unknown',
    };
  }
  private async requireCurrent(
    scope: TransactionScope,
    expected: ProviderAuthState,
  ): Promise<void> {
    const state = await this.repository.find(scope, expected.accountId);
    if (
      state?.stateRevision !== expected.stateRevision ||
      state.attemptId !== expected.attemptId ||
      state.attemptGeneration !== expected.attemptGeneration
    )
      throw new ProviderAuthConflictError();
  }
}
