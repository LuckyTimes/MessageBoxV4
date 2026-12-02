import { randomUUID, createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import type { AccessFixture } from './access.js';
import type { PolicyScenario } from './user-group-policy.js';
import { UserPolicyState } from './user-group-policy-state.js';
import { HistorySeed, type HistorySubject } from './history-seed.js';
import { uniqueCookie, successfulJson } from './user-policy-http-response.js';
import { OutgoingNativeState } from './outgoing-native-state.js';
import { DeliveryNativeClient } from './delivery-native-client.js';

export type OutgoingPrincipals = Readonly<{
  sender: PolicyScenario;
  operator: PolicyScenario;
  admin: PolicyScenario;
  foreign: PolicyScenario;
}>;
const reservation = z.strictObject({
  runId: z.uuid(),
  count: z.literal(4),
  at: z.number(),
  digest: z.string(),
});
export class DeliveryNativeSeed {
  readonly policy: UserPolicyState;
  readonly history: HistorySeed;
  readonly state: OutgoingNativeState;
  readonly hashes = new Set<string>();
  phase:
    | 'initial'
    | 'budget'
    | 'base'
    | 'policy'
    | 'history'
    | 'connection'
    | 'operator'
    | 'foreign'
    | 'login'
    | 'ready' = 'initial';
  readonly candidateUserIds: string[] = [];
  private allocated = 0;
  private reserved = false;
  constructor(
    readonly access: AccessFixture,
    readonly client: DeliveryNativeClient,
  ) {
    this.policy = new UserPolicyState(access);
    this.state = new OutgoingNativeState(access.database.admin);
    this.history = new HistorySeed(access.database.admin);
  }
  async reserveBudget(): Promise<void> {
    this.phase = 'budget';
    if (process.env['TASK_ID'] !== 'MB4-041' || process.env['SEED'] !== 'MB4-D10-1')
      throw new Error('Delivery fixture scope mismatch');
    const runId = z.uuid().parse(process.env['MB4_DELIVERY_RUN_ID']);
    const digest = await this.client.budgetDigest();
    const row: unknown = (
      await this.access.database.admin.query(
        "SELECT count(*)::int AS used FROM identity.local_auth_bootstraps WHERE ip_digest=decode($1,'hex') AND created_at>clock_timestamp()-interval '15 minutes'",
        [digest],
      )
    ).rows[0];
    const used = z.object({ used: z.int().nonnegative() }).parse(row).used;
    const directory = new URL(
      '../../../../.cache/messagebox-v4/MB4-041/bootstrap-budget/',
      import.meta.url,
    );
    await mkdir(directory, { recursive: true });
    const entries = await Promise.all(
      (await readdir(directory))
        .filter((n) => n.endsWith('.json'))
        .map(async (name) =>
          reservation.parse(JSON.parse(await readFile(new URL(name, directory), 'utf8'))),
        ),
    );
    const own = entries.filter((x) => x.runId === runId).reduce((n, x) => n + x.count, 0);
    const recent = entries
      .filter((x) => x.digest === digest && x.at > Date.now() - 900000)
      .reduce((n, x) => n + x.count, 0);
    if (own + 4 > 32 || Math.max(used, recent) + 4 > 30)
      throw new Error('Outgoing bootstrap budget exhausted');
    await writeFile(
      new URL(randomUUID() + '.json', directory),
      JSON.stringify({ runId, count: 4, at: Date.now(), digest }) + '\n',
      { flag: 'wx' },
    );
    this.reserved = true;
  }
  async principals(): Promise<OutgoingPrincipals> {
    this.phase = 'base';
    const base = await this.access.seed({
      role: 'tenant_admin',
      actorOwner: true,
      targetOwner: false,
    });
    this.candidateUserIds.push(base.actorId, base.targetId);
    this.phase = 'policy';
    const own = await this.policy.seed(base, {
      actorRole: 'tenant_admin',
      targetRole: 'manager',
      accounts: 3,
    });
    this.phase = 'history';
    await this.history.configureAccounts(own);
    this.phase = 'connection';
    await this.state.connect(own.tenantId);
    this.phase = 'operator';
    const operatorId = await this.operator(own);
    this.phase = 'foreign';
    const other = await this.policy.seed(
      await this.access.seed({ role: 'tenant_admin', targetOwner: false }),
      {
        accounts: 1,
      },
    );
    await this.history.configureAccounts(other);
    await this.state.connect(other.tenantId);
    this.candidateUserIds.push(other.actorId, other.targetId);
    this.phase = 'login';
    const admin = await this.login({ ...own, csrf: '' });
    const sender = await this.login({ ...own, actorId: own.targetId, csrf: '' });
    const operator = await this.login({ ...own, actorId: operatorId, csrf: '' });
    const foreign = await this.login({ ...other, csrf: '' });
    return Object.freeze({ sender, operator, admin, foreign });
  }
  private async operator(s: PolicyScenario | Omit<PolicyScenario, 'csrf'>): Promise<string> {
    const id = randomUUID(),
      db = this.access.database.admin;
    this.candidateUserIds.push(id);
    await db.query(
      'INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,$4,true)',
      [id, s.tenantId, id + '@example.invalid', 'Outgoing operator'],
    );
    await db.query(
      "INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,'manager',true,false,1,1,1)",
      [randomUUID(), s.tenantId, id],
    );
    await db.query(
      'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) SELECT $1,tenant_id,$2,encoded_hash,1 FROM identity.password_credentials WHERE tenant_id=$3 AND user_id=$4',
      [randomUUID(), id, s.tenantId, s.targetId],
    );
    await db.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'inherit',1)",
      [randomUUID(), s.tenantId, id],
    );
    await db.query(
      'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
      [randomUUID(), s.tenantId, id, s.groupIds[0]],
    );
    return id;
  }
  subject(actor: PolicyScenario, accountIndex = 0): Promise<HistorySubject> {
    const accountId = this.history.account(actor, accountIndex);
    return this.history.subject(actor, { accountIds: [accountId] });
  }
  private async login(s: PolicyScenario): Promise<PolicyScenario> {
    if (!this.reserved || this.allocated >= 4) throw new Error('Outgoing principal allocation cap');
    this.allocated++;
    const bootstrap = await fetch(this.client.base + '/api/v1/auth/bootstrap');
    const cookie = uniqueCookie(bootstrap, 'mb_auth_bootstrap');
    this.hashes.add(
      createHash('sha256').update(cookie.slice('mb_auth_bootstrap='.length), 'ascii').digest('hex'),
    );
    const anonymous = MessageBoxLocalBootstrapResponse.parse(
      await successfulJson(bootstrap, 'NATIVE_BOOTSTRAP'),
    );
    const response = await fetch(this.client.base + '/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://user-policy.example.invalid',
        cookie,
        'x-csrf-token': anonymous.csrfToken,
      },
      body: JSON.stringify({
        tenantId: s.tenantId,
        email: s.actorId + '@example.invalid',
        password: 'synthetic-access-password',
      }),
      signal: AbortSignal.timeout(4000),
    });
    const result = MessageBoxLocalSessionResponse.parse(
      await successfulJson(response, 'NATIVE_LOGIN'),
    );
    if (
      result.state !== 'authenticated' ||
      result.principal.tenantId !== s.tenantId ||
      result.principal.userId !== s.actorId
    )
      throw new Error('Native authenticated identity mismatch');
    return {
      ...s,
      cookie: uniqueCookie(response, 'mb_session'),
      csrf: result.csrfToken,
      sessionId: result.principal.sessionId,
      membershipId: result.principal.membershipId,
    };
  }
}
