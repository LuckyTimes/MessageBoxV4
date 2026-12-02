import { contactGroupGrants } from '../fixtures/contact-group-grants.js';
import {
  createContactMutation,
  contactMutationHeaders,
  seedContactCsrf,
} from '../fixtures/contact-mutation.js';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';
import { PostgresContactListRepository } from '../../src/modules/messaging/infrastructure/persistence/contact-list.query.js';
import { DrizzleContactRepository } from '../../src/modules/messaging/infrastructure/persistence/drizzle-contact.repository.js';
import { CreateContactOperation } from '../../src/modules/messaging/application/create-contact.operation.js';
import { CreateContactUseCase } from '../../src/modules/messaging/application/create-contact.use-case.js';
import { ContactRepository } from '../../src/modules/messaging/application/contact.repository.js';
import { Contact } from '../../src/modules/messaging/domain/contact.entity.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import type { TransactionScope } from '#platform/database/transaction-scope';

let fixture: AccessFixture;
let repository: DrizzleContactRepository;
let lists: PostgresContactListRepository;
beforeAll(async () => {
  fixture = await openAccessFixture();
  repository = new DrizzleContactRepository(fixture.services.runner, fixture.services.database);
  lists = new PostgresContactListRepository(
    fixture.services.runner,
    fixture.services.database,
    fixture.services.read,
  );
});
afterAll(async () => {
  await fixture.close();
});
function gate() {
  let release: () => void = () => {
    throw new Error('Gate uninitialized');
  };
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}
async function waiter(blocker: number) {
  let previous: string | undefined;
  for (let n = 0; n < 80; n += 1) {
    const result = await fixture.database.admin.query<{ attempted: string }>(
      "SELECT query_start::text AS attempted FROM pg_stat_activity WHERE application_name=$2 AND pid<>$1 AND state='idle in transaction' AND query LIKE 'SELECT pg_try_advisory%' AND EXISTS(SELECT 1 FROM pg_locks WHERE pid=$1 AND locktype='advisory' AND granted)",
      [blocker, fixture.applicationName],
    );
    const current = result.rows[0]?.attempted;
    if (current !== undefined && previous !== undefined && current !== previous) return;
    if (current !== undefined) previous = current;
    await fixture.database.admin.query('SELECT pg_sleep(0.01)');
  }
  throw new Error('No observed repeated lock acquisition attempts');
}
async function seed() {
  const s = await fixture.seed({ role: 'manager', actorOwner: false });
  await seedContactCsrf(fixture, s);
  const groupId = randomUUID();
  await fixture.database.admin.query(
    "INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'Contact race')",
    [groupId, s.tenantId],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), s.tenantId, s.actorId, groupId],
  );
  return { s, groupId };
}
function creation(contacts: ContactRepository = repository) {
  const { runner, database, facade } = fixture.services;
  const groups = contactGroupGrants(fixture.services);
  const audit = new RecordEventUseCase(runner, new DrizzleAuditRepository(database));
  return new CreateContactUseCase(
    createContactMutation(fixture),
    runner,
    new CreateContactOperation(facade, groups, contacts, audit),
  );
}
async function create(s: AccessScenario, contacts?: ContactRepository) {
  return creation(contacts).execute(
    contactMutationHeaders(s.cookie),
    { displayName: 'Race contact', phones: [] },
    randomUUID(),
  );
}
async function list(s: AccessScenario) {
  return fixture.run(s, 'shared', (scope, proof) => snapshot(scope, proof));
}
async function snapshot(scope: TransactionScope, proof: object) {
  const context = await fixture.services.facade.resolveCurrentContext(scope, {
    kind: 'local_cookie',
    proof,
  });
  const plan = await fixture.services.read.create(scope, context);
  return lists.snapshot(scope, plan, '');
}
async function pid(scope: TransactionScope, proof: object) {
  const db = fixture.services.database.resolve(
    scope,
    fixture.services.authentication.resolve(proof),
  );
  const value = (await db.execute(sql`SELECT pg_backend_pid() AS pid`)).rows[0]?.['pid'];
  if (typeof value !== 'number') throw new Error('Missing backend pid');
  return value;
}
async function revoke(scope: TransactionScope, proof: object) {
  const db = fixture.services.database.resolve(
    scope,
    fixture.services.authentication.resolve(proof),
  );
  await db.execute(sql`DELETE FROM access.user_groups WHERE tenant_id=${scope.tenantId}`);
  await db.execute(
    sql`UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=${scope.tenantId}`,
  );
}
async function counts(s: AccessScenario) {
  const result = await fixture.database.admin.query<{ subjects: number; contacts: number }>(
    'SELECT (SELECT count(*)::int FROM messaging.subjects WHERE tenant_id=$1) AS subjects,(SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=$1) AS contacts',
    [s.tenantId],
  );
  return result.rows[0];
}
it('finishes an admitted contact snapshot before a queued grant revocation', async () => {
  const { s } = await seed();
  const created = await create(s);
  const entered = gate(),
    release = gate();
  let blocker = 0;
  const reading = fixture.run(s, 'shared', async (scope, proof) => {
    blocker = await pid(scope, proof);
    entered.release();
    await release.ready;
    return snapshot(scope, proof);
  });
  await entered.ready;
  let revoked = false;
  const writing = fixture.run(s, 'exclusive', async (scope, proof) => {
    await revoke(scope, proof);
    revoked = true;
  });
  await waiter(blocker)
    .then(() => {
      expect(revoked).toBe(false);
    })
    .finally(release.release);
  expect((await reading).items.map((v) => v.id)).toEqual([created.id]);
  await writing;
  expect((await list(s)).items).toEqual([]);
});
it('filters a contact snapshot after an overlapping grant revocation commits', async () => {
  const { s } = await seed();
  await create(s);
  const entered = gate(),
    release = gate();
  let blocker = 0;
  const writing = fixture.run(s, 'exclusive', async (scope, proof) => {
    await revoke(scope, proof);
    blocker = await pid(scope, proof);
    entered.release();
    await release.ready;
  });
  await entered.ready;
  let finished = false;
  const reading = list(s).then((value) => {
    finished = true;
    return value;
  });
  await waiter(blocker)
    .then(() => {
      expect(finished).toBe(false);
    })
    .finally(release.release);
  await writing;
  expect((await reading).items).toEqual([]);
});
it('does not block another tenant while a tenant contact read holds its authority fence', async () => {
  const first = await seed(),
    other = await seed();
  const entered = gate(),
    release = gate();
  const holding = fixture.run(first.s, 'exclusive', async () => {
    entered.release();
    await release.ready;
  });
  await entered.ready;
  try {
    expect((await create(other.s)).tenantId).toBe(other.s.tenantId);
    expect((await list(other.s)).items).toHaveLength(1);
  } finally {
    release.release();
    await holding;
  }
});
class HeldContactRepository extends ContactRepository {
  readonly entered = gate();
  readonly release = gate();
  blocker = 0;
  async create(scope: TransactionScope, contact: Contact): Promise<Contact> {
    const saved = await repository.create(scope, contact);
    this.blocker = await pid(scope, this.proof);
    this.entered.release();
    await this.release.ready;
    return saved;
  }
  constructor(private readonly proof: object) {
    super();
  }
  find(scope: TransactionScope, id: string) {
    return repository.find(scope, id);
  }
}
it('commits contact creation before a queued revocation then rejects a fresh replay', async () => {
  const { s } = await seed();
  const proof = await fixture.services.authentication.verifyCookie(s.cookie);
  const held = new HeldContactRepository(proof);
  const creating = creation(held).execute(
    contactMutationHeaders(s.cookie),
    { displayName: 'Race contact', phones: [] },
    randomUUID(),
  );
  await held.entered.ready;
  let revoked = false;
  const revoking = fixture.run(s, 'exclusive', async (scope, proof) => {
    await revoke(scope, proof);
    revoked = true;
  });
  await waiter(held.blocker)
    .then(() => {
      expect(revoked).toBe(false);
    })
    .finally(held.release.release);
  await creating;
  await revoking;
  expect(await counts(s)).toEqual({ subjects: 1, contacts: 1 });
  await expect(create(s)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect(await counts(s)).toEqual({ subjects: 1, contacts: 1 });
});
it('rejects overlapping contact creation when revocation wins the authority fence', async () => {
  const { s } = await seed();
  const entered = gate(),
    release = gate();
  let blocker = 0;
  const revoking = fixture.run(s, 'exclusive', async (scope, proof) => {
    await revoke(scope, proof);
    blocker = await pid(scope, proof);
    entered.release();
    await release.ready;
  });
  await entered.ready;
  let finished = false;
  const creating = create(s).then(
    () => 'created',
    (error: unknown) => {
      finished = true;
      return error;
    },
  );
  await waiter(blocker)
    .then(() => {
      expect(finished).toBe(false);
    })
    .finally(release.release);
  await revoking;
  expect(await creating).toMatchObject({ code: 'ACCESS_DENIED' });
  expect(await counts(s)).toEqual({ subjects: 0, contacts: 0 });
});
it('rolls back the first subject insert when the actual second contact insert fails', async () => {
  const { s } = await seed();
  await fixture.database.admin.query(
    "CREATE FUNCTION messaging.mb4033_insert_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.tenant_id::text=TG_ARGV[0] THEN RAISE EXCEPTION 'synthetic contact insert failure'; END IF; RETURN NEW; END $$",
  );
  const statement = await fixture.database.admin.query<{ statement: string }>(
    "SELECT format('CREATE TRIGGER mb4033_insert_failure BEFORE INSERT ON messaging.contacts FOR EACH ROW EXECUTE FUNCTION messaging.mb4033_insert_failure(%L)', $1::text) AS statement",
    [s.tenantId],
  );
  const ddl = statement.rows[0]?.statement;
  if (!ddl) throw new Error('Missing trigger DDL');
  await fixture.database.admin.query(ddl);
  try {
    await expect(create(s)).rejects.toThrow('Failed query');
    expect(await counts(s)).toEqual({ subjects: 0, contacts: 0 });
    const audit = await fixture.database.admin.query<{ count: number }>(
      "SELECT count(*)::int FROM audit.events WHERE tenant_id=$1 AND action='contact.create'",
      [s.tenantId],
    );
    expect(audit.rows[0]?.count).toBe(0);
  } finally {
    await fixture.database.admin.query('DROP TRIGGER mb4033_insert_failure ON messaging.contacts');
    await fixture.database.admin.query('DROP FUNCTION messaging.mb4033_insert_failure()');
  }
});
