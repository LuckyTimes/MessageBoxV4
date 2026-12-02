import type { LocalOriginalSessionReference } from '../../src/modules/identity/index.js';
import { randomUUID } from 'node:crypto';
import { AppConfig } from '#platform/config/app-config';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CurrentLocalOriginalSession } from '../../src/modules/identity/application/local-original-session.facade.js';
import { CurrentLocalMutationSession } from '../../src/modules/identity/infrastructure/local-mutation-session.adapter.js';
import { CurrentLocalCookieAuthentication } from '../../src/modules/identity/presentation/local-auth.transport.js';
import {
  createLocalCredential,
  parseLocalCredential,
} from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import type { LocalAuthScenario } from './local-auth.js';
import { terminalHeaders, terminalOrigin } from './local-membership-terminal-session.js';
import {
  openLocalAuthAcceptanceFixture,
  type LocalAuthAcceptanceFixture,
} from './local-auth-acceptance.js';

export let fixture: LocalAuthAcceptanceFixture;
export let origin: CurrentLocalOriginalSession;
export let mutations: CurrentLocalMutationSession;
export async function initialize(): Promise<void> {
  fixture = await openLocalAuthAcceptanceFixture();
  const c = fixture.terminal.core;
  origin = new CurrentLocalOriginalSession(c.authentication, c.reader, c.runner);
  const config = new AppConfig({
    NODE_ENV: 'test',
    DATABASE_URL: fixture.terminal.seed.database.runtimeUrl,
    PORT: 3000,
    CORS_ORIGINS: '',
    LOCAL_AUTH_PUBLIC_ORIGIN: terminalOrigin,
  });
  mutations = new CurrentLocalMutationSession(
    new CurrentLocalCookieAuthentication(c.authentication, c.reader, config),
    c.authentication,
  );
}
export async function cleanup(): Promise<void> {
  await fixture.close();
}

export async function capture(
  s: LocalAuthScenario,
  action = (scope: TransactionScope, proof: object) => origin.capture(scope, proof),
): Promise<LocalOriginalSessionReference> {
  const intent = await mutations.prepare(terminalHeaders(s));
  try {
    return await fixture.terminal.core.runner.run(
      {
        admission: mutations.proof(intent),
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: s.tenantId,
            resourceId: s.tenantId,
            mode: 'shared',
          },
        ],
      },
      (scope) => action(scope, mutations.proof(intent)),
    );
  } finally {
    mutations.finish(intent);
  }
}
export async function second(s: LocalAuthScenario): Promise<LocalAuthScenario> {
  const cookie = createLocalCredential(s.tenantId),
    sessionId = randomUUID();
  await fixture.terminal.seed.database.admin.query(
    `INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,
      credential_revision,auth_revision,membership_revision,row_version,expires_at)
     SELECT $1,tenant_id,user_id,membership_id,$2,$3,credential_revision,auth_revision,membership_revision,1,expires_at
     FROM identity.local_auth_sessions WHERE id=$4`,
    [
      sessionId,
      Buffer.from(parseLocalCredential(cookie).credentialHash, 'hex'),
      hashLocalCsrf(deriveLocalSessionCsrf(cookie)),
      s.sessionId,
    ],
  );
  return { ...s, cookie, sessionId };
}
export async function setup(): Promise<
  Readonly<{
    s: LocalAuthScenario;
    driver: LocalAuthScenario;
    reference: LocalOriginalSessionReference;
  }>
> {
  const s = await fixture.terminal.scenario(),
    driver = await second(s),
    reference = await capture(s);
  return { s, driver, reference };
}
export async function verify(driver: LocalAuthScenario, reference: unknown): Promise<void> {
  const proof = origin.recover(reference);
  return fixture.terminal.run(driver, 'shared', (scope) => origin.revalidate(scope, proof));
}
export async function logout(s: LocalAuthScenario): Promise<void> {
  await fixture.services.logout.execute({
    credential: s.cookie,
    csrfToken: deriveLocalSessionCsrf(s.cookie),
  });
}
