import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { MessageBoxCurrentAccessResponse, MessageBoxResolveAccountsResponse } from '@app/contracts';
import { ProviderDirectResolve } from '#modules/connections';
import {
  bootResolveHttp,
  phone,
  publicOrigin,
  resolveHttpHeaders,
  resolvePath,
  type ResolveHttpFixture,
} from '../fixtures/conversation-resolve-http.js';
import {
  seedResolve,
  snapshotResolve,
  type ResolveScenario,
} from '../fixtures/conversation-resolve.js';
import {
  openProviderAccountsFixture,
  type ProviderAccountsFixture,
} from '../fixtures/provider-accounts.js';

const currentPath = '/api/v1/access/current';
const projectionPath = currentPath + '?projection=resolve-accounts';
let database: ProviderAccountsFixture;
let http: ResolveHttpFixture;
let closeApp: (() => Promise<void>) | undefined;
let closeDatabase: (() => Promise<unknown>) | undefined;

beforeAll(async () => {
  database = await openProviderAccountsFixture();
  closeDatabase = () => database.close();
  vi.stubEnv('DATABASE_URL', database.access.database.runtimeUrl);
  vi.stubEnv('LOCAL_AUTH_PUBLIC_ORIGIN', publicOrigin);
  http = await bootResolveHttp();
  closeApp = () => http.app.close();
}, 30000);

afterAll(async () => {
  try {
    await closeApp?.();
  } finally {
    await closeDatabase?.();
    vi.unstubAllEnvs();
  }
}, 30000);

function get(path: string, scenario?: ResolveScenario) {
  return fetch(http.url + path, {
    headers: scenario ? { cookie: 'mb_session=' + scenario.actor.cookie } : {},
  });
}

async function read(scenario: ResolveScenario) {
  const response = await get(projectionPath, scenario);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  return MessageBoxResolveAccountsResponse.parse(await response.json());
}

const db = () => database.access.database.admin;

async function addAccount(
  base: ResolveScenario,
  kind: ResolveScenario['kind'],
  group: string | null = base.group,
): Promise<ResolveScenario> {
  const accountId = randomUUID();
  await db().query(
    `WITH a AS (
      INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation)
      VALUES($1,$2,$3,'Synthetic ' || $3,true,false,1,0) RETURNING id
    ), p AS (
      INSERT INTO access.account_assignment_states(id,tenant_id,account_id,config_version)
      SELECT gen_random_uuid(),$2,id,1 FROM a
    )
    INSERT INTO access.account_groups(id,tenant_id,account_id,group_id)
    SELECT gen_random_uuid(),$2,id,$4 FROM a WHERE $4::uuid IS NOT NULL`,
    [accountId, base.actor.tenantId, kind, group],
  );
  await database.bindSyntheticNative(base.actor, accountId);
  return { ...base, accountId, kind };
}

it.each(['manager', 'supervisor'] as const)(
  'lists current account capabilities and resolves with the %s cookie while diagnostics remain administrative',
  async (role) => {
    const scenario = await seedResolve(database);
    if (role === 'supervisor') {
      await db().query('UPDATE identity.memberships SET role=$1 WHERE tenant_id=$2 AND id=$3', [
        role,
        scenario.actor.tenantId,
        scenario.actor.membershipId,
      ]);
    }
    const ready = http.bind(scenario);
    const whatsapp = await addAccount(scenario, 'whatsapp');
    const whatsappReady = http.bind(whatsapp);
    const otherGroup = randomUUID();
    await db().query('INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,$3)', [
      otherGroup,
      scenario.actor.tenantId,
      'Synthetic unrelated group',
    ]);
    const inaccessible = await addAccount(scenario, 'telegram', otherGroup);
    const privateBackend = http.bind(inaccessible);
    const privateRead = vi.spyOn(privateBackend, 'current');
    const foreign = http.bind(await seedResolve(database));
    const foreignRead = vi.spyOn(foreign, 'current');

    const plain = await get(currentPath, scenario);
    expect(plain.status).toBe(200);
    const access = MessageBoxCurrentAccessResponse.parse(await plain.json());
    expect(access.role).toBe(role);
    const projection = await read(scenario);
    expect(projection.accessRevision).toBe(access.accessRevision);
    expect(projection.accounts).toHaveLength(2);
    expect(projection.accounts).toEqual(
      expect.arrayContaining([
        {
          id: scenario.accountId,
          name: 'Synthetic resolve',
          provider: 'telegram',
          addressKinds: ['phone', 'username'],
        },
        {
          id: whatsapp.accountId,
          name: 'Synthetic whatsapp',
          provider: 'whatsapp',
          addressKinds: ['phone'],
        },
      ]),
    );
    expect(privateRead).not.toHaveBeenCalled();
    expect(foreignRead).not.toHaveBeenCalled();
    expect(ready.calls).toHaveLength(0);
    expect(whatsappReady.calls).toHaveLength(0);
    expect(await snapshotResolve(database, scenario)).toEqual([]);
    expect((await get('/api/v1/provider-accounts', scenario)).status).toBe(403);
    expect(
      (await get('/api/v1/provider-accounts/' + scenario.accountId + '/capabilities', scenario))
        .status,
    ).toBe(403);

    const result = await http.post(resolvePath, await resolveHttpHeaders(database, scenario), {
      accountId: scenario.accountId,
      address: phone,
    });
    expect(result.status).toBe(200);
    expect((await snapshotResolve(database, scenario)).map((row) => row.name)).toEqual([
      'conversations',
      'subjects',
    ]);
  },
);

it('omits unsupported, unknown, disconnected, disabled, archived and unselected accounts', async () => {
  const scenario = await seedResolve(database);
  const supported = http.bind(scenario);
  const current = supported.current.bind(supported);
  vi.spyOn(supported, 'current').mockImplementation((route, kind) => {
    const facts = current(route, kind);
    return kind === 'username'
      ? {
          route,
          addressKind: kind,
          readiness: 'ready',
          runtimeEpoch: supported.epoch,
          resolve: null,
          startConversation: true,
        }
      : facts;
  });
  const unknown = await addAccount(scenario, 'max');
  http.bind(unknown).readiness = 'unknown';
  const unavailable = await addAccount(scenario, 'whatsapp');
  http.bind(unavailable).readiness = 'unavailable';
  const forbidden = await addAccount(scenario, 'max');
  http.bind(forbidden).startConversation = false;
  const unsupported = await addAccount(scenario, 'max');
  http.bind(unsupported).resolve = false;
  const wrongGeneration = await addAccount(scenario, 'max');
  const stale = http.bind(wrongGeneration);
  const staleCurrent = stale.current.bind(stale);
  vi.spyOn(stale, 'current').mockImplementation((route, kind) =>
    staleCurrent({ ...route, account: { ...route.account, accountGeneration: 99 } }, kind),
  );
  for (const flags of [
    { connected: false, enabled: true, archived: false },
    { connected: true, enabled: false, archived: false },
    { connected: true, enabled: false, archived: true },
  ]) {
    const blocked = await addAccount(scenario, 'telegram');
    http.bind(blocked);
    await db().query(
      'UPDATE connections.accounts SET native_connected=$1,enabled=$2,archived=$3 WHERE tenant_id=$4 AND id=$5',
      [flags.connected, flags.enabled, flags.archived, scenario.actor.tenantId, blocked.accountId],
    );
  }
  expect((await read(scenario)).accounts).toEqual([
    {
      id: scenario.accountId,
      name: 'Synthetic resolve',
      provider: 'telegram',
      addressKinds: ['phone'],
    },
  ]);
  const readyMax = await addAccount(scenario, 'max');
  http.bind(readyMax);
  expect((await read(scenario)).accounts).toEqual(
    expect.arrayContaining([
      { id: readyMax.accountId, name: 'Synthetic max', provider: 'max', addressKinds: ['phone'] },
    ]),
  );
  await db().query(
    "UPDATE access.user_send_policies SET mode='selected' WHERE tenant_id=$1 AND user_id=$2",
    [scenario.actor.tenantId, scenario.actor.actorId],
  );
  expect((await read(scenario)).accounts).toEqual([]);
  const selectionId = randomUUID();
  await db().query(
    'INSERT INTO access.user_send_accounts(id,tenant_id,user_id,account_id) VALUES($1,$2,$3,$4)',
    [selectionId, scenario.actor.tenantId, scenario.actor.actorId, readyMax.accountId],
  );
  try {
    expect((await read(scenario)).accounts).toEqual([
      { id: readyMax.accountId, name: 'Synthetic max', provider: 'max', addressKinds: ['phone'] },
    ]);
  } finally {
    await db().query('DELETE FROM access.user_send_accounts WHERE tenant_id=$1 AND id=$2', [
      scenario.actor.tenantId,
      selectionId,
    ]);
  }
});

it.each(['revoke', 'group removal', 'generation'] as const)(
  'discards native readiness after %s during connector I/O',
  async (change) => {
    const scenario = await seedResolve(database);
    const controller = await database.controller(scenario.actor);
    const runtime = http.app.get(ProviderDirectResolve);
    const native = vi
      .spyOn(runtime, 'usesNative')
      .mockImplementation((route) => route.account.accountId === scenario.accountId);
    const mutate = async () => {
      if (change === 'revoke') {
        await database.revoke(controller);
      } else if (change === 'group removal') {
        await database.access.run(controller, 'exclusive', () =>
          db().query(
            `WITH removed AS (
              DELETE FROM access.user_groups WHERE tenant_id=$1 AND user_id=$2 AND group_id=$3 RETURNING id
            )
            UPDATE access.authority_revisions SET access_revision=access_revision+1
            WHERE tenant_id=$1 AND EXISTS(SELECT 1 FROM removed)`,
            [scenario.actor.tenantId, scenario.actor.actorId, scenario.group],
          ),
        );
      } else {
        await database.run(
          controller,
          scenario.accountId,
          () =>
            db().query(
              'UPDATE connections.accounts SET account_generation=account_generation+1 WHERE tenant_id=$1 AND id=$2',
              [scenario.actor.tenantId, scenario.accountId],
            ),
          { mode: 'exclusive' },
        );
      }
    };
    let editing: Promise<void> | undefined;
    const observe = vi.spyOn(runtime, 'observeNative').mockImplementation(async (route, kind) => {
      editing ??= mutate();
      await editing;
      return {
        account: route.account,
        addressKind: kind,
        readiness: 'ready',
        runtimeEpoch: 'synthetic-native-epoch',
        resolve: true,
        startConversation: true,
      };
    });

    try {
      const response = await get(projectionPath, scenario);
      expect(observe).toHaveBeenCalledTimes(2);
      expect(response.headers.get('cache-control')).toBe('no-store');
      if (change === 'revoke') {
        expect(response.status).toBe(401);
        expect(await response.text()).not.toContain(scenario.accountId);
      } else {
        expect(response.status).toBe(200);
        expect(MessageBoxResolveAccountsResponse.parse(await response.json()).accounts).toEqual([]);
      }
      expect(await snapshotResolve(database, scenario)).toEqual([]);
    } finally {
      observe.mockRestore();
      native.mockRestore();
    }
  },
);

it('requires a current session and an explicit recognized projection selector', async () => {
  const scenario = await seedResolve(database);
  expect((await get(projectionPath)).status).toBe(401);
  expect((await get(currentPath + '?projection=unknown', scenario)).status).toBe(400);
  expect((await get(projectionPath + '&projection=resolve-accounts', scenario)).status).toBe(400);
});
