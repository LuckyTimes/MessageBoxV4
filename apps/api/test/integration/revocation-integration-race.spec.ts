import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openIntegrationRevocationFixture,
  type IntegrationRevocationFixture,
} from '../fixtures/revocation-integration.js';

let f: IntegrationRevocationFixture;
beforeAll(async () => {
  f = await openIntegrationRevocationFixture();
}, 30000);
afterAll(async () => {
  await f.close();
}, 30000);

it('linearizes the protected check before the actually blocked exclusive epoch change', async () => {
  expect(await f.race(await f.seed(), 'read')).toEqual({
    events: ['read', 'revoke'],
    statuses: ['fulfilled', 'fulfilled'],
  });
}, 30000);
it('denies the waiting check when the exclusive epoch change commits first', async () => {
  expect(await f.race(await f.seed(), 'revoke')).toEqual({
    events: ['revoke'],
    statuses: ['fulfilled', 'rejected'],
  });
}, 30000);
it('rejects a changed owner result after awaited local facts during capture', async () => {
  const s = await f.seed();
  f.owner.afterRead = () => {
    f.owner.replace(s.context, { scopeRevision: 1 });
  };
  await expect(f.capture(s)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect((await f.checkpoint(s, await f.capture(s))).integration.scopeRevision).toBe(1);
});
it('retires an in-flight continuation when owner facts change between the two checkpoints', async () => {
  const s = await f.seed(),
    old = await f.capture(s);
  f.owner.afterRead = () => {
    f.owner.replace(s.context, { mappingRevision: 1 });
  };
  await expect(f.checkpoint(s, old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  await f.change(s, { mappingRevision: 0 });
  await expect(f.checkpoint(s, old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('honors explicit retirement during an awaited checkpoint', async () => {
  const s = await f.seed(),
    old = await f.capture(s);
  f.owner.afterRead = () => {
    f.facade.retire(old);
  };
  await expect(f.checkpoint(s, old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
