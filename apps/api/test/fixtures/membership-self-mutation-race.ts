import { randomBytes, randomUUID } from 'node:crypto';
import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import { openLifecycleFaultFixture, type LifecycleFaultFixture } from './workspace-lifecycle.js';
import {
  openMembershipHttpFixture,
  type MembershipHttpFixture,
  type MembershipHttpScenario,
} from './membership-http.js';
import type { PlatformScenario } from './platform-provisioning.js';

export interface SelfRaceFixture {
  readonly membership: MembershipHttpFixture;
  readonly lifecycle: LifecycleFaultFixture;
  readonly platform: PlatformScenario;
  close(): Promise<void>;
}
export async function openSelfRaceFixture(): Promise<SelfRaceFixture> {
  const membership = await openMembershipHttpFixture();
  let lifecycle: LifecycleFaultFixture | undefined;
  try {
    lifecycle = await openLifecycleFaultFixture();
    const platform = await lifecycle.platform.seed();
    const running = lifecycle;
    return {
      membership,
      lifecycle,
      platform,
      close: () => closeRaceFixture(membership, running, platform),
    };
  } catch (error) {
    if (lifecycle) await lifecycle.close();
    await membership.close();
    throw error;
  }
}
async function closeRaceFixture(
  membership: MembershipHttpFixture,
  lifecycle: LifecycleFaultFixture,
  platform: PlatformScenario,
): Promise<void> {
  try {
    const admin = lifecycle.platform.database.admin;
    for (const table of [
      'identity.platform_auth_sessions',
      'identity.platform_grants',
      'identity.platform_credentials',
      'identity.platform_principals',
    ]) {
      const field = table.endsWith('platform_principals') ? 'id' : 'principal_id';
      await admin.query('DELETE FROM ' + table + ' WHERE ' + field + '=$1', [platform.principalId]);
    }
  } finally {
    try {
      await lifecycle.close();
    } finally {
      await membership.close();
    }
  }
}
export function raceLogout(fixture: SelfRaceFixture, s: MembershipHttpScenario): Promise<Response> {
  return fetch(fixture.membership.origin + '/api/v1/auth/logout', {
    method: 'POST',
    headers: fixture.membership.headers(s),
    body: '{}',
  });
}
export async function workspaceRaceState(
  fixture: SelfRaceFixture,
  s: MembershipHttpScenario,
): Promise<Readonly<{ id: string; state: string; version: string; audits: number }> | undefined> {
  const result = await fixture.membership.access.database.admin.query<{
    id: string;
    state: string;
    version: string;
    audits: number;
  }>(
    "SELECT w.id,w.state,w.lifecycle_revision::text AS version,(SELECT count(*)::int FROM audit.events WHERE tenant_id=w.id AND entity_id=w.id AND action='workspace.suspend') AS audits FROM workspaces.workspaces w WHERE w.id=$1",
    [s.tenantId],
  );
  return result.rows[0];
}
interface MutationBarrier {
  entered(): Promise<number>;
  contender(owner: number): Promise<void>;
  release(): Promise<void>;
  close(requests: readonly Promise<unknown>[]): Promise<void>;
}
type Stage = 'password' | 'logout' | 'suspend';
async function observeOwner(fixture: SelfRaceFixture, s: MembershipHttpScenario): Promise<number> {
  const key = normalizeLocks(
    [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId: s.tenantId,
        resourceId: s.tenantId,
        mode: 'exclusive',
      },
    ],
    s.tenantId,
  )[0];
  if (!key) throw new Error('Missing canonical tenant fence key');
  const admin = fixture.membership.access.database.admin;
  for (let n = 0; n < 200; n += 1) {
    const result = await admin.query<{ pid: number }>(
      "SELECT p.pid FROM pg_stat_activity p JOIN pg_locks l ON l.pid=p.pid WHERE p.wait_event='advisory' AND pg_backend_pid()=ANY(pg_blocking_pids(p.pid)) AND l.locktype='advisory' AND l.granted AND l.mode='ExclusiveLock' AND l.classid=$1::oid AND l.objid=$2::oid AND l.objsubid=2",
      [String(key.first >>> 0), String(key.second >>> 0)],
    );
    const pid = result.rows[0]?.pid;
    if (pid !== undefined) return pid;
    await admin.query('SELECT pg_sleep(0.01)');
  }
  throw new Error('Actual T10 owner did not block on fixture write barrier');
}
async function observeContender(fixture: SelfRaceFixture, owner: number): Promise<void> {
  const admin = fixture.membership.access.database.admin;
  let prior: string | undefined;
  for (let n = 0; n < 200; n += 1) {
    const result = await admin.query<{ attempted: string }>(
      "SELECT p.query_start::text AS attempted FROM pg_stat_activity p WHERE p.pid<>$1 AND p.state='idle in transaction' AND p.query LIKE 'SELECT pg_try_advisory%' AND EXISTS(SELECT 1 FROM pg_locks WHERE pid=$1 AND locktype='advisory' AND granted)",
      [owner],
    );
    const current = result.rows[0]?.attempted;
    if (current !== undefined && prior !== undefined && current !== prior) return;
    if (current !== undefined) prior = current;
    await admin.query('SELECT pg_sleep(0.01)');
  }
  throw new Error('No repeated opposing authority lock attempts observed');
}
async function settle(requests: readonly Promise<unknown>[]): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Race cleanup requests timed out'));
    }, 10000);
  });
  try {
    await Promise.race([Promise.allSettled(requests), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
async function prepareBarrier(
  fixture: SelfRaceFixture,
  s: MembershipHttpScenario,
  stage: Stage,
): Promise<Readonly<{ name: string; table: string; schema: string; aux: string }>> {
  const tables = {
    password: 'identity.password_credentials',
    logout: 'identity.local_auth_sessions',
    suspend: 'workspaces.workspaces',
  } as const;
  const table = tables[stage];
  const schema = table.split('.')[0];
  if (!schema) throw new Error('Missing race schema');
  const name = 'mb4025_race_' + randomUUID().replaceAll('-', '');
  const aux = randomBytes(8).readBigInt64BE().toString();
  const admin = fixture.membership.access.database.admin;
  await admin.query('SELECT pg_advisory_lock($1::bigint)', [aux]);
  await admin.query('BEGIN');
  try {
    await admin.query(
      'CREATE FUNCTION ' +
        schema +
        '.' +
        name +
        "() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF COALESCE(to_jsonb(NEW)->>'tenant_id',to_jsonb(NEW)->>'id')=TG_ARGV[0] THEN PERFORM pg_advisory_xact_lock(TG_ARGV[1]::bigint); END IF; RETURN NEW; END $$",
    );
    const generated = await admin.query<{ statement: string }>(
      "SELECT format('CREATE TRIGGER %I BEFORE UPDATE ON " +
        table +
        ' FOR EACH ROW EXECUTE FUNCTION ' +
        schema +
        '.' +
        name +
        "(%L,%L)', $1::text,$2::text,$3::text) AS statement",
      [name, s.tenantId, aux],
    );
    const statement = generated.rows[0]?.statement;
    if (!statement) throw new Error('Missing fixture trigger SQL');
    await admin.query(statement);
    await admin.query('COMMIT');
  } catch (error) {
    await admin.query('ROLLBACK');
    await admin.query('SELECT pg_advisory_unlock($1::bigint)', [aux]);
    throw error;
  }
  return { name, table, schema, aux };
}
export async function holdRaceWrite(
  fixture: SelfRaceFixture,
  s: MembershipHttpScenario,
  stage: Stage,
): Promise<MutationBarrier> {
  const { name, table, schema, aux } = await prepareBarrier(fixture, s, stage);
  const admin = fixture.membership.access.database.admin;
  let released = false;
  async function release(): Promise<void> {
    if (released) return;
    released = true;
    await admin.query('SELECT pg_advisory_unlock($1::bigint)', [aux]);
  }
  return {
    entered: () => observeOwner(fixture, s),
    contender: (owner) => observeContender(fixture, owner),
    release,
    async close(requests): Promise<void> {
      await release();
      try {
        await settle(requests);
      } finally {
        await admin.query('DROP TRIGGER ' + name + ' ON ' + table);
        await admin.query('DROP FUNCTION ' + schema + '.' + name + '()');
      }
    },
  };
}
