import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { z } from 'zod';

const root = new URL('../../../../', import.meta.url);
const evidence = new URL('.cache/messagebox-v4/MB4-048/maximum-page-20261127/', root);
const admissionSha256 = '186e4849527dedc9be20b55a9080cd0a506c4e35a99fb77f6cf31a898b4bcdcc';
const caseNames = z.array(z.string()).length(52);
const receiptSchema = z.object({
  generation: z.literal('mb4-048-20261127-maximum-page'),
  runnerSha256: z.string().regex(/^[a-f0-9]{64}$/u),
  cases: caseNames,
});
const childOutput = z.object({ stdout: z.string(), stderr: z.string() });
const execute = promisify(execFile);

async function readPinned(url: URL, expected: string, label: string): Promise<string> {
  const bytes = await readFile(url);
  expect(createHash('sha256').update(bytes).digest('hex'), label).toBe(expected);
  return bytes.toString('utf8');
}

async function executeMatrix(runner: URL): Promise<string[]> {
  const child = await execute(
    process.execPath,
    [fileURLToPath(runner), 'matrix', admissionSha256],
    { cwd: fileURLToPath(root), timeout: 100_000, maxBuffer: 1024 * 1024, encoding: 'utf8' },
  ).catch((error: unknown) => {
    const output = childOutput.safeParse(error);
    if (output.success) {
      process.stdout.write(output.data.stdout);
      process.stderr.write(output.data.stderr);
    }
    throw error;
  });
  process.stdout.write(child.stdout);
  const finalLine = child.stdout.trimEnd().split('\n').at(-1);
  return caseNames.parse(JSON.parse(finalLine ?? 'null'));
}

it('persists admitted inbound events through actual compiled HTTP/PG before ACK and reconciles replay', async () => {
  const rawReceipt = await readPinned(
    new URL('admission.json', evidence),
    admissionSha256,
    'Unapproved MB4-048 receipt',
  );
  const receipt = receiptSchema.parse(JSON.parse(rawReceipt));
  const runner = new URL('run.mjs', evidence);
  await readPinned(runner, receipt.runnerSha256, 'Unapproved MB4-048 runner');
  expect(await executeMatrix(runner)).toEqual(receipt.cases);
}, 120_000);
