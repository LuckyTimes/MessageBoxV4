import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
const receipt = z.strictObject({
  status: z.literal('PASS'),
  compiledProductionRoot: z.literal(true),
  generatedBatch: z.literal('081_001'),
  cases: z.array(z.strictObject({ id: z.string(), status: z.literal('PASS') })).min(40),
  downstream: z.literal('NOT_RUN_082_083_088_090'),
});
describe('MB4-081 production HTTP and generated PostgreSQL', () => {
  it('enforces CRUD, secret-once, mapping, authority, CAS, rollback, audit and T10 races', async () => {
    const script = new URL('../../../../.cache/messagebox-v4/mb4-081/http-db.mjs', import.meta.url);
    await promisify(execFile)(process.execPath, [script.pathname], { timeout: 110000 });
    const file = new URL(
      '../../../../.cache/messagebox-v4/mb4-081/http-db-result.json',
      import.meta.url,
    );
    const result = receipt.parse(JSON.parse(await readFile(file, 'utf8')));
    expect(result.cases.length).toBeGreaterThanOrEqual(40);
  }, 115000);
});
