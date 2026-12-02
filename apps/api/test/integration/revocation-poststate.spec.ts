import { it } from 'vitest';
import { runFaultCase } from '../fixtures/revocation-faults.js';

it('rolls back real poststate SQL error500 and commits one unarmed retry', async () => {
  await runFaultCase('poststate');
}, 10000);
