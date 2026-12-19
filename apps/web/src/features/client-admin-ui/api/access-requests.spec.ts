import { afterEach, expect, it, vi } from 'vitest';
import { changeWorkspace, readWorkspace } from './platform-requests';
import { readAccountCatalog, readAccountGroups } from './access-requests';
import { readAudit, readOverview, writeAdmin } from './requests';
import type { AdminCommand } from '../model/types';

const target = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const other = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const access = {
  scope: { identity: 'test', signal: new AbortController().signal },
  csrfToken: 'test',
};
const groups = { groupIds: [], accessRevision: 2, accessConfigVersion: 2 };
const policy = {
  ...groups,
  userId: other,
  identityConfigVersion: '1',
  policy: { mode: 'inherit' },
};
const versions = { expectedIdentityConfigVersion: '1', expectedAccessConfigVersion: 1 };

afterEach(() => {
  vi.unstubAllGlobals();
});

it('binds account assignments to the requested account regardless of UUID case', async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ ...groups, accountId: other }))
    .mockResolvedValueOnce(Response.json({ ...groups, accountId: target }));
  vi.stubGlobal('fetch', request);

  await expect(readAccountGroups(access, target, access.scope.signal)).rejects.toMatchObject({
    kind: 'protocol',
  });
  await expect(
    readAccountGroups(access, target.toUpperCase(), access.scope.signal),
  ).resolves.toMatchObject({ accountId: target });
});

const mismatch: { command: AdminCommand; response: object }[] = [
  {
    command: {
      kind: 'account-groups',
      accountId: target,
      input: { expectedAccessConfigVersion: 1, groupIds: [] },
    },
    response: { ...groups, accountId: other },
  },
  {
    command: { kind: 'user-groups', userId: target, input: { ...versions, groupIds: [] } },
    response: policy,
  },
  {
    command: {
      kind: 'user-policy',
      userId: target,
      input: { ...versions, policy: { mode: 'inherit' } },
    },
    response: policy,
  },
  {
    command: {
      kind: 'update-member',
      userId: target,
      input: { expectedConfigVersion: '1', name: 'A' },
    },
    response: {
      id: other,
      email: 'a@example.invalid',
      name: 'A',
      role: 'manager',
      enabled: true,
      hasOwnerGrant: false,
      configVersion: '2',
    },
  },
  {
    command: { kind: 'rename-group', groupId: target, input: { expectedVersion: 1, name: 'A' } },
    response: { id: other, configVersion: 2, name: 'A' },
  },
];
it.each(mismatch)(
  'rejects confirmation for another $command.kind target',
  async ({ command, response }) => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(Response.json(response)));

    await expect(writeAdmin(access, command)).rejects.toMatchObject({ kind: 'protocol' });
  },
);

const platform = { scope: access.scope, csrf: 'test' };
const workspace = {
  id: target,
  displayName: null,
  state: 'suspended',
  lifecycleRevision: 3,
  createdAt: '2026-03-01T10:00:00Z',
  updatedAt: '2026-03-02T10:00:00Z',
};

it('does not select a different workspace returned by a lifecycle read', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(Response.json({ ...workspace, id: other })),
  );

  await expect(readWorkspace(platform, target)).rejects.toMatchObject({ kind: 'protocol' });
});

it.each([{ id: other }, { state: 'active' }, { lifecycleRevision: 2 }])(
  'rejects a workspace change that contradicts its request %o',
  async (incorrect) => {
    const response = { workspace: { ...workspace, ...incorrect }, changed: true };
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(Response.json(response)));

    await expect(
      changeWorkspace(platform, target, {
        targetState: 'suspended',
        expectedLifecycleRevision: 2,
      }),
    ).rejects.toMatchObject({ kind: 'protocol' });
  },
);

it('accepts a lifecycle command that is already satisfied at the requested revision', async () => {
  const response = { workspace, changed: false };
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(Response.json(response)));

  await expect(
    changeWorkspace(platform, target.toUpperCase(), {
      targetState: 'suspended',
      expectedLifecycleRevision: 3,
    }),
  ).resolves.toEqual(response);
});

it('rejects an overview that can fetch the same members again', async () => {
  const member = {
    ...groups,
    id: other,
    email: 'member@example.test',
    name: 'Member',
    role: 'manager',
    enabled: true,
    hasOwnerGrant: false,
    configVersion: '1',
    policy: { mode: 'inherit' },
  };
  const page = { items: [member], groups: [], nextAfterUserId: target };
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(page))
      .mockResolvedValueOnce(Response.json({ ...page, nextAfterUserId: null })),
  );

  await expect(readOverview(access, target, access.scope.signal)).rejects.toMatchObject({
    kind: 'protocol',
  });
  await expect(
    readOverview(access, target.toUpperCase(), access.scope.signal),
  ).resolves.toMatchObject({
    items: [{ id: other }],
  });
});

it('rejects the same audit cursor on the next page', async () => {
  const event = {
    schemaVersion: 1,
    id: target,
    actorId: other,
    entityId: null,
    correlationId: other,
    occurredAt: '2026-01-02T03:04:05.000000Z',
    action: 'admin.change',
    level: 'info',
    outcome: 'completed',
    reason: 'none',
  };
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(Response.json({ items: [event], nextCursor: 'same' })),
  );

  await expect(readAudit(access, 'same', access.scope.signal)).rejects.toMatchObject({
    kind: 'protocol',
  });
});

it('rejects a provider catalog page that repeats its cursor', async () => {
  const account = {
    id: target,
    provider: 'telegram',
    name: 'Channel',
    enabled: true,
    archived: false,
    configVersion: 1,
    accountGeneration: 1,
    resourceRevision: 1,
    connected: null,
    readiness: 'unknown',
  };
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(Response.json({ accounts: [account] })),
  );

  await expect(readAccountCatalog(access, target, access.scope.signal)).rejects.toMatchObject({
    kind: 'protocol',
  });
});
