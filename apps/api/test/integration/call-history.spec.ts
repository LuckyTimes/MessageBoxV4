import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

it('projects Telegram journal through authenticated HTTP on the migrated synthetic database', async () => {
  const probe = fileURLToPath(new URL('../fixtures/call-history-http.mjs', import.meta.url));
  const { stdout } = await promisify(execFile)(process.execPath, [probe], {
    timeout: 110_000,
    encoding: 'utf8',
  }).catch((error: unknown) => {
    if (error instanceof Error && 'stderr' in error && typeof error.stderr === 'string') {
      process.stderr.write(error.stderr);
    }
    if (error instanceof Error && 'stdout' in error && typeof error.stdout === 'string') {
      process.stdout.write(error.stdout);
    }
    throw error;
  });
  process.stdout.write(stdout);
  expect(stdout.match(/^PASS /gmu)).toHaveLength(9);
}, 120_000);
