import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import {
  openSelfRaceFixture,
  holdRaceWrite,
  raceLogout,
  workspaceRaceState,
  type SelfRaceFixture,
} from '../fixtures/membership-self-mutation-race.js';
import {
  compiledSelfClosure,
  updateSelf,
  persistedSelf,
} from '../fixtures/membership-self-mutation.js';
let fixture: SelfRaceFixture;
let before: Record<string, string>;
const closureRoot = '.cache/messagebox-v4/MB4-025/race-compiled-' + randomUUID();
beforeAll(async () => {
  await mkdir(closureRoot);
  before = await raceClosure();
  await writeFile(closureRoot + '/before.json', JSON.stringify(before));
  fixture = await openSelfRaceFixture();
});
afterAll(async () => {
  await fixture.close();
  const after = await raceClosure();
  await writeFile(closureRoot + '/after.json', JSON.stringify(after));
  expect(after).toEqual(before);
});
it('commits self password before an actual waiting logout without a second credential effect', async () => {
  const s = await fixture.membership.seed();
  const barrier = await holdRaceWrite(fixture, s, 'password');
  const changing = updateSelf(fixture.membership, s, { password: 'ordered-self-password-first' });
  let logout: Promise<Response> | undefined;
  try {
    const owner = await barrier.entered();
    logout = raceLogout(fixture, s);
    await barrier.contender(owner);
    expect(await persistedSelf(fixture.membership, s)).toMatchObject({
      config: '1',
      revoked: false,
    });
    await barrier.release();
    expect((await changing).status).toBe(200);
    const response = await logout;
    expect(response.status).toBe(401);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('SESSION_UNAVAILABLE');
    expect(await persistedSelf(fixture.membership, s)).toMatchObject({
      config: '2',
      credential: '2',
      auth: '2',
      sessionVersion: '2',
      revoked: true,
      intents: 1,
      audit: 1,
    });
  } finally {
    await barrier.close([changing, ...(logout ? [logout] : [])]);
  }
});
it('rejects self password after an actual logout wins the tenant authority fence', async () => {
  const s = await fixture.membership.seed();
  const barrier = await holdRaceWrite(fixture, s, 'logout');
  const logout = raceLogout(fixture, s);
  let changing: Promise<Response> | undefined;
  try {
    const owner = await barrier.entered();
    changing = updateSelf(fixture.membership, s, { password: 'denied-after-logout-password' });
    await barrier.contender(owner);
    await barrier.release();
    expect((await logout).status).toBe(200);
    const response = await changing;
    expect(response.status).toBe(401);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('SESSION_UNAVAILABLE');
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await persistedSelf(fixture.membership, s)).toMatchObject({
      config: '1',
      credential: '1',
      auth: '1',
      revoked: true,
      sessionVersion: '2',
      intents: 0,
      audit: 0,
    });
  } finally {
    await barrier.close([logout, ...(changing ? [changing] : [])]);
  }
});
it('commits self password before a real platform suspension queued behind its fence', async () => {
  const s = await fixture.membership.seed();
  const barrier = await holdRaceWrite(fixture, s, 'password');
  const changing = updateSelf(fixture.membership, s, { password: 'self-before-suspend-password' });
  let suspending: Promise<Response> | undefined;
  let observed: Promise<string | undefined> | undefined;
  try {
    const owner = await barrier.entered();
    await fixture.lifecycle.arm(s.tenantId, 'barrier');
    observed = fixture.lifecycle.blocked();
    suspending = fixture.lifecycle.change(fixture.platform, s.tenantId, 1);
    await observed;
    await barrier.contender(owner);
    expect(await workspaceRaceState(fixture, s)).toMatchObject({ state: 'active', version: '1' });
    await barrier.release();
    expect((await changing).status).toBe(200);
    expect((await suspending).status).toBe(200);
    expect(await workspaceRaceState(fixture, s)).toEqual({
      id: s.tenantId,
      state: 'suspended',
      version: '2',
      audits: 1,
    });
    expect(await persistedSelf(fixture.membership, s)).toMatchObject({
      config: '2',
      credential: '2',
      auth: '2',
      revoked: true,
      intents: 1,
      audit: 1,
    });
  } finally {
    await barrier.close([
      changing,
      ...(suspending ? [suspending] : []),
      ...(observed ? [observed] : []),
    ]);
  }
});
it('rolls back self password after a real platform suspension wins the authority fence', async () => {
  const s = await fixture.membership.seed();
  const barrier = await holdRaceWrite(fixture, s, 'suspend');
  const suspending = fixture.lifecycle.change(fixture.platform, s.tenantId, 1);
  let changing: Promise<Response> | undefined;
  try {
    const owner = await barrier.entered();
    changing = updateSelf(fixture.membership, s, { password: 'denied-after-suspend-password' });
    await barrier.contender(owner);
    await barrier.release();
    expect((await suspending).status).toBe(200);
    const response = await changing;
    expect(response.status).toBe(404);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('RESOURCE_UNAVAILABLE');
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await persistedSelf(fixture.membership, s)).toMatchObject({
      config: '1',
      credential: '1',
      auth: '1',
      revoked: false,
      sessionVersion: '1',
      intents: 0,
      audit: 0,
    });
    expect(await workspaceRaceState(fixture, s)).toEqual({
      id: s.tenantId,
      state: 'suspended',
      version: '2',
      audits: 1,
    });
  } finally {
    await barrier.close([suspending, ...(changing ? [changing] : [])]);
  }
});

async function raceClosure(): Promise<Record<string, string>> {
  const closure = await compiledSelfClosure();
  const path = 'apps/api/test/integration/membership-self-mutation-race.spec.ts';
  closure[path] = createHash('sha256')
    .update(await readFile(path))
    .digest('hex');
  return closure;
}
