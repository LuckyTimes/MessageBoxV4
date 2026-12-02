import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  MessageBoxDialogListResponse,
  MessageBoxLocalSessionResponse,
  MessageBoxMembershipResponse,
  MessageBoxMarkReadResponse,
  MessageBoxSessionStateResponse,
} from '@app/contracts';
import {
  mutationCases,
  ownerRace,
  preserveLastOwner,
  revokeAdministrator,
} from '../fixtures/tenant-isolation-actions.js';
import { openCorpus, type TenantIsolationCorpus } from '../fixtures/tenant-isolation-corpus.js';
import {
  createStaff,
  error,
  history,
  historyItems,
  http,
  login,
  mark,
  memberInput,
  membership,
  read,
  roster,
  update,
} from '../fixtures/tenant-isolation-fixture.js';

import { stageBCases } from '../fixtures/tenant-isolation-stage-b.js';

const directions = [
  ['A', 'B'],
  ['B', 'A'],
] as const;
let corpus: TenantIsolationCorpus;
beforeAll(async () => {
  const opened = await openCorpus();
  corpus = opened;
  return () => opened.close();
}, 40000);

describe.each(directions)('%s to %s', (local, foreign) => {
  const own = () => corpus.tenants[local],
    other = () => corpus.tenants[foreign];

  it('T01 lists exactly the provisioned owner and three staff principals', async () => {
    const { owner, manager, supervisor, tenantAdmin } = own();
    const page = await roster(owner.headers);
    expect(page.items.map((member) => member.id).sort()).toEqual(
      [owner.userId, manager.userId, supervisor.userId, tenantAdmin.userId].sort(),
    );
    expect(page.items.filter((member) => member.hasOwnerGrant).map((member) => member.id)).toEqual([
      owner.userId,
    ]);
    expect(page.nextAfterUserId).toBeNull();
  });

  it('T01 tenant admin cannot provision a platform workspace', async () => {
    await corpus.refuseProvisioning(own().tenantAdmin.headers);
  });

  it.each(['platform role', 'foreign tenant'] as const)(
    'T01 rejects a client-supplied %s in member creation',
    async (claim) => {
      const fields = {
        'platform role': { role: 'platform_admin' },
        'foreign tenant': { tenantId: other().tenantId },
      }[claim];
      await corpus.unchanged(async () => {
        await error(
          http('POST', 'memberships', own().tenantAdmin.headers, {
            ...memberInput('manager'),
            ...fields,
          }),
          400,
        );
      });
    },
  );

  it('T02 distinguishes the stale version from the last-owner fence', () =>
    preserveLastOwner(corpus, own()));

  it('T02 denies demotion of the sole granted owner', async () => {
    const { owner } = own();
    const { configVersion } = await membership(owner.headers, owner.userId);
    await corpus.unchanged(async () => {
      expect(
        (
          await error(
            update(owner.headers, owner.userId, {
              role: 'manager',
              expectedConfigVersion: configVersion,
            }),
            403,
          )
        ).code,
      ).toBe('ACCESS_DENIED');
    });
  });

  it('T02 accepts only one of two updates with the same membership version', async () => {
    const { owner, current } = own();
    const { member } = await createStaff(owner, 'manager', [current.id]);
    const commands = ['First update', 'Second update'].map((name) =>
      update(owner.headers, member.id, { name, expectedConfigVersion: member.configVersion }),
    );
    const results = await Promise.all(commands);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    const response = results.find(({ status }) => status === 200);
    const denied = results.find(({ status }) => status === 409);
    if (!response || !denied) throw new Error('Expected one applied and one stale config update');
    expect((await error(Promise.resolve(denied), 409)).code).toBe('VERSION_CONFLICT');
    const applied = MessageBoxMembershipResponse.parse(await response.json());
    expect((await roster(owner.headers)).items).toContainEqual(applied);
    expect(applied.configVersion).not.toBe(member.configVersion);
  });

  it.each(['manager', 'supervisor'] as const)(
    'T03 %s cannot administer memberships',
    async (role) => {
      await corpus.unchanged(async () => {
        expect(
          (
            await error(
              http('POST', 'memberships', own()[role].headers, memberInput('manager')),
              403,
            )
          ).code,
        ).toBe('ACCESS_DENIED');
      });
    },
  );

  it.each([
    ['anonymous', 'GET', 401],
    ['anonymous', 'PATCH', 401],
    ['wrong CSRF', 'PATCH', 403],
    ['invalid bearer', 'GET', 403],
    ['invalid bearer', 'PATCH', 403],
  ] as const)('T03 refuses %s for %s', async (kind, method, status) => {
    const { owner, manager } = own();
    const { configVersion } = await membership(owner.headers, manager.userId);
    const headers = {
      anonymous: {},
      'wrong CSRF': { ...owner.headers, 'x-csrf-token': 'invalid' },
      'invalid bearer': { ...owner.headers, authorization: 'Bearer invalid-synthetic-session' },
    }[kind];
    await corpus.unchanged(async () => {
      await error(
        method === 'GET'
          ? http('GET', 'memberships', headers)
          : update(headers, manager.userId, {
              name: 'Denied',
              expectedConfigVersion: configVersion,
            }),
        status,
      );
    });
  });

  it('T03 owner disables its admin and the previously valid cookie loses both rights', () =>
    revokeAdministrator(corpus, own()));

  it('T03 predecessor cookie and logged-out successor both lose authority', async () => {
    const { owner, current } = own();
    const { input } = await createStaff(owner, 'tenant_admin', [current.id]);
    const first = await login(input),
      second = await login(input, first.headers);
    expect(second.sessionId).not.toBe(first.sessionId);
    await error(http('GET', 'memberships', first.headers), 401);
    expect((await roster(second.headers)).items).toContainEqual(
      expect.objectContaining({ id: second.userId }),
    );
    expect((await http('POST', 'auth/logout', second.headers, {})).status).toBe(200);
    await error(http('GET', 'memberships', second.headers), 401);
  });

  it.each([
    ['manager', false],
    ['supervisor', false],
    ['tenantAdmin', true],
    ['owner', true],
  ] as const)(
    'T04 %s sees precisely its current and permitted historical groups',
    async (role, admin) => {
      const { subject, outside, visible, hidden, session } = own(),
        headers = own()[role].headers;
      const list = await read(http('GET', 'subjects', headers), 200, MessageBoxDialogListResponse);
      expect(list.items.map(({ id }) => id).sort()).toEqual(
        (admin ? [subject.id, outside.id] : [subject.id]).sort(),
      );
      const items = await historyItems(headers, subject.id);
      const allowed = [visible, session + ':start', ...(admin ? [hidden] : [])];
      expect(items.map(({ id }) => id).sort()).toEqual(allowed.sort());
      expect(JSON.stringify(list)).not.toContain(other().visible);
    },
  );

  it('T04 a real responsibility owner marks an own message', async () => {
    const { manager, visible, subject, session } = own();
    const result = await read(
      mark(manager.headers, own(), visible),
      200,
      MessageBoxMarkReadResponse,
    );
    expect(result).toMatchObject({
      subject_id: subject.id,
      session_id: session,
      accepted_message_ids: [visible],
    });
  });

  it('T04 an admin reads the session but cannot mark as its responsible manager', async () => {
    const { owner, manager, subject, visible } = own();
    const view = await read(
      http('GET', 'subjects/' + subject.id + '/session', owner.headers),
      200,
      MessageBoxSessionStateResponse,
    );
    expect(view.responsibility).toMatchObject({ state: 'active', owner_user_id: manager.userId });
    await corpus.unchanged(async () => {
      expect((await error(mark(owner.headers, own(), visible), 409)).code).toBe(
        'OWNERSHIP_CHANGED',
      );
    });
  });

  it.each([
    ['contacts/', ''],
    ['subjects/', '/history'],
    ['subjects/', '/session'],
    ['subjects/', '/transfer-state'],
  ] as const)(
    'T05 protects existing foreign and unknown %s subject IDs with suffix %s',
    async (prefix, suffix) => {
      const get = (id: string) => http('GET', prefix + id + suffix, own().manager.headers);
      expect((await get(own().subject.id)).status).toBe(200);
      await corpus.expectForeignAndUnknownError(get, other().subject.id, 404);
    },
  );

  it('T05 foreign user and unknown user updates share one public error', async () => {
    const actor = own().tenantAdmin.headers;
    const { configVersion } = await membership(other().owner.headers, other().manager.userId);
    const patch = { name: 'Forbidden', expectedConfigVersion: configVersion };
    await corpus.expectForeignAndUnknownError(
      (id) => update(actor, id, patch),
      other().manager.userId,
      403,
    );
  });

  it.each(['foreign message', 'foreign parent'] as const)(
    'T05 rejects a %s in a valid read mark',
    async (kind) => {
      const a = own(),
        b = other();
      await corpus.unchanged(async () => {
        const denied =
          kind === 'foreign message'
            ? mark(a.manager.headers, a, b.visible)
            : mark(a.manager.headers, b, a.visible, a);
        expect(await error(denied, 404)).toEqual(
          await error(mark(a.manager.headers, a, randomUUID()), 404),
        );
      });
    },
  );

  it('T05 accepts a history continuation only for its own subject and authority', async () => {
    const a = own(),
      b = other();
    const page = await history(a.manager.headers, a.subject.id);
    if (page.newer_cursor === null) throw new Error('No valid positive cursor');
    const query =
      '?' + new URLSearchParams({ cursor: page.newer_cursor, direction: 'newer' }).toString();
    await history(a.manager.headers, a.subject.id, query);
    await corpus.unchanged(async () => {
      const denied = await error(
        http('GET', 'subjects/' + b.subject.id + '/history' + query, b.manager.headers),
        409,
      );
      expect(denied.code).toBe('CURSOR_EXPIRED');
    });
  });
  it.each(mutationCases)('%s', (_name, execute) => execute(corpus, own(), other()));
});

it.each(['memberships', 'subjects'] as const)(
  'T03 platform session alone has no content role on %s',
  async (path) => {
    await corpus.unchanged(async () => {
      expect(await error(http('GET', path, corpus.platform), 401)).toEqual(
        await error(http('GET', path), 401),
      );
    });
  },
);

it('T03 login principal is unaffected by browser tenant and role headers', async () => {
  const { tenantId, userId, headers } = corpus.tenants.A.manager;
  const session = await read(
    http('GET', 'auth/session', {
      ...headers,
      'x-tenant-id': corpus.tenants.B.tenantId,
      'x-role': 'platform_admin',
    }),
    200,
    MessageBoxLocalSessionResponse,
  );
  expect(session).toMatchObject({
    state: 'authenticated',
    principal: { tenantId, userId, role: 'manager' },
  });
});

it('T02 concurrent changes leave one eligible owner', () => ownerRace(corpus), 15000);

it.each(stageBCases)('%s', (_name, execute) => execute(corpus), 30000);
