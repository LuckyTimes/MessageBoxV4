import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { mkdir, rm, readFile } from 'node:fs/promises';
import { z } from 'zod';
import { ProviderAuthStateResponse, ProviderAuthActionResponse } from '@app/contracts';
import { openProviderAccountsFixture, type ProviderAccountsFixture } from './provider-accounts.js';
import type { AccessScenario } from './access.js';
import { prepareSessionCsrf } from './provider-account-administration-http.js';
import { deriveLocalSessionCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { ProviderAuthChild } from './provider-auth-private.js';
import { authArtifactRoot, saveAuthArtifact, privateFiles } from './provider-auth-closure.js';

export interface AuthAccount {
  readonly scenario: AccessScenario;
  readonly owner: AccessScenario;
  readonly id: string;
}
export class ProviderAuthFixture {
  readonly run = randomUUID();
  readonly privateRoot = authArtifactRoot + 'private-' + this.run;
  readonly tenants: string[] = [];
  readonly children: ProviderAuthChild[] = [];
  child: ProviderAuthChild | undefined;
  private childSequence = 0;
  constructor(readonly accounts: ProviderAccountsFixture) {}
  async start(): Promise<void> {
    await saveAuthArtifact('run-' + this.run + '.json', {
      run: this.run,
      privateRoot: this.privateRoot,
    });
    await mkdir(this.privateRoot, { mode: 0o700 });
    this.accounts.access.observeSeeds(async (tenantId) => {
      this.tenants.push(tenantId);
      await saveAuthArtifact('seed-' + tenantId + '.json', { run: this.run, tenantId });
    });
    await this.restart();
  }
  async restart(): Promise<void> {
    await this.child?.close();
    const directory = authArtifactRoot + 'child-' + this.run + '-' + String(++this.childSequence);
    await mkdir(directory, { mode: 0o700 });
    const child = new ProviderAuthChild(directory);
    this.children.push(child);
    this.child = child;
    await child.start(this.accounts.access.database.runtimeUrl, this.privateRoot);
  }
  current(): ProviderAuthChild {
    if (!this.child) throw new Error('Child missing');
    return this.child;
  }
  async seed(
    provider: 'telegram' | 'whatsapp' | 'max',
    role: 'tenant_admin' | 'manager' = 'tenant_admin',
  ): Promise<AuthAccount> {
    const scenario = await this.accounts.seed(role);
    await prepareSessionCsrf(this.accounts.access.database.admin, scenario);
    const owner = role === 'manager' ? await this.accounts.controller(scenario) : scenario;
    if (role === 'manager')
      await this.accounts.access.database.admin.query(
        'INSERT INTO access.user_send_policies(id,tenant_id,user_id,config_version,mode) VALUES($1,$2,$3,1,$4)',
        [randomUUID(), owner.tenantId, owner.actorId, 'inherit'],
      );
    const account = await this.accounts.create(owner);
    await saveAuthArtifact('account-' + account.id + '.json', {
      run: this.run,
      tenantId: scenario.tenantId,
      accountId: account.id,
    });
    await this.accounts.run(
      owner,
      account.id,
      async () => {
        await this.accounts.access.database.admin.query(
          'UPDATE connections.accounts SET provider=$1,native_binding=$2,native_connected=false WHERE tenant_id=$3 AND id=$4',
          [
            provider,
            JSON.stringify({
              connectorId: randomUUID(),
              companyId: scenario.tenantId,
              nativeAccountId: account.id,
              credentialRef: randomUUID(),
              profile: 'synthetic-auth',
            }),
            scenario.tenantId,
            account.id,
          ],
        );
      },
      { mode: 'exclusive' },
    );
    return { scenario, owner, id: account.id };
  }
  async request(
    account: AuthAccount,
    action?: string,
    body?: unknown,
    options: Readonly<{ id?: string; csrf?: boolean; bearer?: boolean; query?: string }> = {},
  ): Promise<Response> {
    const headers: Record<string, string> = { cookie: 'mb_session=' + account.scenario.cookie };
    if (action) {
      headers['origin'] = 'http://localhost';
      headers['content-type'] = 'application/json';
      if (options.csrf !== false)
        headers['x-csrf-token'] = deriveLocalSessionCsrf(account.scenario.cookie);
    }
    if (options.bearer) headers['authorization'] = 'Bearer ' + randomBytes(24).toString('hex');
    return fetch(
      this.current().origin +
        '/api/v1/provider-accounts/' +
        (options.id ?? account.id) +
        '/auth' +
        (action ? '/' + action : '') +
        (options.query ?? ''),
      {
        method: action ? 'POST' : 'GET',
        headers,
        ...(action ? { body: JSON.stringify(body) } : {}),
      },
    );
  }
  async state(account: AuthAccount): Promise<ProviderAuthStateResponse> {
    const response = await this.request(account);
    if (response.status !== 200) throw new Error('Read status ' + String(response.status));
    return ProviderAuthStateResponse.parse(await response.json());
  }
  async action(
    account: AuthAccount,
    action: string,
    body: unknown,
  ): Promise<ProviderAuthActionResponse> {
    const response = await this.request(account, action, body);
    if (response.status !== 201) throw new Error('Action status ' + String(response.status));
    return ProviderAuthActionResponse.parse(await response.json());
  }
  mode(account: AuthAccount, mode: string): Promise<unknown> {
    return this.current().command({ command: 'mode', accountId: account.id, mode });
  }
  async configure(account: AuthAccount): Promise<void> {
    const state = await this.state(account);
    const result = await this.action(account, 'credentials', {
      expectedRevision: state.revision,
      appId: 1234,
      appHash: randomBytes(24).toString('hex'),
    });
    if (!result.state.credentialsConfigured) throw new Error('Credentials not configured');
  }
  async graphHashes(): Promise<readonly string[]> {
    const paths = await privateFiles(this.privateRoot);
    return Promise.all(
      paths.map(async (path) =>
        createHash('sha256')
          .update(await readFile(path))
          .digest('hex'),
      ),
    );
  }
  async observation(
    account: AuthAccount,
  ): Promise<{ phase: string; firstConnectedAt: string | null; nativeConnected: boolean | null }> {
    const result = await this.accounts.access.database.admin.query<{
      phase: string;
      firstConnectedAt: string | null;
      nativeConnected: boolean | null;
    }>(
      'SELECT a.phase,a.first_connected_at AS "firstConnectedAt",c.native_connected AS "nativeConnected" FROM connections.provider_auth a JOIN connections.accounts c ON c.tenant_id=a.tenant_id AND c.id=a.account_id WHERE a.tenant_id=$1 AND a.account_id=$2',
      [account.scenario.tenantId, account.id],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing own auth state');
    return row;
  }
  async rows(): Promise<number> {
    const result = await this.accounts.access.database.admin.query<{ count: string }>(
      'SELECT count(*) FROM connections.provider_auth WHERE tenant_id=ANY($1::uuid[])',
      [this.tenants],
    );
    return Number(z.string().parse(result.rows[0]?.count));
  }
  async close(): Promise<void> {
    try {
      for (const child of this.children) await child.close();
      await this.accounts.access.database.admin.query(
        'DELETE FROM connections.provider_auth WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
      const remaining = await this.rows();
      await saveAuthArtifact('cleanup-' + this.run + '.json', {
        tenants: this.tenants,
        authRowsRemaining: remaining,
      });
      if (remaining !== 0) throw new Error('Auth cleanup failed');
    } finally {
      await this.accounts.close();
      await rm(this.privateRoot, { recursive: true, force: false });
    }
  }
}
export async function openProviderAuthFixture(): Promise<ProviderAuthFixture> {
  return new ProviderAuthFixture(await openProviderAccountsFixture());
}
