import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { z } from 'zod';

const receipt = z.object({
  status: z.literal('PASS'),
  synthetic: z.literal(true),
  productionComposition: z.literal(true),
  cleanup: z.literal('PASS'),
  cases: z.array(z.object({ id: z.string(), status: z.literal('PASS') })),
});

it('validates the dialog launch for framing with current authority and without consumption', async () => {
  const script = new URL(
    '../../../../.cache/messagebox-v4/MB4-083/non-consuming-dialog-frame-validation-20261128/frame-validation.mjs',
    import.meta.url,
  );
  await promisify(execFile)(process.execPath, [script.pathname], { timeout: 110000 });
  const output = new URL('./frame-outcomes.json', script);
  const evidence = receipt.parse(JSON.parse(await readFile(output, 'utf8')));

  expect(evidence.cases.map(({ id }) => id)).toEqual([
    'fresh-GET-repeat-HEAD-exchange-once-with-zero-DML',
    'code-expiry-boundary-and-original-assertion-cap',
    'revoked-launch-denied-without-DML',
    'exact-persisted-origin-per-tenant-and-no-header-authority',
    'test-only-exact-dispatch-and-no-cabinet-fallback',
    'read-first-fences-concurrent-exchange',
    'exchange-first-fences-concurrent-read',
    'current-dialog-ACL-and-mapped-user-revision',
    'origin-removal-configuration-revision-and-current-mapping',
    'current-workspace-suspension',
  ]);
}, 115000);
