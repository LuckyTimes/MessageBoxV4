import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { beforeAll, expect, it } from 'vitest';
import { z } from 'zod';

const stage = new URL(
  '../../../../.cache/messagebox-v4/MB4-051/max-adapter-stage-a-20261128/matrix.mjs',
  import.meta.url,
);
const execute = promisify(execFile);
const output = z.object({ stdout: z.string(), stderr: z.string() });
const receipt = z.object({ id: z.string() });
const expected = [
  ['MAX-A01', 'sends literal Unicode once through the owning worker and checks its text limit'],
  ['MAX-A02', 'conflicts on changed payload with the original key and no second native effect'],
  ['MAX-A03', 'projects the pinned D08 capabilities and keeps an outage unknown'],
  ['MAX-A04', 'fences stale, unresolved, ambiguous and foreign native targets'],
  ['MAX-A05', 'maps one prepared document or voice attachment and checks the common byte limits'],
  ['MAX-A06', 'leaves a lost MSG_SEND response unknown and preserves the archived attempt'],
  ['MAX-A12', 'uses the owning ingest cutoff, replay and commit-before-ACK for MAX messages'],
  ['MAX-A07', 'rejects another tenant, account, conversation, message and attempt'],
  ['MAX-A08', 'accepts an unambiguous own echo and rejects incomplete or unrelated evidence'],
  ['MAX-A09', 'keeps unknown keys on absent, failed and ambiguous owning lookups'],
  ['MAX-A10', 'reconciles the archived original key and CID after restart without another send'],
  ['MAX-A11', 'keeps fail-closed startup and refuses fallback or a raw receipt'],
] as const;
let measured: readonly string[] = [];

async function executePhase(phase: string): Promise<readonly string[]> {
  const { stdout } = await execute(process.execPath, [fileURLToPath(stage), phase], {
    timeout: 60000,
    maxBuffer: 1024 * 1024,
    encoding: 'utf8',
  }).catch((error: unknown) => {
    const parsed = output.safeParse(error);
    if (parsed.success) {
      process.stdout.write(parsed.data.stdout);
      process.stderr.write(parsed.data.stderr);
    }
    throw error;
  });
  process.stdout.write(stdout);
  return stdout
    .split('\n')
    .filter((line) => line.startsWith('MB4-051_CASE '))
    .map((line) => receipt.parse(JSON.parse(line.slice('MB4-051_CASE '.length))).id);
}

beforeAll(async () => {
  const initial = await executePhase('initial');
  const followup = await executePhase('followup');
  const noSource = await executePhase('no-source');
  measured = [...initial, ...followup, ...noSource];
  expect(measured).toEqual(expected.map(([id]) => id));
}, 180000);

it.each(expected)('%s %s', (id) => {
  expect(measured).toContain(id);
});
