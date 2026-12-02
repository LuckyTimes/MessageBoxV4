import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AppConfig } from '#platform/config/app-config';
import {
  PlatformSessionLookupPort,
  PlatformSessionLookupRegistration,
} from '#platform/database/control-operation';
import {
  PlatformControlDatabase,
  PlatformControlStatementRegistration,
  type PlatformControlScope,
} from '#platform/database/platform-control';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import {
  PlatformSessionReader,
  type PlatformSessionEvidence,
  type PlatformReadHeaders,
  type PlatformAuthHeaders,
} from '../application/platform-auth.js';
import {
  platformSessionLookupSql,
  platformSessionCurrentSql,
  parsePlatformSession,
} from './persistence/platform-session-lookup.js';

export function parsePlatformCredential(
  credential: string,
): Readonly<{ principalId: string; sessionDigest: string; secret: Buffer }> {
  const match = /^p1\.([0-9a-fA-F-]{36})\.([A-Za-z0-9_-]{43})$/.exec(credential);
  const principalId = match?.[1];
  const encoded = match?.[2];
  if (!principalId || !encoded || !z.uuid().safeParse(principalId).success)
    throw new LocalAuthenticationUnavailableError();
  const secret = Buffer.from(encoded, 'base64url');
  if (secret.length !== 32 || secret.toString('base64url') !== encoded)
    throw new LocalAuthenticationUnavailableError();
  return {
    principalId: principalId.toLowerCase(),
    secret,
    sessionDigest: createHash('sha256').update(credential, 'ascii').digest('hex'),
  };
}
export function createPlatformCredential(principalId: string): string {
  if (!z.uuid().safeParse(principalId).success) throw new LocalAuthenticationUnavailableError();
  return `p1.${principalId.toLowerCase()}.${randomBytes(32).toString('base64url')}`;
}
export function derivePlatformCsrf(credential: string): string {
  const parsed = parsePlatformCredential(credential);
  return createHmac('sha256', parsed.secret)
    .update('messagebox-v4/platform-auth/session-csrf/v1', 'ascii')
    .update('\0', 'ascii')
    .update(credential, 'ascii')
    .digest('base64url');
}
function platformCookieHeader(
  headers: PlatformReadHeaders,
  origin: string | undefined,
  mutation: boolean,
): string {
  if (!origin || (headers.origin !== origin && (mutation || headers.origin !== undefined)))
    throw new LocalAuthenticationUnavailableError();
  if (headers.authorization !== undefined || typeof headers.cookie !== 'string')
    throw new LocalAuthenticationUnavailableError();
  return headers.cookie;
}
function cookieFrom(
  headers: PlatformReadHeaders,
  origin: string | undefined,
  mutation = true,
): string {
  const cookie = platformCookieHeader(headers, origin, mutation);
  let credential: string | undefined;
  for (const part of cookie.split(';')) {
    const separator = part.indexOf('=');
    const name = (separator < 0 ? part : part.slice(0, separator)).trim();
    if (name !== 'mb_platform_session') continue;
    if (separator < 0 || credential !== undefined) throw new LocalAuthenticationUnavailableError();
    credential = part.slice(separator + 1).trim();
  }
  if (!credential) throw new LocalAuthenticationUnavailableError();
  return credential;
}
export function verifyPlatformSessionCsrf(
  credential: string,
  presented: unknown,
  stored: string,
): boolean {
  if (typeof presented !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(presented)) return false;
  const bytes = Buffer.from(presented, 'base64url');
  if (
    bytes.length !== 32 ||
    bytes.toString('base64url') !== presented ||
    !/^[a-f0-9]{64}$/.test(stored)
  )
    return false;
  return (
    timingSafeEqual(
      Buffer.from(presented, 'ascii'),
      Buffer.from(derivePlatformCsrf(credential), 'ascii'),
    ) &&
    timingSafeEqual(
      createHash('sha256').update(presented, 'ascii').digest(),
      Buffer.from(stored, 'hex'),
    )
  );
}

@Injectable()
export class PlatformSessionStatements {
  constructor(
    lookup: PlatformSessionLookupRegistration,
    current: PlatformControlStatementRegistration,
  ) {
    lookup.registerPlatformSessionLookup(platformSessionLookupSql);
    current.register('identity.platform-session.current', platformSessionCurrentSql);
  }
}

@Injectable()
export class PersistentPlatformSessionReader extends PlatformSessionReader {
  csrfToken(credential: string): string {
    return derivePlatformCsrf(credential);
  }
  constructor(
    private readonly lookup: PlatformSessionLookupPort,
    private readonly database: PlatformControlDatabase,
    private readonly config: AppConfig,
  ) {
    super();
  }

  async findByCookie(
    credential: string,
    signal?: AbortSignal,
  ): Promise<PlatformSessionEvidence | null> {
    const candidate = parsePlatformCredential(credential);
    const record = parsePlatformSession(
      await this.lookup.lookup(
        {
          candidatePrincipalId: candidate.principalId,
          wholeCredentialSha256: candidate.sessionDigest,
        },
        signal,
      ),
    );
    if (
      record &&
      (record.principal_id !== candidate.principalId ||
        record.token_hash !== candidate.sessionDigest)
    )
      throw new LocalAuthenticationUnavailableError();
    return record;
  }

  async findCurrent(
    scope: PlatformControlScope,
    reference: PlatformSessionEvidence,
  ): Promise<PlatformSessionEvidence | null> {
    const binding = this.database.assertActive(scope);
    if (binding.principalId !== reference.principal_id)
      throw new LocalAuthenticationUnavailableError();
    return parsePlatformSession(
      await this.database.execute(scope, 'identity.platform-session.current', [
        reference.principal_id,
        Buffer.from(reference.token_hash, 'hex'),
      ]),
    );
  }

  requireRead(headers: PlatformReadHeaders): string {
    return cookieFrom(headers, this.config.localAuthPublicOrigin, false);
  }

  async requireMutation(headers: PlatformAuthHeaders, signal?: AbortSignal): Promise<string> {
    const credential = cookieFrom(headers, this.config.localAuthPublicOrigin);
    const record = await this.findByCookie(credential, signal);
    if (
      !record ||
      !record.is_unexpired ||
      record.revoked_at !== null ||
      !verifyPlatformSessionCsrf(credential, headers.csrfToken, record.csrf_hash)
    )
      throw new LocalAuthenticationUnavailableError();
    return credential;
  }
}
