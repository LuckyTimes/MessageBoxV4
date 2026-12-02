import { Injectable } from '@nestjs/common';
import { AppConfig } from '#platform/config/app-config';
import { BootstrapControlPort, BootstrapControlRegistration } from '#platform/database/bootstrap-control';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { LocalAuthBootstrap, type LocalBootstrap } from '../application/local-auth-bootstrap.js';
import { canonicalIp } from './local-login-attempt.adapter.js';
import { localAuthBootstrapStatements } from './persistence/local-auth-bootstrap.statements.js';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';

const purpose = 'messagebox-v4/local-auth/bootstrap-csrf/v1';

function bootstrapSecret(credential: string): Buffer {
  const match = /^b1\.([A-Za-z0-9_-]{43})$/.exec(credential);
  const encoded = match?.[1];
  if (!encoded) throw new LocalAuthenticationUnavailableError();
  const secret = Buffer.from(encoded, 'base64url');
  if (secret.length !== 32 || secret.toString('base64url') !== encoded)
    throw new LocalAuthenticationUnavailableError();
  return secret;
}
export function createLocalBootstrapCredential(): string {
  return `b1.${randomBytes(32).toString('base64url')}`;
}
export function hashLocalBootstrapCredential(credential: string): string {
  bootstrapSecret(credential);
  return createHash('sha256').update(credential, 'ascii').digest('hex');
}
export function deriveLocalBootstrapCsrf(credential: string): string {
  return createHmac('sha256', bootstrapSecret(credential))
    .update(purpose, 'ascii')
    .update('\0', 'ascii')
    .update(credential, 'ascii')
    .digest('base64url');
}
export function verifyLocalBootstrapCsrf(credential: string, presented: unknown): boolean {
  if (typeof presented !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(presented)) return false;
  const bytes = Buffer.from(presented, 'base64url');
  if (bytes.length !== 32 || bytes.toString('base64url') !== presented) return false;
  const expected = deriveLocalBootstrapCsrf(credential);
  return timingSafeEqual(Buffer.from(presented, 'ascii'), Buffer.from(expected, 'ascii'));
}

@Injectable()
export class PersistentLocalAuthBootstrap extends LocalAuthBootstrap {
  constructor(
    private readonly port: BootstrapControlPort,
    registration: BootstrapControlRegistration,
    private readonly config: AppConfig,
  ) {
    super();
    registration.registerBootstrap(localAuthBootstrapStatements);
  }

  async restoreOrAllocate(credential: string | undefined, trustedIp: string, signal?: AbortSignal): Promise<LocalBootstrap> {
    this.requireConfiguration();
    if (credential !== undefined) {
      const tokenDigest = hashLocalBootstrapCredential(credential);
      const storedHash = await this.port.restore({ tokenDigest }, signal);
      if (storedHash !== null) {
        const csrfToken = deriveLocalBootstrapCsrf(credential);
        if (!this.matchesHash(csrfToken, storedHash)) throw new LocalAuthenticationUnavailableError();
        return { credential, csrfToken };
      }
    }
    return this.allocate(trustedIp, signal);
  }

  async require(credential: string, csrfToken: unknown, signal?: AbortSignal): Promise<void> {
    this.requireConfiguration();
    if (!verifyLocalBootstrapCsrf(credential, csrfToken)) throw new LocalAuthenticationUnavailableError();
    const tokenDigest = hashLocalBootstrapCredential(credential);
    const storedHash = await this.port.restore({ tokenDigest }, signal);
    if (storedHash === null || !this.matchesHash(deriveLocalBootstrapCsrf(credential), storedHash))
      throw new LocalAuthenticationUnavailableError();
  }

  private async allocate(trustedIp: string, signal?: AbortSignal): Promise<LocalBootstrap> {
    const key = this.requireConfiguration();
    const credential = createLocalBootstrapCredential();
    const csrfToken = deriveLocalBootstrapCsrf(credential);
    const ipDigest = createHmac('sha256', Buffer.from(key, 'base64url'))
      .update(JSON.stringify(['messagebox-v4/bootstrap-ip/v1', canonicalIp(trustedIp)]), 'utf8').digest('hex');
    await this.port.allocate({
      tokenDigest: hashLocalBootstrapCredential(credential),
      csrfDigest: createHash('sha256').update(csrfToken, 'ascii').digest('hex'),
      ipDigest,
    }, signal);
    return { credential, csrfToken };
  }

  private requireConfiguration(): string {
    if (!this.config.localAuthRateKey || !this.config.localAuthPublicOrigin) throw new DatabaseUnavailableError();
    return this.config.localAuthRateKey;
  }

  private matchesHash(token: string, hash: string): boolean {
    if (!/^[a-f0-9]{64}$/.test(hash)) return false;
    return timingSafeEqual(createHash('sha256').update(token, 'ascii').digest(), Buffer.from(hash, 'hex'));
  }
}
