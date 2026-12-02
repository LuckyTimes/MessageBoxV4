import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { z } from 'zod';

const receipt = z.object({
  status: z.literal('PASS'),
  synthetic: z.literal(true),
  productionComposition: z.literal(true),
  batch: z.literal('062_001'),
  cleanup: z.literal('PASS'),
  cases: z.array(z.object({ id: z.string(), status: z.literal('PASS'), dml: z.literal(0) })),
});

it('validates a cabinet launch for framing under current authority without consuming the code', async () => {
  const script = new URL(
    '../../../../.cache/messagebox-v4/MB4-082/non-consuming-cabinet-frame-validation-20261128/frame-validation.mjs',
    import.meta.url,
  );
  await promisify(execFile)(process.execPath, [script.pathname], { timeout: 110000 });
  const output = new URL('./frame-outcomes.json', script);
  const evidence = receipt.parse(JSON.parse(await readFile(output, 'utf8')));

  expect(evidence.cases.map(({ id }) => id)).toEqual([
    'fresh-repeat-and-single-exchange',
    'persisted-origin-and-purpose-isolation',
    'private-validator-has-no-public-route',
    'read-first-fences-exchange',
    'exchange-first-fences-read',
    'backchannel-revoke-invalidates-code',
    'rotation-invalidates-code',
    'mapping-disable-and-reenable',
    'current-actor-and-workspace',
    'original-hard-expiries',
  ]);
}, 115000);
