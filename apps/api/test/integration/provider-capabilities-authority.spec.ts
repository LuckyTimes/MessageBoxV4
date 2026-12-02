import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { ProviderAccountUnavailableError } from '../../src/modules/connections/domain/provider-accounts.js';
import {
  openProviderContractHttpFixture,
  type HttpAccount,
  type ProviderContractHttpFixture,
} from '../fixtures/provider-contract-http.js';

vi.setConfig({ testTimeout: 20_000 });

let fixture: ProviderContractHttpFixture | undefined;
function current(): ProviderContractHttpFixture {
  if (!fixture) throw new Error('HTTP fixture missing');
  return fixture;
}
beforeAll(async () => {
  fixture = await openProviderContractHttpFixture('authority');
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
  await fixture?.closeApplication();
});
afterAll(async () => {
  if (!fixture) return;
  await current().closeData();
  expect(current().resources.cleanupRows).toHaveLength(17);
  expect(current().resources.cleanupRows).toContainEqual({
    table: 'workspaces.workspaces',
    rows: 0,
  });
  expect(current().resources.cleanupRows.every((row) => row.rows === 0)).toBe(true);
});
async function captured(account: HttpAccount) {
  const previous = await current().rootRun(account, (scope, proof) =>
    current().capabilities.open(scope, proof, account.account.id),
  );
  const before = current().methods.length;
  const observation = await current().capabilities.observe(previous, new AbortController().signal);
  expect(current().methods.length).toBe(before + 1);
  return { previous, observation };
}
async function publish(account: HttpAccount, record: { previous: object; observation: object }) {
  return current().rootRun(account, async (scope, proof) => {
    const fresh = await current().capabilities.refresh(scope, proof, record.previous);
    return current().capabilities.project(scope, fresh, record.observation);
  });
}
it('P3-A01 actual RootApp paired genuine admission and observation project successfully', async () => {
  const account = await current().seed();
  const record = await captured(account);
  const result = await publish(account, record);
  expect(result.accountId).toBe(account.account.id);
  expect(result.observation).toBe('observed');
});
it('P3-A02 copied prior handle denies native read while its genuine pair succeeds', async () => {
  const account = await current().seed();
  const previous = await current().rootRun(account, (scope, proof) =>
    current().capabilities.open(scope, proof, account.account.id),
  );
  const before = current().methods.length;
  await expect(
    current().capabilities.observe({ ...previous }, new AbortController().signal),
  ).rejects.toBeInstanceOf(ProviderAccountUnavailableError);
  expect(current().methods.length).toBe(before);
  const observation = await current().capabilities.observe(previous, new AbortController().signal);
  expect((await publish(account, { previous, observation })).accountId).toBe(account.account.id);
});
it('P3-A03 copied observation denies on same genuine fresh scope and original token succeeds', async () => {
  const account = await current().seed();
  const record = await captured(account);
  await current().rootRun(account, async (scope, proof) => {
    const fresh = await current().capabilities.refresh(scope, proof, record.previous);
    await expect(
      current().capabilities.project(scope, fresh, { ...record.observation }),
    ).rejects.toBeInstanceOf(ProviderAccountUnavailableError);
    expect((await current().capabilities.project(scope, fresh, record.observation)).accountId).toBe(
      account.account.id,
    );
  });
});
it('P3-A05 closed fresh scope cannot publish and a newly admitted scope succeeds', async () => {
  const account = await current().seed();
  const record = await captured(account);
  const closed = await current().rootRun(account, (scope, proof) =>
    current().capabilities.refresh(scope, proof, record.previous),
  );
  await current().rootRun(account, async (scope) => {
    await expect(
      current().capabilities.project(scope, closed, record.observation),
    ).rejects.toBeInstanceOf(ProviderAccountUnavailableError);
  });
  expect((await publish(account, record)).accountId).toBe(account.account.id);
});
it('P3-A06 consumed observation cannot be replayed on the same genuine fresh scope', async () => {
  const account = await current().seed();
  const record = await captured(account);
  await current().rootRun(account, async (scope, proof) => {
    const fresh = await current().capabilities.refresh(scope, proof, record.previous);
    expect((await current().capabilities.project(scope, fresh, record.observation)).accountId).toBe(
      account.account.id,
    );
    await expect(
      current().capabilities.project(scope, fresh, record.observation),
    ).rejects.toBeInstanceOf(ProviderAccountUnavailableError);
  });
});
it('P3-A07 concurrent project consumes exactly once with one native observation', async () => {
  const account = await current().seed();
  const before = current().methods.length;
  const record = await captured(account);
  await current().rootRun(account, async (scope, proof) => {
    const fresh = await current().capabilities.refresh(scope, proof, record.previous);
    const results = await Promise.allSettled([
      current().capabilities.project(scope, fresh, record.observation),
      current().capabilities.project(scope, fresh, record.observation),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    for (const result of results) {
      if (result.status === 'fulfilled') expect(result.value.accountId).toBe(account.account.id);
      else {
        const reason: unknown = result.reason;
        expect(reason).toBeInstanceOf(ProviderAccountUnavailableError);
        if (!(reason instanceof ProviderAccountUnavailableError))
          throw new Error('Wrong rejection');
        expect(reason.code).toBe('RESOURCE_UNAVAILABLE');
      }
    }
  });
  expect(current().methods.length).toBe(before + 1);
});
it('P3-A08 copied fresh handle denies while original same-scope handle succeeds', async () => {
  const account = await current().seed();
  const record = await captured(account);
  await current().rootRun(account, async (scope, proof) => {
    const fresh = await current().capabilities.refresh(scope, proof, record.previous);
    await expect(
      current().capabilities.project(scope, { ...fresh }, record.observation),
    ).rejects.toBeInstanceOf(ProviderAccountUnavailableError);
    expect((await current().capabilities.project(scope, fresh, record.observation)).accountId).toBe(
      account.account.id,
    );
  });
});
