import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { Injectable } from '@nestjs/common';
import { AppConfig } from '#platform/config/app-config';
import { LocalCredentialLookupPort } from '#platform/database/control-operation';
import { LoginAttemptWritePort, LoginAttemptWriteRegistration } from '#platform/database/control-write';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { LocalLoginAttemptLimiter, type LocalLoginAttemptInput, type LocalLoginAttemptResult } from '../application/local-login-attempt.port.js';
import { localLoginAttemptStatements } from './persistence/local-login-attempts.statements.js';

export function canonicalIp(value: string): string {
  const version = isIP(value);
  if (version === 4) return value;
  if (version !== 6) throw new DatabaseUnavailableError();
  const ip = new URL('http://[' + value + ']').hostname.slice(1, -1);
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(ip);
  if (!mapped?.[1] || !mapped[2]) return ip;
  const high = Number.parseInt(mapped[1], 16);
  const low = Number.parseInt(mapped[2], 16);
  return [high >>> 8, high & 255, low >>> 8, low & 255].join('.');
}

@Injectable()
export class PersistentLocalLoginAttemptLimiter extends LocalLoginAttemptLimiter {
  constructor(
    private readonly writes: LoginAttemptWritePort,
    registration: LoginAttemptWriteRegistration,
    private readonly normalization: LocalCredentialLookupPort,
    private readonly config: AppConfig,
  ) {
    super();
    registration.registerLoginAttempt(localLoginAttemptStatements);
  }

  async reserve(input: LocalLoginAttemptInput, signal?: AbortSignal): Promise<LocalLoginAttemptResult> {
    const key = this.config.localAuthRateKey;
    if (!key) throw new DatabaseUnavailableError();
    const ip = canonicalIp(input.trustedIp);
    const normalizedEmail = await this.normalization.normalizeEmail(input.email, signal);
    // The lane and tenant are deliberately absent: no cross-tenant/platform retry bypass.
    const message = JSON.stringify(['messagebox-v4/login-attempt/v1', ip, normalizedEmail]);
    const bucketDigest = createHmac('sha256', Buffer.from(key, 'base64url')).update(message, 'utf8').digest('hex');
    return this.writes.reserveLoginAttempt({ bucketDigest }, signal);
  }
}
