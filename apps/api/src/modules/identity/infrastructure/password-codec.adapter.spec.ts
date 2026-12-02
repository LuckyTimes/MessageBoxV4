import { scrypt } from 'node:crypto';
import { hash } from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import {
  InvalidPasswordError,
  PasswordCodecUnavailableError,
} from '../application/password-codec.js';
import { PasswordCodecAdapter } from './password-codec.adapter.js';

const password = 'synthetic-password-025';
const salt = Buffer.alloc(16, 7);

function referenceHash(): Promise<string> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 }, (error, key) => {
      if (error) reject(error);
      else
        resolve(
          '$mb4$scrypt$v=1$N=32768,r=8,p=3$' +
            salt.toString('base64url') +
            '$' +
            key.toString('base64url'),
        );
    });
  });
}

describe('Identity password codec', () => {
  it('creates salted versioned credentials and compares the exact password', async () => {
    const codec = new PasswordCodecAdapter();
    const first = await codec.hash(password);
    const second = await codec.hash(password);

    expect(first).not.toBe(second);
    expect(await codec.verify(password, first)).toBe('matched');
    expect(await codec.verify(password + ' ', first)).toBe('mismatch');
    expect(await codec.verify(password, await referenceHash())).toBe('matched');
  });

  it.each(['a'.repeat(11), 'a'.repeat(4097), 'long-password\0', 'long-password\ud800'])(
    'rejects invalid new credentials %#',
    async (input) => {
      await expect(new PasswordCodecAdapter().hash(input)).rejects.toBeInstanceOf(
        InvalidPasswordError,
      );
    },
  );

  it.each(['a'.repeat(12), 'я'.repeat(6), 'a'.repeat(4096)])(
    'accepts UTF8 boundary %#',
    async (input) => {
      const codec = new PasswordCodecAdapter();
      const encoded = await codec.hash(input);

      expect(await codec.verify(input, encoded)).toBe('matched');
    },
  );

  it('rejects noncanonical, changed-parameter and trailing-newline encodings before deriving', async () => {
    const codec = new PasswordCodecAdapter();
    const encoded = await referenceHash();

    expect(await codec.verify(password, encoded + '\n')).toBe('unsupported');
    expect(await codec.verify(password, encoded.replace('N=32768', 'N=16384'))).toBe('unsupported');
    expect(await codec.verify(password, encoded.replace('v=1', 'v=2'))).toBe('unsupported');
    expect(await codec.verify(password, encoded + '=')).toBe('unsupported');
    expect(
      await codec.verify(
        password,
        encoded.replace(salt.toString('base64url'), 'BwcHBwcHBwcHBwcHBwcHBx'),
      ),
    ).toBe('unsupported');
  });

  it('holds both active slots after abort until real KDF completion', async () => {
    const codec = new PasswordCodecAdapter();
    const abort = new AbortController();
    const first = codec.hash(password, abort.signal);
    const firstRejection = expect(first).rejects.toBeInstanceOf(PasswordCodecUnavailableError);
    const second = codec.hash(password);
    abort.abort();

    await expect(codec.hash(password)).rejects.toBeInstanceOf(PasswordCodecUnavailableError);
    await firstRejection;
    await second;
    await expect(codec.hash(password)).resolves.toMatch(/^\$mb4\$scrypt\$/);
  });

  it('does not admit an already aborted request', async () => {
    const abort = new AbortController();
    abort.abort();

    await expect(new PasswordCodecAdapter().hash(password, abort.signal)).rejects.toBeInstanceOf(
      PasswordCodecUnavailableError,
    );
  });

  it.each(['2a', '2b', '2y'])(
    'verifies legacy %s without imposing new password minimum',
    async (prefix) => {
      const encoded = (await hash('short', 4)).replace('$2b$', '$' + prefix + '$');
      const codec = new PasswordCodecAdapter();

      expect(await codec.verify('short', encoded)).toBe('matched');
      expect(await codec.verify('wrong', encoded)).toBe('mismatch');
      expect(await codec.verify('short', encoded + '\n')).toBe('unsupported');
    },
  );

  it('retains legacy 72-byte truncation without rehash or new 4096-byte limit', async () => {
    const prefix = 'a'.repeat(72);
    const encoded = await hash(prefix, 4);
    const codec = new PasswordCodecAdapter();

    expect(await codec.verify('a'.repeat(71), encoded)).toBe('mismatch');
    expect(await codec.verify(prefix + 'b', encoded)).toBe('matched');
    expect(await codec.verify('a'.repeat(4097), encoded)).toBe('matched');
    expect(encoded.startsWith('$2b$04$')).toBe(true);
  });

  it('retains legacy multibyte boundary crossing 72 UTF8 bytes', async () => {
    const original = 'a'.repeat(71) + 'я';
    const encoded = await hash(original, 4);

    expect(await new PasswordCodecAdapter().verify(original + 'suffix', encoded)).toBe('matched');
  });

  it('distinguishes unsupported stored formats from password mismatch', async () => {
    const encoded = await hash('short', 4);
    const codec = new PasswordCodecAdapter();

    expect(await codec.verify('short', encoded.replace('$04$', '$13$'))).toBe('unsupported');
    expect(await codec.verify('short', '$argon2id$unknown')).toBe('unsupported');
  });
  it('passes legacy input unchanged without applying new credential Unicode validation', async () => {
    const legacyInput = 'legacy-synthetic-password' + String.fromCharCode(0xd800);
    const encoded = await hash(legacyInput, 4);

    expect(await new PasswordCodecAdapter().verify(legacyInput, encoded)).toBe('matched');
    await expect(new PasswordCodecAdapter().hash(legacyInput)).rejects.toBeInstanceOf(
      InvalidPasswordError,
    );
  });
  it('does not alias malformed Unicode to a new scrypt replacement-character password', async () => {
    const codec = new PasswordCodecAdapter();
    const encoded = await codec.hash('synthetic-password' + String.fromCharCode(0xfffd));

    expect(await codec.verify('synthetic-password' + String.fromCharCode(0xd800), encoded)).toBe(
      'mismatch',
    );
  });
});
