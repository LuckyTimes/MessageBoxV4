import { afterAll, beforeAll, expect, it } from 'vitest';
import { z } from 'zod';
import { MessageBoxApiError } from '@app/contracts';
import {
  openContactsFinalCsrfFixture,
  type ContactsFinalCsrfFixture,
  type ContactCsrfScenario,
} from '../fixtures/contacts-final-csrf.js';

let fixture: ContactsFinalCsrfFixture;
beforeAll(async () => {
  fixture = await openContactsFinalCsrfFixture();
});
afterAll(async () => {
  await fixture.close();
});

function requireWindowTrace(): void {
  expect(fixture.events.map((v) => v.type)).toEqual([
    'ready',
    'armed',
    'http-correlation',
    'business-audit-complete',
    'consumer-csrf-complete',
    'runner-final-session-read',
    'controlled-admin-csrf-replaced',
    'released',
    'intent-finished',
  ]);
}

async function requireRestoredRetry(s: ContactCsrfScenario): Promise<void> {
  await fixture.replaceCsrf(s, true);
  const retry = await fixture.post(s);
  const raw = await retry.text();
  expect(retry.status).toBe(201);
  expect(raw).toMatch(/"phones":\[9223372036854775807\]/);
  const created = z
    .object({ id: z.uuid(), display_name: z.literal('Final CSRF contact') })
    .parse(JSON.parse(raw));
  const stored = await fixture.stored(s, created.id);
  expect(stored).toEqual({
    phones: '[9223372036854775807]',
    correlation: fixture.events.filter((v) => v.type === 'http-correlation').at(-1)?.correlationId,
  });
  expect(await fixture.counts(s)).toEqual({ subjects: 1, contacts: 1, audits: 1 });
}

it('rolls back a real contact when original CSRF changes during the final session await and accepts a fresh restored retry', async () => {
  const s = await fixture.seed();
  expect(await fixture.csrfWriteAllowed()).toBe(false);
  expect(await fixture.counts(s)).toEqual({ subjects: 0, contacts: 0, audits: 0 });
  await fixture.arm(s);
  const pending = fixture.post(s);
  let released = false;
  let paused = false;
  try {
    const business = await fixture.marker('business-audit-complete');
    expect(business).toMatchObject({ subjects: 1, contacts: 1, audits: 1 });
    await fixture.marker('consumer-csrf-complete');
    await fixture.marker('runner-final-session-read');
    paused = true;
    await fixture.replaceCsrf(s);
    await fixture.release();
    released = true;
    const response = await pending;
    expect(response.status).toBe(403);
    const body = MessageBoxApiError.parse(await response.json());
    expect(body.error).toMatchObject({
      code: 'ACCESS_DENIED',
      correlationId: business.correlationId,
    });
    expect(body.error.correlationId).not.toBe('untrusted-contact-correlation');
    await fixture.marker('intent-finished');
    requireWindowTrace();
    expect(await fixture.counts(s)).toEqual({ subjects: 0, contacts: 0, audits: 0 });
    await requireRestoredRetry(s);
  } finally {
    if (paused && !released) await fixture.release();
    await Promise.allSettled([pending]);
  }
});
