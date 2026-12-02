import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { z } from 'zod';

const root = new URL('../../../../', import.meta.url);
async function paths(directory: string): Promise<string[]> {
  const entries = await readdir(new URL(directory + '/', root), { withFileTypes: true });
  const result: string[] = [];
  for (const entry of entries) {
    const path = directory + '/' + entry.name;
    if (entry.isDirectory()) result.push(...(await paths(path)));
    else if (entry.isFile()) result.push(path);
  }
  return result.sort();
}
async function digest(path: string): Promise<string> {
  return createHash('sha256')
    .update(await readFile(new URL(path, root)))
    .digest('hex');
}
async function canonicalPaths(): Promise<string[]> {
  const fixturePath = '.cache/messagebox-v4/MB4-020/runtime-fixture.json';
  const fixture = z
    .object({
      generatedBatch: z.string().regex(/^[0-9_]+$/),
      generatedReceiptSha256: z.string().regex(/^[a-f0-9]{64}$/),
    })
    .parse(JSON.parse(await readFile(new URL(fixturePath, root), 'utf8')));
  const receiptPath =
    '.cache/messagebox-v4/MB4-020/generated-batch-' + fixture.generatedBatch + '.json';
  if ((await digest(receiptPath)) !== fixture.generatedReceiptSha256)
    throw new Error('Revision canonical receipt mismatch');
  const receipt = z
    .object({
      files: z.array(
        z.object({
          path: z.string().regex(/^apps\/api\/drizzle\/[a-zA-Z0-9_./-]+$/),
          sha256: z.string().regex(/^[a-f0-9]{64}$/),
        }),
      ),
    })
    .parse(JSON.parse(await readFile(new URL(receiptPath, root), 'utf8')));
  for (const file of receipt.files) {
    if (file.path.split('/').includes('..') || (await digest(file.path)) !== file.sha256)
      throw new Error('Revision canonical artifact mismatch');
  }
  return [fixturePath, receiptPath, ...receipt.files.map((file) => file.path)];
}
export async function administrationPins(): Promise<Readonly<Record<string, string>>> {
  const files = await canonicalPaths();
  files.push('scripts/database/security-inventory.json');
  for (const directory of [
    'apps/api/src',
    'apps/api/dist',
    'packages/contracts/src',
    'packages/contracts/dist',
    'apps/api/test/fixtures',
  ])
    files.push(...(await paths(directory)));
  files.push('apps/api/test/integration/provider-account-administration.spec.ts');
  files.push('apps/api/test/integration/provider-account-lifecycle.spec.ts');
  files.push('apps/api/test/integration/provider-account-administration-recovery.spec.ts');
  files.push('apps/api/test/integration/provider-account-lifecycle-recovery.spec.ts');
  files.push('apps/api/test/integration/provider-account-lifecycle-races.spec.ts');
  files.push('apps/api/test/integration/provider-account-initialization.spec.ts');
  const pins: Record<string, string> = {};
  for (const file of files.sort()) pins[file] = await digest(file);
  return Object.freeze(pins);
}
export async function recordAdministrationClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
): Promise<void> {
  let after: Readonly<Record<string, string>> = {};
  let pinFailure = false;
  try {
    after = await administrationPins();
  } catch {
    pinFailure = true;
  }
  const names = new Set([...Object.keys(before), ...Object.keys(after)]);
  const drift = [...names].filter((path) => before[path] !== after[path]);
  const directory = new URL(
    '.cache/messagebox-v4/MB4-045/finish-20261113/remaining/runtime/',
    root,
  );
  await mkdir(directory, { recursive: true });
  await writeFile(
    new URL('closure-' + randomUUID() + '.json', directory),
    JSON.stringify({ before, after, drift, pinFailure, observation }, null, 2) + '\n',
    { flag: 'wx', mode: 0o600 },
  );
  if (pinFailure || drift.length)
    throw new Error('Revision source/compiled/canonical closure drift');
}
