import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { z } from 'zod';
const root = new URL('../../../../', import.meta.url);
const evidence = new URL('.cache/messagebox-v4/MB4-037/', root);
const receipts = [
  'source-A-quality-receipt.json',
  'B10-M4-final-source-quality-receipt.json',
  'C10-P3-mutation-scope-corrected-receipt.json',
];
const extras = [
  'apps/api/src/app.module.ts',
  'apps/api/src/modules/audit/domain/audit-event.ts',
  'apps/api/src/modules/audit/application/audit.facade.ts',
  'apps/api/src/modules/audit/application/record-event.ts',
  'apps/api/src/modules/audit/infrastructure/persistence/drizzle-audit.repository.ts',
  'apps/api/src/modules/audit/infrastructure/persistence/audit-event.mapper.ts',
  'apps/api/src/modules/identity/application/local-auth.facade.ts',
  'apps/api/src/modules/identity/infrastructure/local-mutation-session.adapter.ts',
  'apps/api/src/modules/identity/application/local-mutation-session.facade.ts',
  'apps/api/src/modules/access/infrastructure/access-read-plan.adapter.ts',
  'apps/api/src/modules/access/infrastructure/current-read-access-facts.ts',
  'apps/api/src/platform/database/transaction-runner.ts',
  'apps/api/src/platform/database/transaction-runner.adapter.ts',
  'apps/api/src/platform/database/transaction.ts',
  'apps/api/src/platform/database/tenant-admission.ts',
  'apps/api/src/modules/identity/index.ts',
  'apps/api/src/modules/identity/identity.module.ts',
  'apps/api/src/modules/access/index.ts',
  'apps/api/src/modules/access/access.module.ts',
  'apps/api/src/modules/media/index.ts',
  'apps/api/src/modules/media/media.module.ts',
  'apps/api/test/fixtures/session-http-hooks.mjs',
  'apps/api/test/fixtures/session-close-fault.mjs',
  'apps/api/test/fixtures/transfer-session-hook-bridge.mjs',
  'apps/api/test/fixtures/dialog-attachment-owner-child.mjs',
  'apps/api/test/fixtures/user-group-policy-http-hooks.mjs',
  'apps/api/dist/app.module.js',
  'apps/api/test/fixtures/user-group-policy-http.ts',
  'apps/api/test/fixtures/user-group-policy-http-child.mjs',
  'apps/api/test/fixtures/user-policy-runtime-admission.mjs',
  'apps/api/test/fixtures/user-policy-http-events.ts',
  'apps/api/test/fixtures/user-policy-http-close.ts',
  'apps/api/test/fixtures/user-policy-http-response.ts',
  'apps/api/test/fixtures/user-group-policy.ts',
  'apps/api/test/fixtures/user-group-policy-state.ts',
  'apps/api/test/fixtures/access.ts',
  'apps/api/test/fixtures/database.ts',
  '.cache/messagebox-v4/MB4-020/runtime-fixture.json',
  '.cache/messagebox-v4/MB4-020/generated-batch-037_001.json',
  '.cache/messagebox-v4/MB4-020/migration-verification-037_001.json',
  'scripts/database/security-inventory.json',
];
const receiptSchema = z.object({ pins: z.array(z.object({ path: z.string() })) });
function addReceiptPins(files: Set<string>, pins: readonly Readonly<{ path: string }>[]): void {
  for (const pin of pins) {
    const path = pin.path.replace(/^prog\//, '');
    if (!path.startsWith('apps/') && !path.startsWith('packages/')) continue;
    files.add(path);
    if (path.startsWith('apps/api/src/') && !path.endsWith('.spec.ts') && !path.endsWith('.d.ts'))
      files.add(path.replace('/src/', '/dist/').replace(/\.ts$/, '.js'));
    if (path.startsWith('packages/contracts/src/') && !path.endsWith('.spec.ts'))
      files.add(path.replace('/src/', '/dist/').replace(/\.ts$/, '.js'));
  }
}
export async function bindingPins(): Promise<Readonly<Record<string, string>>> {
  const files = new Set(extras);
  addReceiptPins(
    files,
    extras.map((path) => ({ path })),
  );
  for (const name of receipts) {
    const receipt = receiptSchema.parse(
      JSON.parse(await readFile(new URL(name, evidence), 'utf8')),
    );
    addReceiptPins(files, receipt.pins);
  }
  const own = z
    .array(z.string())
    .parse(JSON.parse(await readFile(new URL('E10-paths.json', evidence), 'utf8')));
  for (const path of own) files.add(path);
  const additional = z
    .array(z.string())
    .parse(JSON.parse(await readFile(new URL('F10-paths.json', evidence), 'utf8')));
  for (const path of additional) files.add(path);
  const remaining = z
    .array(z.string())
    .parse(JSON.parse(await readFile(new URL('G8-paths.json', evidence), 'utf8')));
  for (const path of remaining) files.add(path);
  const generated = z
    .object({ files: z.array(z.object({ path: z.string() })) })
    .parse(
      JSON.parse(
        await readFile(
          new URL('.cache/messagebox-v4/MB4-020/generated-batch-037_001.json', root),
          'utf8',
        ),
      ),
    );
  for (const pin of generated.files) files.add(pin.path);
  const pins: Record<string, string> = {};
  for (const path of [...files].sort())
    pins[path] = createHash('sha256')
      .update(await readFile(new URL(path, root)))
      .digest('hex');
  return Object.freeze(pins);
}
export async function recordBindingClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
): Promise<void> {
  const after = await bindingPins();
  const drift = Object.keys(before).filter((path) => before[path] !== after[path]);
  const dir = new URL('runtime/', evidence);
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', dir),
    JSON.stringify({ before, after, drift, observation }, null, 2) + '\n',
    { flag: 'wx' },
  );
  if (drift.length) throw new Error('Own binding source/compiled/generated closure drift');
}
