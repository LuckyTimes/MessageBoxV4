import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AppConfig } from '#platform/config/app-config';
import { BootstrapControlPort, BootstrapControlRegistration } from '#platform/database/bootstrap-control';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import { PlatformBootstrap } from '../application/platform-auth.js';
import type { LocalBootstrap } from '../application/local-auth-bootstrap.js';
import { canonicalIp } from './local-login-attempt.adapter.js';
import { localAuthBootstrapStatements } from './persistence/local-auth-bootstrap.statements.js';

function secret(credential: string): Buffer {
  const match = /^pb1\.([A-Za-z0-9_-]{43})$/.exec(credential);
  const encoded = match?.[1];
  if (!encoded) throw new LocalAuthenticationUnavailableError();
  const bytes = Buffer.from(encoded, 'base64url');
  if (bytes.length !== 32 || bytes.toString('base64url') !== encoded) throw new LocalAuthenticationUnavailableError();
  return bytes;
}
export function hashPlatformBootstrap(credential: string): string {
  secret(credential);
  return createHash('sha256').update(credential, 'ascii').digest('hex');
}
export function derivePlatformBootstrapCsrf(credential: string): string {
  return createHmac('sha256', secret(credential))
    .update('messagebox-v4/platform-auth/bootstrap-csrf/v1', 'ascii')
    .update('\0', 'ascii').update(credential, 'ascii').digest('base64url');
}
export function requirePlatformBootstrapCsrf(credential: string, presented: unknown): string {
  const expected = derivePlatformBootstrapCsrf(credential);
  if (typeof presented !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(presented))
    throw new LocalAuthenticationUnavailableError();
  const bytes = Buffer.from(presented, 'base64url');
  if (bytes.length !== 32 || bytes.toString('base64url') !== presented
    || !timingSafeEqual(Buffer.from(presented, 'ascii'), Buffer.from(expected, 'ascii')))
    throw new LocalAuthenticationUnavailableError();
  return createHash('sha256').update(expected, 'ascii').digest('hex');
}
@Injectable()
export class PersistentPlatformBootstrap extends PlatformBootstrap {
  constructor(
    private readonly port: BootstrapControlPort,
    registration: BootstrapControlRegistration,
    private readonly config: AppConfig,
  ) {
    super();
    registration.registerBootstrap(localAuthBootstrapStatements);
  }
  async restoreOrAllocate(credential: string | undefined, trustedIp: string, signal?: AbortSignal): Promise<LocalBootstrap> {
    const key = this.key();
    if (credential !== undefined) {
      const stored = await this.port.restore({ tokenDigest: hashPlatformBootstrap(credential) }, signal);
      if (stored !== null) {
        const csrfToken = derivePlatformBootstrapCsrf(credential);
        if (stored !== requirePlatformBootstrapCsrf(credential, csrfToken)) throw new LocalAuthenticationUnavailableError();
        return { credential, csrfToken };
      }
    }
    const token = 'pb1.' + randomBytes(32).toString('base64url');
    const csrfToken = derivePlatformBootstrapCsrf(token);
    const ipDigest = createHmac('sha256', Buffer.from(key, 'base64url'))
      .update(JSON.stringify(['messagebox-v4/bootstrap-ip/v1', canonicalIp(trustedIp)]), 'utf8').digest('hex');
    await this.port.allocate({ tokenDigest: hashPlatformBootstrap(token),
      csrfDigest: requirePlatformBootstrapCsrf(token, csrfToken), ipDigest }, signal);
    return { credential: token, csrfToken };
  }
  async require(credential: string, csrfToken: unknown, signal?: AbortSignal): Promise<void> {
    this.key();
    const expected = requirePlatformBootstrapCsrf(credential, csrfToken);
    const stored = await this.port.restore({ tokenDigest: hashPlatformBootstrap(credential) }, signal);
    if (stored !== expected) throw new LocalAuthenticationUnavailableError();
  }
  private key(): string {
    if (!this.config.localAuthRateKey || !this.config.localAuthPublicOrigin) throw new DatabaseUnavailableError();
    return this.config.localAuthRateKey;
  }
}
