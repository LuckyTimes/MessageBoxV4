import { AppConfig } from '#platform/config/app-config';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { LocalSessionCsrfChecker, type LocalMutationHeaders } from '../application/local-auth.js';
import { Injectable } from '@nestjs/common';
import { LocalCookieAuthenticationFacade, type LocalCookieHeaders } from '../application/local-auth.js';
import { CurrentLocalAuthentication } from '../application/local-auth.facade.js';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import { z } from 'zod';
import { DomainError } from '#shared/domain/domain-error';

class LocalTransportRejected extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';

  constructor() {
    super('Access denied.');
  }
}

function optionalHeader(value: unknown): string | undefined {
  const parsed = z.string().optional().safeParse(value);
  if (!parsed.success) throw new LocalTransportRejected();
  return parsed.data;
}

function readNamedCookie(headers: {
  readonly cookie: unknown;
  readonly authorization: unknown;
}, selectedName: string): string | undefined {
  if (headers.authorization !== undefined) throw new LocalTransportRejected();
  const cookie = optionalHeader(headers.cookie);
  if (cookie === undefined) return undefined;
  let credential: string | undefined;
  for (const item of cookie.split(';')) {
    const separator = item.indexOf('=');
    const name = (separator < 0 ? item : item.slice(0, separator)).trim();
    if (name !== selectedName) continue;
    if (credential !== undefined || separator < 0) throw new LocalTransportRejected();
    const value = item.slice(separator + 1).trim();
    if (value.length === 0) throw new LocalTransportRejected();
    credential = value;
  }
  return credential;
}

function isExactHttpOrigin(value: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.origin === value;
}

export function assertLocalOrigin(input: {
  readonly method: 'GET' | 'POST';
  readonly origin: unknown;
  readonly publicOrigin: string;
}): void {
  if (!isExactHttpOrigin(input.publicOrigin)) throw new LocalTransportRejected();
  const origin = optionalHeader(input.origin);
  if (origin === undefined && input.method === 'GET') return;
  if (origin === undefined || !isExactHttpOrigin(origin) || origin !== input.publicOrigin) {
    throw new LocalTransportRejected();
  }
}

@Injectable()
export class CurrentLocalCookieAuthentication extends LocalCookieAuthenticationFacade {
  constructor(
    private readonly authentication: CurrentLocalAuthentication,
    private readonly csrf: LocalSessionCsrfChecker,
    private readonly config: AppConfig,
  ) { super(); }
  async verifyMutation(headers: LocalMutationHeaders, signal?: AbortSignal): Promise<object> {
    const credential = this.readMutationCredential(headers);
    await this.csrf.require(credential, headers.csrfToken, signal);
    return this.authentication.verifyCookie(credential, signal);
  }

  verifyReadMutation(headers: LocalMutationHeaders, signal?: AbortSignal): Promise<object | null> {
    const credential = this.readMutationCredential(headers);
    return this.authentication.verifyReadMutation(credential, headers.csrfToken, signal);
  }

  private readMutationCredential(headers: LocalMutationHeaders): string {
    const publicOrigin = this.config.localAuthPublicOrigin;
    if (!publicOrigin) throw new DatabaseUnavailableError();
    assertLocalOrigin({ method: 'POST', origin: headers.origin, publicOrigin });
    const credential = readLocalCookie(headers);
    if (credential === undefined) throw new LocalAuthenticationUnavailableError();
    return credential;
  }

  async verify(headers: LocalCookieHeaders, signal?: AbortSignal): Promise<object> {
    const credential = readLocalCookie(headers);
    if (credential === undefined) throw new LocalAuthenticationUnavailableError();
    return this.authentication.verifyCookie(credential, signal);
  }
}

export function readLocalCookie(headers: LocalCookieHeaders): string | undefined { return readNamedCookie(headers, 'mb_session'); }
export function readBootstrapCookie(headers: LocalCookieHeaders): string | undefined { return readNamedCookie(headers, 'mb_auth_bootstrap'); }

export function readPlatformCookie(headers: LocalCookieHeaders): string | undefined { return readNamedCookie(headers, 'mb_platform_session'); }
export function readPlatformBootstrapCookie(headers: LocalCookieHeaders): string | undefined { return readNamedCookie(headers, 'mb_platform_bootstrap'); }
