import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { z } from 'zod';
export async function deliveryPins(): Promise<Readonly<Record<string, string>>> {
  const root = new URL('../../../../', import.meta.url),
    paths = new Set<string>();
  for (const directory of [
    'apps/api/src',
    'apps/api/dist',
    'packages/contracts/src',
    'packages/contracts/dist',
  ]) {
    for (const entry of await readdir(new URL(directory + '/', root), { recursive: true }))
      if (/\.(?:ts|js)$/u.test(entry)) paths.add(directory + '/' + entry);
  }
  const receiptPath = '.cache/messagebox-v4/MB4-020/generated-batch-041_001.json';
  paths.add(receiptPath);
  paths.add('.cache/messagebox-v4/MB4-020/runtime-fixture.json');
  const receipt = z
    .object({ files: z.array(z.object({ path: z.string() })) })
    .parse(JSON.parse(await readFile(new URL(receiptPath, root), 'utf8')));
  for (const file of receipt.files) paths.add(file.path);
  const pins: Record<string, string> = {};
  for (const path of [...paths].sort())
    pins[path] = createHash('sha256')
      .update(await readFile(new URL(path, root)))
      .digest('hex');
  if (
    pins[receiptPath] !== '7851329f83f9956ab24eebb1591b814754ae16dd7f728a8d99ff32b49a5de9ce' ||
    pins['.cache/messagebox-v4/MB4-020/runtime-fixture.json'] !==
      '10bb25f3ab8187763cd8f3133a164401f5a3618cc18f174bdbd59db609a91270'
  )
    throw new Error('Delivery canonical drift');
  return Object.freeze(pins);
}
