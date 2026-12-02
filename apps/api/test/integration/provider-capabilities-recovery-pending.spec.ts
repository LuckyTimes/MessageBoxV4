import { writeFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { MessageBoxProviderCapabilitiesResponse } from '@app/contracts';
import { ProviderAccountUnavailableError } from '../../src/modules/connections/domain/provider-accounts.js';
import {
  openProviderContractHttpFixture,
  type HttpAccount,
  type ProviderContractHttpFixture,
} from '../fixtures/provider-contract-http.js';

const timing: { phase: string; event: string; elapsedMs: number }[] = [];
let activePhases = 0;
let completedStep = 0;
const timingStart = performance.now();
async function timed<T>(phase: string, work: () => Promise<T>): Promise<T> {
  activePhases += 1;
  timing.push({ phase, event: 'start', elapsedMs: performance.now() - timingStart });
  try {
    return await work();
  } finally {
    activePhases -= 1;
    timing.push({ phase, event: 'end', elapsedMs: performance.now() - timingStart });
  }
}
afterAll(() => {
  writeFileSync(
    '.cache/messagebox-v4/MB4-044/finish-20261113/P3/recovery003-timing.json',
    JSON.stringify(timing),
    { mode: 0o600, flag: 'wx' },
  );
});

let fixture: ProviderContractHttpFixture | undefined;
function current(): ProviderContractHttpFixture {
  if (!fixture) throw new Error('HTTP fixture missing');
  return fixture;
}
beforeAll(async () => {
  fixture = await openProviderContractHttpFixture('http');
});
beforeAll(async () => {
  await current().startNative();
});
beforeAll(async () => {
  await current().startApplication();
});
beforeAll(async () => {
  await current().listenApplication();
});
afterAll(async () => {
  try {
    expect(activePhases).toBe(0);
  } finally {
    await fixture?.closeApplication();
  }
});
afterAll(async () => {
  if (!fixture) return;
  await current().closeData();
  expect(current().resources.cleanupRows).toHaveLength(16);
  expect(current().resources.cleanupRows.every((row) => row.rows === 0)).toBe(true);
  expect(current().methods.every((method) => method === 'GET')).toBe(true);
});
async function dto(response: Response): Promise<MessageBoxProviderCapabilitiesResponse> {
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const body: unknown = await response.json();
  return MessageBoxProviderCapabilitiesResponse.parse(body);
}
async function captured(account: HttpAccount) {
  const previous = await current().rootRun(account, (scope, proof) =>
    timed('open', () => current().capabilities.open(scope, proof, account.account.id)),
  );
  const before = current().methods.length;
  const observation = await timed('observe', () =>
    current().capabilities.observe(previous, new AbortController().signal),
  );
  expect(current().methods.length).toBe(before + 1);
  return { previous, observation };
}
async function publish(account: HttpAccount, record: { previous: object; observation: object }) {
  return current().rootRun(account, async (scope, proof) => {
    const fresh = await timed('refreshA', () =>
      current().capabilities.refresh(scope, proof, record.previous),
    );
    return timed('projectA', () =>
      current().capabilities.project(scope, fresh, record.observation),
    );
  });
}

let outageA: HttpAccount;
let outageB: HttpAccount;
let pairB: HttpAccount;
beforeAll(async () => {
  outageA = await current().seed('telegram');
});
beforeAll(async () => {
  outageB = await current().seed('max');
});
beforeAll(async () => {
  pairB = await current().seed('max');
});

let pairA: HttpAccount;
let first: Awaited<ReturnType<typeof captured>> | undefined;
let second: Awaited<ReturnType<typeof captured>> | undefined;
beforeAll(async () => {
  pairA = await current().seed();
});
afterEach(() => {
  expect(activePhases).toBe(0);
});
function predecessor(step: number): void {
  expect(activePhases).toBe(0);
  expect(completedStep).toBe(step - 1);
}
it('P3-H09.1 provider A outage is explicitly unavailable', async () => {
  predecessor(1);
  current().modes.set(outageA.account.id, 'outage');
  expect(
    (await dto(await timed('H09.outage', () => current().request(outageA)))).availability,
  ).toBe('provider_unavailable');
  completedStep = 1;
});
it('P3-H09.2 provider B remains healthy during A outage', async () => {
  predecessor(2);
  expect(
    (await dto(await timed('H09.healthyB', () => current().request(outageB)))).observation,
  ).toBe('observed');
  completedStep = 2;
});
it('P3-H09.3 provider A recovers with a fresh observed result', async () => {
  predecessor(3);
  current().modes.set(outageA.account.id, 'ok');
  expect(
    (await dto(await timed('H09.recovery', () => current().request(outageA)))).observation,
  ).toBe('observed');
  completedStep = 3;
});
it('P3-A04.1 captures genuine account A observation', async () => {
  predecessor(4);
  first = await timed('A04.captureA', () => captured(pairA));
  completedStep = 4;
});
it('P3-A04.2 captures genuine account B observation', async () => {
  predecessor(5);
  second = await timed('A04.captureB', () => captured(pairB));
  completedStep = 5;
});
it('P3-A04.3 rejects cross-account token and proves original B pair in same scope', async () => {
  predecessor(6);
  const a = first;
  const b = second;
  if (!a || !b) throw new Error('Missing completed predecessor observation');
  await current().rootRun(pairB, async (scope, proof) => {
    const fresh = await timed('refreshB', () =>
      current().capabilities.refresh(scope, proof, b.previous),
    );
    await expect(
      timed('projectCross', () => current().capabilities.project(scope, fresh, a.observation)),
    ).rejects.toBeInstanceOf(ProviderAccountUnavailableError);
    expect(
      (await timed('projectB', () => current().capabilities.project(scope, fresh, b.observation)))
        .accountId,
    ).toBe(pairB.account.id);
  });
  completedStep = 6;
});
it('P3-A04.4 proves original A pair remains valid', async () => {
  predecessor(7);
  if (!first) throw new Error('Missing completed predecessor observation');
  const record = first;
  expect((await timed('A04.publishA', () => publish(pairA, record))).accountId).toBe(
    pairA.account.id,
  );
  completedStep = 7;
});
