import { randomUUID } from 'node:crypto';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  type PlatformSessionActivationIdentity,
  PlatformSessionActivationWorkflow,
  PlatformSessionActivationPort,
  PlatformSessionWriteRegistration,
} from '#platform/database/platform-session-write';
import {
  PlatformControlDatabase,
  PlatformControlStatementRegistration,
  type PlatformControlScope,
} from '#platform/database/platform-control';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import { MembershipDeniedError } from '../domain/memberships.js';
import {
  PlatformBootstrap,
  PlatformPasswordLogin,
  type PlatformPasswordInput,
} from '../application/platform-auth.js';
import { LocalLoginAttemptLimiter } from '../application/local-login-attempt.port.js';
import {
  LocalLoginRateLimitedError,
  type LocalPasswordLoginResult,
} from '../application/local-password-login.js';
import { DrizzlePlatformAuthority } from './persistence/drizzle-platform-authority.repository.js';
import {
  createPlatformCredential,
  derivePlatformCsrf,
  parsePlatformCredential,
} from './platform-auth-adapter.js';
import { hashLocalCsrf } from './local-auth-csrf.js';
import {
  hashPlatformBootstrap,
  requirePlatformBootstrapCsrf,
} from './platform-auth-bootstrap.adapter.js';
import {
  platformSessionIssueSql,
  platformSessionRevokeSql,
  platformBootstrapCurrentSql,
  platformBootstrapConsumeSql,
  parsePlatformSession,
  type PlatformSessionRecord,
} from './persistence/platform-session-lookup.js';
import { z } from 'zod';

interface ActivationState {
  readonly principalId: string;
  readonly passwordProof: object;
  readonly bootstrapDigest: string;
  readonly bootstrapCsrf: string;
  readonly sessionId: string;
  readonly sessionDigest: string;
  readonly csrfDigest: Buffer;
  readonly predecessorDigest: string | null;
  reference: PlatformSessionRecord | null;
}
const bootstrapRow = z.strictObject({
  csrf_hash: z.string(),
  consumed: z.boolean(),
  is_unexpired: z.boolean(),
});

@Injectable()
export class PlatformAuthActivationWorkflow
  extends PlatformSessionActivationWorkflow
  implements OnModuleInit
{
  private readonly intents = new WeakMap<object, ActivationState>();
  constructor(
    private readonly authority: DrizzlePlatformAuthority,
    private readonly database: PlatformControlDatabase,
    private readonly registration: PlatformSessionWriteRegistration,
  ) {
    super();
  }
  onModuleInit(): void {
    this.registration.registerActivation(this);
  }

  async prepare(
    input: PlatformPasswordInput,
    signal?: AbortSignal,
  ): Promise<Readonly<{ intent: object; result: LocalPasswordLoginResult }>> {
    const bootstrapCsrf = requirePlatformBootstrapCsrf(input.bootstrapCredential, input.csrfToken);
    const passwordProof = await this.password(input, signal);
    const { principalId } = this.authority.resolveCredential(passwordProof);
    const credential = createPlatformCredential(principalId);
    const csrfToken = derivePlatformCsrf(credential);
    const predecessor =
      input.predecessorCredential === undefined
        ? null
        : parsePlatformCredential(input.predecessorCredential);
    const intent = Object.freeze({});
    this.intents.set(intent, {
      principalId,
      passwordProof,
      bootstrapDigest: hashPlatformBootstrap(input.bootstrapCredential),
      bootstrapCsrf,
      sessionId: randomUUID(),
      sessionDigest: parsePlatformCredential(credential).sessionDigest,
      csrfDigest: hashLocalCsrf(csrfToken),
      predecessorDigest:
        predecessor?.principalId === principalId ? predecessor.sessionDigest : null,
      reference: null,
    });
    return { intent, result: { credential, csrfToken } };
  }
  resolve(intent: unknown): PlatformSessionActivationIdentity {
    const state = this.state(intent);
    return {
      principalId: state.principalId,
      sessionDigest: state.sessionDigest,
      bootstrapDigest: state.bootstrapDigest,
      predecessorDigest: state.predecessorDigest,
    };
  }
  async revalidate(scope: PlatformControlScope, intent: unknown): Promise<void> {
    const state = this.state(intent);
    await this.authority.revalidateCredential(scope, state.passwordProof);
    const rows = await this.database.execute(scope, 'identity.platform-bootstrap.current', [
      Buffer.from(state.bootstrapDigest, 'hex'),
    ]);
    const parsed = bootstrapRow.safeParse(rows[0]);
    if (rows.length !== 1 || !parsed.success) throw new LocalAuthenticationUnavailableError();
    if (
      !parsed.data.is_unexpired ||
      parsed.data.csrf_hash !== state.bootstrapCsrf ||
      parsed.data.consumed !== (state.reference !== null)
    )
      throw new LocalAuthenticationUnavailableError();
    if (state.reference !== null) await this.requireIssued(scope, state);
  }
  async activate(scope: PlatformControlScope, intent: unknown): Promise<void> {
    const state = this.state(intent);
    if (state.reference !== null) throw new LocalAuthenticationUnavailableError();
    const current = await this.authority.findCurrent(scope);
    if (!current) throw new LocalAuthenticationUnavailableError();
    const consumed = await this.database.execute(scope, 'identity.platform-bootstrap.consume', [
      Buffer.from(state.bootstrapDigest, 'hex'),
      Buffer.from(state.bootstrapCsrf, 'hex'),
    ]);
    if (consumed.length !== 1) throw new LocalAuthenticationUnavailableError();
    const issued = await this.database.execute(scope, 'identity.platform-session.issue', [
      state.sessionId,
      state.principalId,
      Buffer.from(state.sessionDigest, 'hex'),
      state.csrfDigest,
      current.credentialRevision.toString(),
      current.authRevision.toString(),
      current.grantRevision.toString(),
    ]);
    if (issued.length !== 1) throw new LocalAuthenticationUnavailableError();
    state.reference = await this.readCurrent(scope, state);
    if (state.predecessorDigest !== null)
      await this.database.execute(scope, 'identity.platform-session.revoke', [
        state.principalId,
        Buffer.from(state.predecessorDigest, 'hex'),
      ]);
  }
  finish(intent: object): void {
    const state = this.state(intent);
    this.authority.consumeCredential(state.passwordProof);
    this.intents.delete(intent);
  }
  private async password(input: PlatformPasswordInput, signal?: AbortSignal): Promise<object> {
    try {
      return await this.authority.verifyPlatformCredential(input, signal);
    } catch (error) {
      if (error instanceof MembershipDeniedError) throw new LocalAuthenticationUnavailableError();
      throw error;
    }
  }
  private async readCurrent(
    scope: PlatformControlScope,
    state: ActivationState,
  ): Promise<PlatformSessionRecord> {
    const current = parsePlatformSession(
      await this.database.execute(scope, 'identity.platform-session.current', [
        state.principalId,
        Buffer.from(state.sessionDigest, 'hex'),
      ]),
    );
    if (
      !current ||
      !current.is_unexpired ||
      current.revoked_at !== null ||
      current.session_id !== state.sessionId
    )
      throw new LocalAuthenticationUnavailableError();
    return current;
  }
  private async requireIssued(scope: PlatformControlScope, state: ActivationState): Promise<void> {
    const current = await this.readCurrent(scope, state);
    const reference = state.reference;
    if (
      !reference ||
      current.row_version !== 1n ||
      current.expires_at !== reference.expires_at ||
      current.credential_revision !== reference.credential_revision ||
      current.auth_revision !== reference.auth_revision ||
      current.grant_revision !== reference.grant_revision ||
      current.csrf_hash !== state.csrfDigest.toString('hex')
    )
      throw new LocalAuthenticationUnavailableError();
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
export class PersistentPlatformPasswordLogin extends PlatformPasswordLogin {
  constructor(
    private readonly bootstrap: PlatformBootstrap,
    private readonly limiter: LocalLoginAttemptLimiter,
    private readonly workflow: PlatformAuthActivationWorkflow,
    private readonly activation: PlatformSessionActivationPort,
  ) {
    super();
  }
  async execute(
    input: PlatformPasswordInput,
    signal?: AbortSignal,
  ): Promise<LocalPasswordLoginResult> {
    const command = Object.freeze({ ...input });
    await this.bootstrap.require(command.bootstrapCredential, command.csrfToken, signal);
    const rate = await this.limiter.reserve(
      { trustedIp: command.trustedIp, email: command.email },
      signal,
    );
    if (!rate.allowed) throw new LocalLoginRateLimitedError();
    const prepared = await this.workflow.prepare(command, signal);
    try {
      await this.activation.activate(prepared.intent, signal);
      return prepared.result;
    } finally {
      this.workflow.finish(prepared.intent);
    }
  }
}

// Registered only with MB4-026's actual closed platform write composition.
@Injectable()
export class PlatformSessionWriteStatements {
  constructor(current: PlatformControlStatementRegistration) {
    current.register('identity.platform-session.issue', platformSessionIssueSql);
    current.register('identity.platform-session.revoke', platformSessionRevokeSql);
    current.register('identity.platform-bootstrap.current', platformBootstrapCurrentSql);
    current.register('identity.platform-bootstrap.consume', platformBootstrapConsumeSql);
  }
}
