import { DrizzleGroupCatalogRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-groups.repository.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { CurrentSessionResourceAuthority } from '../../src/modules/access/infrastructure/current-session-resource-authority.js';
import {
  openSessionReadFixture,
  type SessionReadFixture,
  type ReadBound,
} from '../fixtures/session-read-scope.js';
let f: SessionReadFixture;
beforeAll(async () => {
  f = await openSessionReadFixture();
});
afterAll(async () => {
  await f.close();
});
it('reads genuine current state under shared subject authority without creating responsibility, intent or outcome', async () => {
  const s = await f.seed();
  await f.run(s, 'shared', async ({ scope, plan }) => {
    expect(await f.reader.find(scope, plan, s.id)).toMatchObject({
      subject_id: s.id,
      subject_version: 0,
      assignment_version: 0,
      dialog_generation: 7,
      responsibility: { state: 'none' },
    });
    const rows = await f.access.database.admin.query(
      'SELECT (SELECT count(*) FROM messaging.responsibilities WHERE tenant_id=$1)::int AS sessions,(SELECT count(*) FROM messaging.dialog_commands WHERE tenant_id=$1)::int AS commands,(SELECT count(*) FROM messaging.change_intents WHERE tenant_id=$1)::int AS intents',
      [s.auth.tenantId],
    );
    expect(rows.rows[0]).toEqual({ sessions: 0, commands: 0, intents: 0 });
  });
});
it('rejects a missing subject lock even with a genuine same-scope read plan', async () => {
  const s = await f.seed();
  await f.run(s, 'missing', async ({ scope, plan }) => {
    await expect(f.reader.find(scope, plan, s.id)).rejects.toBeInstanceOf(DatabaseUnavailableError);
  });
});
it('rejects copied, cross-scope and closed genuine plans before exposing any state', async () => {
  const s = await f.seed();
  const previous = await f.run(s, 'shared', async (bound) => {
    await expect(f.reader.find(bound.scope, { ...bound.plan }, s.id)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    return bound;
  });
  await expect(f.reader.find(previous.scope, previous.plan, s.id)).rejects.toBeInstanceOf(
    DatabaseUnavailableError,
  );
  await f.run(s, 'shared', async ({ scope }) => {
    await expect(f.reader.find(scope, previous.plan, s.id)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
});
it('does not turn an authorized read DTO into start or replay authority even under an exclusive lock', async () => {
  const s = await f.seed(),
    services = f.access.services;
  const authority = new CurrentSessionResourceAuthority(
    services.runner,
    services.read,
    new DrizzleGroupCatalogRepository(services.runner, services.database),
  );
  await f.run(s, 'exclusive', async ({ scope, context, plan }) => {
    const dto = await f.reader.find(scope, plan, s.id);
    await expect(
      authority.authorize(scope, context, dto, { action: 'start' }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    await expect(
      authority.authorizeReplay(scope, context, dto, { expectedGeneration: 7 }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
it('filters a foreign subject before disclosing versions or responsibility using a real tenant B plan', async () => {
  const a = await f.seed(),
    b = await f.seed();
  await f.run(b, 'shared', async (bound: ReadBound) => {
    const result = await f.reader.find(bound.scope, bound.plan, b.id);
    expect(result?.subject_id).toBe(b.id);
  });
  await f.run({ ...b, id: a.id }, 'shared', async ({ scope, plan }) => {
    expect(await f.reader.find(scope, plan, a.id)).toBeNull();
  });
});
