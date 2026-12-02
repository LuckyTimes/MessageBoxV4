import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { beforeAll, describe, expect, it } from 'vitest';
import { InvalidPasswordError } from '../application/password-codec.js';
import { PasswordCodecAdapter } from './password-codec.adapter.js';

const root = '/workspace';
const directory = root + '/.cache/messagebox-v4/MB4-025/bcrypt-oracle/php-bcrypt-native-2/';
const oracleText = readFileSync(directory + 'stdout.json', 'utf8');
const oracle = z
  .object({
    selected: z.literal(250),
    cases: z
      .array(
        z.object({
          id: z.string(),
          input: z.string(),
          encoded: z.string(),
          expectedAdapter: z.enum(['matched', 'mismatch', 'unsupported']),
        }),
      )
      .length(250),
    diagnostics: z
      .array(
        z.object({
          id: z.string(),
          input: z.string(),
          encoded: z.string(),
          native: z.boolean(),
        }),
      )
      .length(2),
  })
  .parse(JSON.parse(oracleText));
const summary = z
  .object({
    status: z.literal('NATIVE_REFERENCE_READY_NOT_ADAPTER_PASS'),
    drift: z.array(z.string()).length(0),
    sourceHashes: z.record(z.string(), z.string()),
  })
  .parse(JSON.parse(readFileSync(directory + 'summary.json', 'utf8')));
const sha256 = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex');

beforeAll(() => {
  expect(sha256(oracleText)).toBe(
    '9332d26ed47d0345d504f9a91256d9ad667006ccbbc386a78be22b077efe30c9',
  );
  for (const [path, expected] of Object.entries(summary.sourceHashes)) {
    expect(sha256(readFileSync(resolve(root, path))), path).toBe(expected);
  }
});

describe('Independent PHP8.5.12 bcrypt reference', () => {
  it.each(oracle.cases)('agrees with native result or storage rejection $id', async (item) => {
    const codec = new PasswordCodecAdapter();
    const original = item.encoded;

    expect(await codec.verify(item.input, original)).toBe(item.expectedAdapter);
    expect(item.encoded).toBe(original);
  });

  it.each(oracle.diagnostics)('classifies native NUL compatibility $id', async (item) => {
    expect(await new PasswordCodecAdapter().verify(item.input, item.encoded)).toBe(
      item.native ? 'matched' : 'mismatch',
    );
  });
});

describe('Native NUL termination stays confined to legacy bcrypt', () => {
  it('rejects a wrong legacy prefix even when the correct text follows NUL', async () => {
    const encoded = '$2a$10$abcdefghijklmnopqrstuuSBR2l5tE6Bq1mCPzwXwvdWdS4tc6EBK';
    expect(await new PasswordCodecAdapter().verify('wrong\0short', encoded)).toBe('mismatch');
  });
  it('still rejects NUL in a new credential', async () => {
    await expect(
      new PasswordCodecAdapter().hash('synthetic-password\0suffix'),
    ).rejects.toBeInstanceOf(InvalidPasswordError);
  });
  it('does not truncate a scrypt verification password at NUL', async () => {
    const codec = new PasswordCodecAdapter();
    const encoded = await codec.hash('synthetic-password-025');
    expect(await codec.verify('synthetic-password-025', encoded)).toBe('matched');
    expect(await codec.verify('synthetic-password-025\0suffix', encoded)).toBe('mismatch');
  });
});
