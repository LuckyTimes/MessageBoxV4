import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { admittedPolicyReceipt as canonical } from './voice-preparation-admission.mjs';
export async function admittedPolicyReceipt() {
  const root = new URL('../../../../', import.meta.url);
  const evidence = JSON.parse(
    await readFile(
      new URL('.cache/messagebox-v4/MB4-060/atomic-consumer-r3/runtime-pins.json', root),
      'utf8',
    ),
  );
  for (const [path, sha256] of Object.entries(evidence)) {
    if (
      createHash('sha256')
        .update(await readFile(new URL(path, root)))
        .digest('hex') !== sha256
    )
      throw new Error('R3 actual source/compiled/fixture pin mismatch');
  }
  return canonical();
}
