import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openProviderAccountResourceFixture,
  type ProviderAccountResourceFixture,
} from '../fixtures/provider-account-resource.js';
import { resourcePins, recordResourceClosure } from '../fixtures/provider-account-resource-closure.js';

let fixture: ProviderAccountResourceFixture;
let before: Readonly<Record<string, string>> = {};
beforeAll(async () => {
  before = await resourcePins();
  fixture = await openProviderAccountResourceFixture();
});
afterAll(async () => {
  let cleanup: Readonly<{ accounts: number; intents: number }> | null = null;
  try {
    if (typeof fixture !== 'undefined') cleanup = await fixture.close();
  } finally {
    await recordResourceClosure(before, {
      focus: 'P03', cleanup,
      tenantIds: typeof fixture === 'undefined' ? [] : fixture.knownTenants(),
      cleanupRows: typeof fixture === 'undefined' ? [] : fixture.cleanupRows,
    });
  }
  expect(cleanup).toEqual({ accounts: 0, intents: 0 });
});
it('P03 denies a real manager without widening account diagnostic authority', async () => {
  const s = await fixture.seed('manager');
  const admin = await fixture.controller(s);
  const a = await fixture.accounts.create(admin);
  await expect(fixture.read(s, a.id)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
