import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { z } from 'zod';

export const authArtifactRoot = new URL(
  '../../../../.cache/messagebox-v4/MB4-046/current-execution/',
  import.meta.url,
).pathname;
export const authProjectRoot = new URL('../../../../', import.meta.url).pathname;
export async function authPins(): Promise<Readonly<Record<string, string>>> {
  const paths = z
    .array(z.string())
    .parse(JSON.parse(await readFile(authArtifactRoot + 'source-paths.json', 'utf8')));
  const compiled = paths
    .filter((path) => path.startsWith('apps/api/src/'))
    .map((path) => path.replace('/src/', '/dist/').replace(/\.ts$/, '.js'));
  const fixtures = [
    'provider-auth.ts',
    'provider-auth-private.ts',
    'provider-auth-closure.ts',
    'provider-auth-cases.ts',
    'provider-auth-child.mjs',
  ];
  const all = [
    ...paths,
    ...compiled,
    ...fixtures.map((name) => 'apps/api/test/fixtures/' + name),
    'apps/api/test/integration/provider-auth.spec.ts',
    'scripts/database/security-inventory.json',
    '.cache/messagebox-v4/MB4-020/generated-batch-046_001.json',
    '.cache/messagebox-v4/MB4-020/migration-verification-046_001.json',
    '.cache/messagebox-v4/MB4-020/runtime-fixture.json',
  ];
  for (const directory of [
    'apps/api/src',
    'apps/api/dist',
    'packages/contracts/src',
    'packages/contracts/dist',
  ]) {
    const entries = await readdir(resolve(authProjectRoot, directory), {
      recursive: true,
      withFileTypes: true,
    });
    for (const entry of entries) {
      if (entry.isFile())
        all.push(relative(authProjectRoot, resolve(entry.parentPath, entry.name)));
    }
  }
  all.sort();
  const result: Record<string, string> = {};
  for (const path of all)
    result[path] = createHash('sha256')
      .update(await readFile(resolve(authProjectRoot, path)))
      .digest('hex');
  return Object.freeze(result);
}
export async function saveAuthArtifact(name: string, value: unknown): Promise<void> {
  await writeFile(authArtifactRoot + name, JSON.stringify(value, null, 2) + '\n', {
    flag: 'wx',
    mode: 0o600,
  });
}
export async function privateFiles(root: string): Promise<readonly string[]> {
  const names = await readdir(root, { recursive: true, withFileTypes: true });
  return names
    .filter((entry) => entry.isFile())
    .map((entry) => resolve(entry.parentPath, entry.name));
}
