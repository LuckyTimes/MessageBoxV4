import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { z } from 'zod';
const partReceipt = z.object({
  status: z.literal('PASS'),
  synthetic: z.literal(true),
  productionComposition: z.literal(true),
  cases: z.array(z.object({ id: z.string(), status: z.literal('PASS') })).min(1),
  cleanup: z.literal('PASS'),
});
it('enforces dialog crypto, scoped recovery, native SQL faults and revocation through production HTTP', async () => {
  const script = new URL('../../../../.cache/messagebox-v4/mb4-083/http-db.mjs', import.meta.url);
  const modes = ['base', 'matrix'];
  await Promise.all(
    modes.map((mode) =>
      promisify(execFile)(process.execPath, [script.pathname, mode], { timeout: 110000 }),
    ),
  );
  const parts = await Promise.all(
    modes.map(async (mode) => {
      const file = new URL(
        '../../../../.cache/messagebox-v4/mb4-083/runtime-' + mode + '-latest.json',
        import.meta.url,
      );
      return partReceipt.parse(JSON.parse(await readFile(file, 'utf8')));
    }),
  );
  const cases = parts.flatMap((part) => part.cases);
  expect(cases.length).toBeGreaterThanOrEqual(60);
  expect(new Set(cases.map((entry) => entry.id)).size).toBe(cases.length);
  const result = {
    status: 'PASS',
    synthetic: true,
    productionComposition: true,
    cleanup: 'PASS',
    cases,
    partitions: modes,
  };
  const file = new URL(
    '../../../../.cache/messagebox-v4/mb4-083/runtime-latest.json',
    import.meta.url,
  );
  await writeFile(file, JSON.stringify(result, null, 2) + '\n');
}, 115000);

it('binds a verified frame launch reference without consuming the dialog code', async () => {
  const script = new URL(
    '../../../../.cache/messagebox-v4/MB4-083/trusted-dialog-launch-page-binding-20261128/binding-fixture.mjs',
    import.meta.url,
  );
  await promisify(execFile)(process.execPath, [script.pathname], { timeout: 110000 });
  const evidence = partReceipt.parse(
    JSON.parse(await readFile(new URL('./binding-outcomes.json', script), 'utf8')),
  );

  expect(evidence.cases.map(({ id }) => id)).toEqual([
    'exact-pair-repeat-legacy-and-exchange-with-current-snapshot',
    'reference-and-origin-from-current-owning-transaction',
    'absent-malformed-foreign-code-purpose-and-bearer-fail-closed',
    'expired-and-revoked-fail-closed-without-session',
    'validation-is-read-only-and-logs-omit-launch-bytes',
  ]);
}, 115000);
