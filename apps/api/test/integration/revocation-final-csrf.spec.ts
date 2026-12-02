import { it } from 'vitest';
import { runFaultCase } from '../fixtures/revocation-faults.js';

it('rejects real privileged CSRF corruption at shared name-only final receipt without runtime privilege', async () => {
  await runFaultCase('final-csrf');
}, 10000);
