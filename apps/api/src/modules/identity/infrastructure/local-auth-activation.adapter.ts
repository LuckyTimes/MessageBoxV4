import { MembershipDeniedError } from '../domain/memberships.js';
import { randomUUID } from 'node:crypto';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { WorkspaceFacade } from '#modules/workspaces';
import {
  LocalSessionActivationPort,
  LocalSessionActivationRegistration,
  LocalSessionActivationWorkflow,
} from '#platform/database/local-session-activation';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import { CurrentIdentityFacade } from '../application/memberships.js';
import {
  LocalPasswordActivation,
  type LocalPasswordLoginInput,
  type LocalPasswordLoginResult,
} from '../application/local-password-login.js';
import { DrizzleLocalAuthRepository } from './persistence/drizzle-local-auth.repository.js';
import { createLocalCredential, parseLocalCredential } from './local-auth-adapter.js';
import { deriveLocalSessionCsrf, hashLocalCsrf } from './local-auth-csrf.js';
import {
  deriveLocalBootstrapCsrf,
  hashLocalBootstrapCredential,
  verifyLocalBootstrapCsrf,
} from './local-auth-bootstrap-credential.js';

interface ActivationState {
  readonly binding: TrustedTenantBinding;
  readonly passwordProof: object;
  readonly bootstrapHash: string;
  readonly bootstrapCsrfHash: Buffer;
  readonly sessionId: string;
  readonly tokenHash: string;
  readonly csrfHash: Buffer;
  readonly predecessorHash: string | undefined;
  phase: 'prepared' | 'issued';
}

@Injectable()
export class LocalAuthActivationWorkflow
  extends LocalSessionActivationWorkflow
  implements OnModuleInit
{
  private readonly intents = new WeakMap<object, ActivationState>();
  constructor(
    private readonly identity: CurrentIdentityFacade,
    private readonly workspace: WorkspaceFacade,
    private readonly repository: DrizzleLocalAuthRepository,
    private readonly registration: LocalSessionActivationRegistration,
  ) {
    super();
  }

  onModuleInit(): void {
    this.registration.registerLocalSessionActivation(this);
  }

  async prepare(
    input: LocalPasswordLoginInput,
    signal?: AbortSignal,
  ): Promise<Readonly<{ intent: object; result: LocalPasswordLoginResult }>> {
    if (!verifyLocalBootstrapCsrf(input.bootstrapCredential, input.csrfToken))
      throw new LocalAuthenticationUnavailableError();
    const passwordProof = await this.verifyPassword(input, signal);
    const candidate = this.identity.resolveCredential(passwordProof);
    const binding = { tenantId: candidate.tenantId, actorId: candidate.userId };
    const credential = createLocalCredential(binding.tenantId);
    const csrfToken = deriveLocalSessionCsrf(credential);
    const intent = Object.freeze({});
    const predecessor =
      input.predecessorCredential === undefined
        ? undefined
        : parseLocalCredential(input.predecessorCredential);
    this.intents.set(intent, {
      binding,
      passwordProof,
      bootstrapHash: hashLocalBootstrapCredential(input.bootstrapCredential),
      bootstrapCsrfHash: hashLocalCsrf(deriveLocalBootstrapCsrf(input.bootstrapCredential)),
      sessionId: randomUUID(),
      tokenHash: parseLocalCredential(credential).credentialHash,
      csrfHash: hashLocalCsrf(csrfToken),
      predecessorHash:
        predecessor?.tenantId === binding.tenantId ? predecessor.credentialHash : undefined,
      phase: 'prepared',
    });
    return { intent, result: { credential, csrfToken } };
  }

  private async verifyPassword(input: LocalPasswordLoginInput, signal?: AbortSignal): Promise<object> {
    try { return await this.identity.verifyLocalCredential(input, signal); }
    catch (error) {
      if (error instanceof MembershipDeniedError) throw new LocalAuthenticationUnavailableError();
      throw error;
    }
  }

  resolve(intent: unknown): TrustedTenantBinding {
    return this.state(intent).binding;
  }
  sessionDigest(intent: unknown): string {
    return this.state(intent).tokenHash;
  }
  predecessorDigest(intent: unknown): string | null {
    return this.state(intent).predecessorHash ?? null;
  }

  bootstrapDigest(intent: unknown): string {
    return this.state(intent).bootstrapHash;
  }

  async revalidate(scope: TransactionScope, intent: unknown): Promise<void> {
    const state = this.state(intent);
    await this.identity.revalidateCredential(scope, state.passwordProof);
    const workspace = await this.workspace.requireActive(scope);
    if (workspace.tenantId !== state.binding.tenantId)
      throw new LocalAuthenticationUnavailableError();
    await this.repository.requireBootstrap(scope, {
      binding: state.binding,
      tokenHash: state.bootstrapHash,
      csrfHash: state.bootstrapCsrfHash,
      consumed: state.phase === 'issued',
    });
    if (state.phase === 'issued') {
      const member = await this.identity.findMembership(scope, { userId: state.binding.actorId });
      if (!member) throw new LocalAuthenticationUnavailableError();
      await this.repository.requireIssued(scope, { ...state, member });
    }
  }

  async activate(scope: TransactionScope, intent: unknown): Promise<void> {
    const state = this.state(intent);
    if (state.phase !== 'prepared') throw new LocalAuthenticationUnavailableError();
    const member = await this.identity.findMembership(scope, { userId: state.binding.actorId });
    if (!member) throw new LocalAuthenticationUnavailableError();
    await this.repository.consumeBootstrap(scope, {
      binding: state.binding,
      tokenHash: state.bootstrapHash,
      csrfHash: state.bootstrapCsrfHash,
    });
    await this.repository.issue(scope, { ...state, member });
    if (state.predecessorHash !== undefined) {
      await this.repository.revokePredecessor(scope, {
        binding: state.binding,
        credentialHash: state.predecessorHash,
      });
    }
    state.phase = 'issued';
  }

  finish(intent: object): void {
    const state = this.state(intent);
    this.identity.consumeCredential(state.passwordProof);
    this.intents.delete(intent);
  }

  private state(intent: unknown): ActivationState {
    if (typeof intent !== 'object' || intent === null)
      throw new LocalAuthenticationUnavailableError();
    const state = this.intents.get(intent);
    if (!state) throw new LocalAuthenticationUnavailableError();
    return state;
  }
}

@Injectable()
export class PersistentLocalPasswordActivation extends LocalPasswordActivation {
  constructor(
    private readonly workflow: LocalAuthActivationWorkflow,
    private readonly activation: LocalSessionActivationPort,
  ) {
    super();
  }

  async activate(
    input: LocalPasswordLoginInput,
    signal?: AbortSignal,
  ): Promise<LocalPasswordLoginResult> {
    const prepared = await this.workflow.prepare(input, signal);
    try {
      await this.activation.activate(prepared.intent, signal);
      return prepared.result;
    } finally {
      this.workflow.finish(prepared.intent);
    }
  }
}
