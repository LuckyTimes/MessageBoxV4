import { PlatformSessionReadPort } from '#platform/database/platform-provisioning';
import { PlatformBootstrap, PlatformPasswordLogin, PlatformPasswordLogout, type PlatformPasswordInput, type PlatformSessionView } from './platform-auth.js';
import type { LocalBootstrap } from './local-auth-bootstrap.js';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PlatformIdentityRegistration } from '#platform/database/platform-provisioning';
import type { PlatformControlScope } from '#platform/database/platform-control';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import { PlatformAuthorityFacade } from './platform-authority.js';
import { PlatformAuthenticationFacade, PlatformSessionReader, type PlatformSessionEvidence, type PlatformReadHeaders, type PlatformAuthHeaders } from './platform-auth.js';

@Injectable()
export class CurrentPlatformAuthentication extends PlatformAuthenticationFacade implements OnModuleInit {
  private readonly proofs = new WeakMap<object, PlatformSessionEvidence>();
  constructor(
    private readonly reader: PlatformSessionReader,
    private readonly authority: PlatformAuthorityFacade,
    private readonly registration: PlatformIdentityRegistration,
    private readonly reads: PlatformSessionReadPort,
  ) { super(); }

  onModuleInit(): void { this.registration.registerIdentityVerifier(this); }

  async restore(credential: string, signal?: AbortSignal): Promise<PlatformSessionView> {
    const proof = await this.verifyCookie(credential, signal);
    await this.reads.verify(proof, signal);
    const reference = this.reference(proof);
    return { state: 'authenticated', csrfToken: this.reader.csrfToken(credential),
      expiresAt: reference.expires_at, principal: { principalId: reference.principal_id,
        sessionId: reference.session_id, authKind: 'platform_cookie', purpose: 'platform' } };
  }

  async verifyCookie(credential: string, signal?: AbortSignal): Promise<object> {
    const candidate = await this.reader.findByCookie(credential, signal);
    if (!candidate || !candidate.is_unexpired || candidate.revoked_at !== null)
      throw new LocalAuthenticationUnavailableError();
    const proof = Object.freeze({});
    this.proofs.set(proof, Object.freeze({ ...candidate }));
    return proof;
  }

  verifyRead(headers: PlatformReadHeaders, signal?: AbortSignal): Promise<object> {
    return this.verifyCookie(this.reader.requireRead(headers), signal);
  }

  async verifyRequest(headers: PlatformAuthHeaders, signal?: AbortSignal): Promise<object> {
    const credential = await this.reader.requireMutation(headers, signal);
    return this.verifyCookie(credential, signal);
  }

  resolve(proof: unknown): Readonly<{ principalId: string; sessionDigest: string }> {
    const reference = this.reference(proof);
    return Object.freeze({ principalId: reference.principal_id, sessionDigest: reference.token_hash });
  }

  async revalidate(scope: PlatformControlScope, proof: unknown): Promise<void> {
    const reference = this.reference(proof);
    if (scope.principalId !== reference.principal_id) throw new LocalAuthenticationUnavailableError();
    const authority = await this.authority.findCurrent(scope);
    const current = await this.reader.findCurrent(scope, reference);
    if (!authority || !authority.enabled || !authority.hasUsableCredential || !authority.grantEnabled
      || authority.principalId !== reference.principal_id
      || authority.credentialRevision !== reference.credential_revision
      || authority.authRevision !== reference.auth_revision
      || authority.grantRevision !== reference.grant_revision)
      throw new LocalAuthenticationUnavailableError();
    this.requireSame(reference, current);
  }

  private requireSame(reference: PlatformSessionEvidence, current: PlatformSessionEvidence | null): void {
    if (!current || !current.is_unexpired || current.revoked_at !== null
      || current.session_id !== reference.session_id || current.principal_id !== reference.principal_id
      || current.token_hash !== reference.token_hash || current.csrf_hash !== reference.csrf_hash
      || current.expires_at !== reference.expires_at || current.row_version !== reference.row_version
)
      throw new LocalAuthenticationUnavailableError();
    this.requireRevisions(reference, current);
  }

  private requireRevisions(reference: PlatformSessionEvidence, current: PlatformSessionEvidence): void {
    if (current.credential_revision !== reference.credential_revision
      || current.auth_revision !== reference.auth_revision || current.grant_revision !== reference.grant_revision)
      throw new LocalAuthenticationUnavailableError();
  }

  private reference(proof: unknown): PlatformSessionEvidence {
    if (typeof proof !== 'object' || proof === null) throw new LocalAuthenticationUnavailableError();
    const reference = this.proofs.get(proof);
    if (!reference) throw new LocalAuthenticationUnavailableError();
    return reference;
  }
}

@Injectable()
export class PlatformBrowserAuthentication {
  constructor(
    private readonly bootstrap: PlatformBootstrap,
    private readonly login: PlatformPasswordLogin,
    private readonly logout: PlatformPasswordLogout,
    private readonly session: PlatformAuthenticationFacade,
  ) {}
  bootstrapSession(credential: string | undefined, trustedIp: string): Promise<LocalBootstrap> {
    return this.bootstrap.restoreOrAllocate(credential, trustedIp);
  }
  async passwordLogin(input: PlatformPasswordInput): Promise<Readonly<{ credential: string; session: PlatformSessionView }>> {
    const result = await this.login.execute(input);
    return { credential: result.credential, session: await this.session.restore(result.credential) };
  }
  restore(credential: string): Promise<PlatformSessionView> { return this.session.restore(credential); }
  passwordLogout(input: Readonly<{ credential: string; csrfToken: unknown }>): Promise<void> {
    return this.logout.execute(input);
  }
}
