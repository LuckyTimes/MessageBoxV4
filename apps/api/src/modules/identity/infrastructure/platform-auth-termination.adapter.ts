import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PlatformSessionTerminationWorkflow, PlatformSessionTerminationPort, PlatformSessionWriteRegistration } from '#platform/database/platform-session-write';
import { PlatformControlDatabase, type PlatformControlScope } from '#platform/database/platform-control';
import { PlatformSessionReader, PlatformPasswordLogout, type PlatformSessionEvidence } from '../application/platform-auth.js';
import { PlatformAuthorityFacade } from '../application/platform-authority.js';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import { verifyPlatformSessionCsrf } from './platform-auth-adapter.js';

interface TerminationState {
  readonly reference: PlatformSessionEvidence;
  expectedVersion: bigint;
  terminated: boolean;
}
@Injectable()
export class PlatformAuthTerminationWorkflow extends PlatformSessionTerminationWorkflow implements OnModuleInit {
  private readonly intents = new WeakMap<object, TerminationState>();
  constructor(
    private readonly reader: PlatformSessionReader,
    private readonly authority: PlatformAuthorityFacade,
    private readonly database: PlatformControlDatabase,
    private readonly registration: PlatformSessionWriteRegistration,
  ) { super(); }
  onModuleInit(): void { this.registration.registerTermination(this); }
  async prepare(input: Readonly<{ credential: string; csrfToken: unknown }>, signal?: AbortSignal): Promise<object> {
    const reference = await this.reader.findByCookie(input.credential, signal);
    if (!reference || !reference.is_unexpired || !verifyPlatformSessionCsrf(input.credential, input.csrfToken, reference.csrf_hash))
      throw new LocalAuthenticationUnavailableError();
    const intent = Object.freeze({});
    this.intents.set(intent, { reference, expectedVersion: reference.row_version, terminated: reference.revoked_at !== null });
    return intent;
  }
  resolve(intent: unknown): Readonly<{ principalId: string; sessionDigest: string }> {
    const { reference } = this.state(intent);
    return { principalId: reference.principal_id, sessionDigest: reference.token_hash };
  }
  async revalidate(scope: PlatformControlScope, intent: unknown): Promise<void> {
    const state = this.state(intent);
    await this.requireAuthority(scope, state.reference);
    const current = await this.reader.findCurrent(scope, state.reference);
    if (!current || !current.is_unexpired || current.session_id !== state.reference.session_id
      || current.expires_at !== state.reference.expires_at || current.row_version !== state.expectedVersion
      || (current.revoked_at !== null) !== state.terminated) throw new LocalAuthenticationUnavailableError();
    this.requireRevisions(current, state.reference);
  }
  private async requireAuthority(scope: PlatformControlScope, reference: PlatformSessionEvidence): Promise<void> {
    const authority = await this.authority.findCurrent(scope);
    if (!authority || !authority.enabled || !authority.hasUsableCredential || !authority.grantEnabled
      || authority.principalId !== reference.principal_id || authority.credentialRevision !== reference.credential_revision
      || authority.authRevision !== reference.auth_revision || authority.grantRevision !== reference.grant_revision)
      throw new LocalAuthenticationUnavailableError();
  }
  private requireRevisions(current: PlatformSessionEvidence, reference: PlatformSessionEvidence): void {
    if (current.credential_revision !== reference.credential_revision || current.auth_revision !== reference.auth_revision
      || current.grant_revision !== reference.grant_revision || current.csrf_hash !== reference.csrf_hash
      || current.principal_id !== reference.principal_id || current.token_hash !== reference.token_hash)
      throw new LocalAuthenticationUnavailableError();
  }
  async terminate(scope: PlatformControlScope, intent: unknown): Promise<void> {
    const state = this.state(intent);
    if (state.terminated) return;
    const rows = await this.database.execute(scope, 'identity.platform-session.revoke',
      [state.reference.principal_id, Buffer.from(state.reference.token_hash, 'hex')]);
    if (rows.length !== 1) throw new LocalAuthenticationUnavailableError();
    state.expectedVersion += 1n;
    state.terminated = true;
  }
  finish(intent: object): void { this.intents.delete(intent); }
  private state(intent: unknown): TerminationState {
    if (typeof intent !== 'object' || intent === null) throw new LocalAuthenticationUnavailableError();
    const state = this.intents.get(intent);
    if (!state) throw new LocalAuthenticationUnavailableError();
    return state;
  }
}
@Injectable()
export class PersistentPlatformPasswordLogout extends PlatformPasswordLogout {
  constructor(private readonly workflow: PlatformAuthTerminationWorkflow, private readonly port: PlatformSessionTerminationPort) { super(); }
  async execute(input: Readonly<{ credential: string; csrfToken: unknown }>, signal?: AbortSignal): Promise<void> {
    const intent = await this.workflow.prepare(input, signal);
    try { await this.port.terminate(intent, signal); }
    finally { this.workflow.finish(intent); }
  }
}
