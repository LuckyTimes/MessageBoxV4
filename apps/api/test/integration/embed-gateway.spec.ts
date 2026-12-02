import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { z } from 'zod';

const receipt = z.object({
  status: z.literal('PASS'),
  synthetic: z.literal(true),
  cleanup: z.literal('PASS'),
  cases: z.array(z.object({ id: z.string(), status: z.literal('PASS') })),
});

it('enforces exact dialog entry at the HTTPS gateway with the owning AppModule validator', async () => {
  const script = new URL(
    '../../../../.cache/messagebox-v4/MB4-084/dialog-entry-gateway-milestone-a-20261128/gateway.mjs',
    import.meta.url,
  );
  const execution = await promisify(execFile)(process.execPath, [script.pathname], {
    timeout: 90000,
  }).catch(() => null);
  const output = new URL('./gateway-outcomes.json', script);
  const evidence = receipt.parse(JSON.parse(await readFile(output, 'utf8')));

  expect(execution?.stderr).toBe('');
  expect(evidence.cases.map(({ id }) => id)).toEqual([
    'exact-method-path-and-one-code',
    'parallel-tenant-policies-and-context-stripping',
    'private-route-and-public-network',
    'upstream-fail-closed',
    'stock-exchange-once',
    'chromium-parent-boundary',
    'original-expiry',
    'owning-revocation',
    'credential-diagnostics',
  ]);
}, 95000);
