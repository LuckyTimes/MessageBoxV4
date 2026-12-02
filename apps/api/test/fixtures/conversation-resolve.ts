import { randomUUID } from 'node:crypto';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import type { AccessScenario } from './access.js';
import type { ProviderAccount, ProviderDirectResolveBackend } from '#modules/connections';
import type { ProviderAccountsFixture } from './provider-accounts.js';

type AccountProvider = ProviderAccount['provider'];

export type ResolveScenario = Readonly<{
  actor: AccessScenario;
  accountId: string;
  group: string;
  kind: AccountProvider;
}>;
type ResolveIds = Readonly<{ subjectId: string; conversationId: string }>;
type ResolveRow = Readonly<{ name: string; data: unknown }>;

export async function seedResolve(
  fixture: ProviderAccountsFixture,
  kind: AccountProvider = 'telegram',
): Promise<ResolveScenario> {
  const actor = await fixture.seed('manager');
  const accountId = randomUUID(),
    group = randomUUID();
  await fixture.access.database.admin.query(
    `WITH g AS (INSERT INTO access.groups(id,tenant_id,name) VALUES($3,$1,'Resolve group') RETURNING id),
      u AS (INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) SELECT gen_random_uuid(),$1,$4,id FROM g),
      a AS (INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) SELECT gen_random_uuid(),$1,$2,id FROM g),
      p AS (INSERT INTO access.account_assignment_states(id,tenant_id,account_id,config_version) VALUES(gen_random_uuid(),$1,$2,1)),
      s AS (INSERT INTO access.user_send_policies(id,tenant_id,user_id,config_version,mode)
      VALUES(gen_random_uuid(),$1,$4,1,'inherit'),(gen_random_uuid(),$1,$5,1,'inherit') ON CONFLICT (tenant_id,user_id) DO UPDATE SET mode='inherit')
    INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation)
      VALUES($2,$1,$6,'Synthetic resolve',true,false,1,0)`,
    [actor.tenantId, accountId, group, actor.actorId, actor.targetId, kind],
  );
  await fixture.bindSyntheticNative(actor, accountId);
  return { actor, accountId, group, kind };
}
export async function saveResolveDialog(
  fixture: ProviderAccountsFixture,
  s: ResolveScenario,
  peer: string,
  options: object = {},
): Promise<ResolveIds> {
  const ids = { subjectId: randomUUID(), conversationId: randomUUID() };
  const route = { account: s.accountId, external: peer, peer, kind: 'direct', ...options };
  await fixture.access.database.admin.query(
    `WITH s AS (INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id)
      VALUES($1,$2,'conversation','Synthetic resolve',($5::jsonb->>'group')::uuid) RETURNING id)
     INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind)
       SELECT $3,$2,id,(r->>'account')::uuid,r->>'external',
         jsonb_build_object('messenger',$4::text,'external_peer_id',r->>'peer',
           'phone','+12025550101','username','FixtureUser'),r->>'kind' FROM s, (SELECT $5::jsonb r) p`,
    [ids.subjectId, s.actor.tenantId, ids.conversationId, s.kind, route],
  );
  return ids;
}

export async function snapshotResolve(
  fixture: ProviderAccountsFixture,
  s: ResolveScenario,
): Promise<readonly ResolveRow[]> {
  const tables =
    'subjects contacts conversations responsibilities messages dialog_commands send_attempts outgoing_outbox change_intents'.split(
      ' ',
    );
  const rows = tables.map(
    (table) =>
      `SELECT '${table}' AS name,to_jsonb(r) AS data FROM messaging.${table} r WHERE tenant_id=$1`,
  );
  const sql = rows.join(' UNION ALL ') + ' ORDER BY name, data';
  const result = await fixture.access.database.admin.query<{ name: string; data: unknown }>(sql, [
    s.actor.tenantId,
  ]);
  return result.rows;
}

export async function resolveMutationHeaders(
  fixture: ProviderAccountsFixture,
  s: ResolveScenario,
  origin: string,
): Promise<
  Readonly<{ cookie: string; origin: string; csrfToken: string; authorization: undefined }>
> {
  const csrfToken = deriveLocalSessionCsrf(s.actor.cookie);
  await fixture.access.database.admin.query(
    'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE id=$2',
    [hashLocalCsrf(csrfToken), s.actor.sessionId],
  );
  return { cookie: 'mb_session=' + s.actor.cookie, origin, csrfToken, authorization: undefined };
}

export type NativeLookup = Parameters<ProviderDirectResolveBackend['lookup']>[0];
type NativeResult = Pick<NativeLookup, 'route' | 'address' | 'runtimeEpoch'> &
  Readonly<{
    result: {
      status: 'found';
      kind: 'direct';
      account: NativeLookup['route']['account'];
      runtimeEpoch: string;
      identity: object;
    };
  }>;

export function nativeResult(input: NativeLookup, identity: object): NativeResult {
  const { route, address, runtimeEpoch } = input;
  return {
    route,
    address,
    runtimeEpoch,
    result: { status: 'found', kind: 'direct', account: route.account, runtimeEpoch, identity },
  };
}
