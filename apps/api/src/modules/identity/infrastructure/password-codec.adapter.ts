import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { compare } from 'bcryptjs';
import {
  InvalidPasswordError,
  PasswordCodec,
  PasswordCodecUnavailableError,
  type PasswordVerification,
} from '../application/password-codec.js';

const prefix = '$mb4$scrypt$v=1$N=32768,r=8,p=3$';
const scryptPattern =
  /^\$mb4\$scrypt\$v=1\$N=32768,r=8,p=3\$([A-Za-z0-9_-]{22})\$([A-Za-z0-9_-]{86})$/;
const bcryptPattern = /^\$2[aby]\$(0[4-9]|1[0-2])\$[./A-Za-z0-9]{53}$/;

interface ScryptCredential {
  readonly salt: Buffer;
  readonly key: Buffer;
}

function parseScrypt(encoded: string): ScryptCredential | null {
  const match = scryptPattern.exec(encoded);
  const saltText = match?.[1];
  const keyText = match?.[2];
  if (saltText === undefined || keyText === undefined || match?.[0] !== encoded) return null;
  const salt = Buffer.from(saltText, 'base64url');
  const key = Buffer.from(keyText, 'base64url');
  if (salt.toString('base64url') !== saltText || key.toString('base64url') !== keyText) return null;
  return { salt, key };
}

function validateNewPassword(password: string): void {
  if (typeof password !== 'string' || !password.isWellFormed() || password.includes('\0')) {
    throw new InvalidPasswordError();
  }
  const length = Buffer.byteLength(password, 'utf8');
  if (length < 12 || length > 4096) throw new InvalidPasswordError();
}

function requireActive(signal?: AbortSignal): void {
  if (signal?.aborted) throw new PasswordCodecUnavailableError();
}

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 }, (error, key) => {
      if (error) reject(new PasswordCodecUnavailableError());
      else resolve(key);
    });
  });
}

@Injectable()
export class PasswordCodecAdapter extends PasswordCodec {
  private active = 0;

  override supports(encoded: string): boolean {
    if (encoded.length > 160) return false;
    return parseScrypt(encoded) !== null || bcryptPattern.exec(encoded)?.[0] === encoded;
  }

  override async hash(password: string, signal?: AbortSignal): Promise<string> {
    validateNewPassword(password);
    return this.run(async () => {
      const salt = randomBytes(16);
      const key = await derive(password, salt);
      try {
        return prefix + salt.toString('base64url') + '$' + key.toString('base64url');
      } finally {
        key.fill(0);
      }
    }, signal);
  }

  override async verify(
    password: string,
    encoded: string,
    signal?: AbortSignal,
  ): Promise<PasswordVerification> {
    requireActive(signal);
    if (typeof password !== 'string') return 'mismatch';
    if (typeof encoded !== 'string' || encoded.length > 160) return 'unsupported';
    const credential = parseScrypt(encoded);
    if (credential !== null) {
      if (!password.isWellFormed()) return 'mismatch';
      return this.run(async () => {
        const key = await derive(password, credential.salt);
        try {
          return timingSafeEqual(key, credential.key) ? 'matched' : 'mismatch';
        } finally {
          key.fill(0);
          credential.key.fill(0);
        }
      }, signal);
    }
    if (bcryptPattern.exec(encoded)?.[0] !== encoded) return 'unsupported';
    const nul = password.indexOf('\0');
    const legacyPassword = nul < 0 ? password : password.slice(0, nul);
    return this.run(
      async () => ((await compare(legacyPassword, encoded)) ? 'matched' : 'mismatch'),
      signal,
    );
  }

  private async run<T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    requireActive(signal);
    if (this.active >= 2) throw new PasswordCodecUnavailableError();
    this.active += 1;
    try {
      const result = await operation();
      requireActive(signal);
      return result;
    } finally {
      // An aborted caller never releases capacity while its KDF is still running.
      this.active -= 1;
    }
  }
}
