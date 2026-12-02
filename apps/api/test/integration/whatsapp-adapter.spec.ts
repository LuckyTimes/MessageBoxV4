import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  accountA,
  accountB,
  activeSignal,
  child,
  childId,
  communityAccount,
  communityFixture,
  complete,
  denied,
  invalid,
  invalidChildren,
  invalidReports,
  observerId,
  reportWithTree,
  rootId,
  runtimeEpoch,
  selfMembership,
  tenant,
  unknownMembership,
  type RuntimeSelection,
} from '../fixtures/whatsapp-community.fixture.js';

const root = new URL('../../../../', import.meta.url);
const runner = new URL(
  '.cache/messagebox-v4/MB4-049/whatsapp-adapter-stage-a-20261128/fixture-app.mjs',
  root,
);
const cases = [
  'synthetic PostgreSQL and compiled AppModule use published registration',
  'original-key lookup after timeout and restart',
  'unconfirmed native result keeps the old key unknown',
  'arbitrary by-key and foreign HTTP selectors are denied',
  'changed account binding fences the original attempt',
  'lookup requires a complete accepted account-local correlation',
  'PN to LID needs reciprocal proof from the same binding',
  'the same peer and key are isolated in two accounts',
  'accepted key conflicts with changed fingerprint or bytes',
  'runtime rechecks the exact readiness epoch before initiation',
  'native text preserves formatting and enforces Unicode rune count',
  'document and PTT voice map exact bytes and reject size or MIME substitution',
  'WA delivered read and read-self project only delivered with replay idempotency',
  'native page uses owning HTTP ingest and ACK follows commit including replay',
] as const;
const childOutput = z.object({ stdout: z.string(), stderr: z.string() });
let passed: string[];

const runFixture = (fixture: URL, timeout: number) =>
  promisify(execFile)(process.execPath, [fileURLToPath(fixture)], {
    cwd: fileURLToPath(root),
    encoding: 'utf8',
    timeout,
    maxBuffer: 1024 * 1024,
  }).catch((error: unknown) => {
    const child = childOutput.safeParse(error);
    if (child.success) {
      process.stdout.write(child.data.stdout);
      process.stderr.write(child.data.stderr);
    }
    throw error;
  });

beforeAll(async () => {
  const output = await runFixture(runner, 90_000);
  process.stdout.write(output.stdout);
  passed = z
    .array(z.string())
    .parse(JSON.parse(output.stdout.trimEnd().split('\n').at(-1) ?? 'null'));
  expect(passed).toEqual(cases);
}, 100_000);

it.each(cases)('%s', (scenario) => {
  expect(passed).toContain(scenario);
});

describe('WhatsApp account-bound hierarchy observation', () => {
  it('checks opaque ACL, selects the exact account and requires explicit hierarchy capability', async () => {
    const f = communityFixture();
    await expect(
      f.reader.observe({ ...f.request, authorization: {} }, activeSignal()),
    ).resolves.toEqual(denied);
    expect(f.load).not.toHaveBeenCalled();
    await expect(
      f.reader.observe({ ...f.request, accountId: accountB }, activeSignal()),
    ).resolves.toMatchObject({ status: 'unavailable', reason: 'unsupported' });
    expect(f.readCapabilities).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ accountId: accountB }),
      expect.any(AbortSignal),
    );
    f.support.delete(accountB);
    await expect(
      f.reader.observe({ ...f.request, accountId: accountB }, activeSignal()),
    ).resolves.toMatchObject({ status: 'unknown', reason: 'capability' });
    expect(f.current).not.toHaveBeenCalled();
    expect(f.observe).not.toHaveBeenCalled();
  });

  it('keeps equal external IDs separate by account and projects exact links without private binding data', async () => {
    const f = communityFixture();
    f.support.set(accountB, true);
    const first = await f.reader.observe(f.request, activeSignal());
    const second = await f.reader.observe({ ...f.request, accountId: accountB }, activeSignal());
    const root = {
      account: {
        tenantId: tenant,
        accountId: accountA,
        provider: 'whatsapp',
        accountGeneration: 4,
        configVersion: 6,
        resourceRevision: 8,
      },
      rootId,
      rootRevision: 9,
    };
    const firstInvocation = f.observe.mock.calls[0]?.[0];
    const secondInvocation = f.observe.mock.calls[1]?.[0];
    expect(firstInvocation?.observationId).toBeDefined();
    expect(secondInvocation?.observationId).not.toEqual(firstInvocation?.observationId);
    expect(first).toEqual({
      schemaVersion: 1,
      status: 'complete',
      root,
      membership: 'joined',
      title: 'Synthetic root',
      authorizationRevision: 'b'.repeat(64),
      provenance: {
        observerId,
        runtimeEpoch,
        observationId: firstInvocation?.observationId,
        observationRevision: 37,
      },
      children: [
        {
          id: childId,
          kind: 'group',
          title: 'Synthetic child',
          link: { root, childId, membership: 'joined' },
        },
      ],
    });
    const otherRoot = { ...root, account: { ...root.account, accountId: accountB } };
    expect(second).toMatchObject({
      status: 'complete',
      root: otherRoot,
      children: [{ id: childId, link: { root: otherRoot } }],
    });
    expect(secondInvocation?.target.route).toEqual(communityAccount(accountB).route);
  });

  it.each(invalidReports)('rejects %s in the raw report', async (_name, report) => {
    const f = communityFixture();
    f.observe.mockImplementation((selection) => Promise.resolve(report(selection)));
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toEqual(invalid);
  });

  it.each(invalidChildren)('rejects %s in the child list', async (_name, children) => {
    const f = communityFixture();
    f.observe.mockImplementation((selection) =>
      reportWithTree(selection, (tree) => ({ ...tree, listedCount: children.length, children })),
    );
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toEqual(invalid);
  });

  it('distinguishes unknown self membership at root and child from confirmed empty', async () => {
    const f = communityFixture();
    f.observe
      .mockImplementationOnce((selection) =>
        reportWithTree(selection, (tree) => ({
          ...tree,
          root: { ...tree.root, membership: { state: 'unknown' } },
        })),
      )
      .mockImplementationOnce((selection) =>
        reportWithTree(selection, (tree) => ({
          ...tree,
          children: [{ ...child(), membership: { state: 'unknown' } }],
        })),
      )
      .mockImplementationOnce((selection) =>
        reportWithTree(selection, (tree) => ({ ...tree, listedCount: 0, children: [] })),
      )
      .mockImplementationOnce((selection) =>
        reportWithTree(selection, (tree) => ({
          ...tree,
          children: [{ ...child(), membership: selfMembership(childId, 'not_joined') }],
        })),
      );
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toEqual(unknownMembership);
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toEqual(unknownMembership);
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toMatchObject({
      status: 'complete',
      membership: 'joined',
      children: [],
    });
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toMatchObject({
      status: 'complete',
      children: [],
    });
  });

  it('keeps partial and error outcomes free of child links and performs fresh checks', async () => {
    const f = communityFixture();
    f.observe.mockImplementationOnce((selection) =>
      reportWithTree(selection, () => ({ status: 'partial' })),
    );
    f.observe.mockRejectedValueOnce(new Error('synthetic provider error'));
    const partial = await f.reader.observe(f.request, activeSignal());
    expect(partial).toMatchObject({ status: 'partial' });
    expect(partial).not.toHaveProperty('children');
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toEqual({
      schemaVersion: 1,
      status: 'unavailable',
      reason: 'provider_unavailable',
    });
    expect(f.assertGrant).toHaveBeenCalledTimes(6);
  });

  it('checks source ownership and runtime epoch on either side of the read', async () => {
    const f = communityFixture();
    f.current.mockResolvedValueOnce({
      route: communityAccount(accountB).route,
      observerId,
      runtimeEpoch,
    });
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toEqual(invalid);
    expect(f.observe).not.toHaveBeenCalled();
    const route = communityAccount(accountA).route;
    f.current
      .mockResolvedValueOnce({ route, observerId, runtimeEpoch })
      .mockResolvedValueOnce({ route, observerId, runtimeEpoch: 'new-epoch' });
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toEqual(invalid);
  });

  it.each(['revoke', 'root_revision', 'authorization_revision', 'cancel'] as const)(
    'discards a delayed report after %s',
    async (change) => {
      const f = communityFixture();
      const controller = new AbortController();
      const started = Promise.withResolvers<RuntimeSelection>();
      const reply = Promise.withResolvers<unknown>();
      f.observe.mockImplementation((selection) => {
        started.resolve(selection);
        return reply.promise;
      });
      const reading = f.reader.observe(f.request, controller.signal);
      const selection = await Promise.race([
        started.promise,
        reading.then(() => {
          throw new Error('Observation returned before the synthetic runtime was reached');
        }),
      ]);
      switch (change) {
        case 'revoke':
          f.grant.active = false;
          break;
        case 'root_revision':
          f.grant.rootRevision += 1;
          break;
        case 'authorization_revision':
          f.grant.authorizationRevision = 'd'.repeat(64);
          break;
        case 'cancel':
          controller.abort();
          break;
      }
      reply.resolve(complete(selection));
      await expect(reading).resolves.toEqual(
        change === 'cancel' ? { ...denied, reason: 'cancelled' } : denied,
      );
    },
  );

  it('allows 256 unique linked groups and excludes oversized or silently sliced claims', async () => {
    const f = communityFixture();
    const report = (s: RuntimeSelection, count: number, listedCount = count) => {
      const children = Array.from({ length: count }, (_, i) =>
        child(`120363258${i.toString().padStart(3, '0')}@g.us`),
      );
      return reportWithTree(s, (tree) => ({ ...tree, listedCount, children }));
    };
    f.observe
      .mockImplementationOnce((s) => report(s, 256))
      .mockImplementationOnce((s) => report(s, 257))
      .mockImplementationOnce((s) => report(s, 255, 256));
    const max = await f.reader.observe(f.request, activeSignal());
    expect(max).toHaveProperty('children.length', 256);
    expect(max).toMatchObject({ status: 'complete' });
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toEqual(invalid);
    await expect(f.reader.observe(f.request, activeSignal())).resolves.toEqual(invalid);
  });
});

it('uses current Connections account ACL and leaves synthetic Postgres rows unchanged', async () => {
  const fixture = new URL(
    '.cache/messagebox-v4/MB4-049/whatsapp-community-observation-stage-a2-20261128/fixture-community.mjs',
    root,
  );
  const result = await runFixture(fixture, 25_000);
  expect(result.stdout).toContain('PASS A2 owning synthetic Postgres selection');
  process.stdout.write(result.stdout);
}, 30_000);
