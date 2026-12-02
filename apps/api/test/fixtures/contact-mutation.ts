import { AppConfig } from '#platform/config/app-config';
import {
  PinnedSessionLookupStatements,
  PostgresLocalSessionLookup,
} from '#platform/database/control-operation.adapter';
import { CurrentLocalCookieAuthentication } from '../../src/modules/identity/presentation/local-auth.transport.js';
import { CurrentLocalMutationSession } from '../../src/modules/identity/infrastructure/local-mutation-session.adapter.js';
import { DrizzleLocalAuthRepository } from '../../src/modules/identity/infrastructure/persistence/drizzle-local-auth.repository.js';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import type { AccessFixture, AccessScenario } from './access.js';

export const contactMutationOrigin = 'https://contacts.example.invalid';

interface ContactMutationHeaders {
  cookie: string;
  authorization: undefined;
  origin: string;
  csrfToken: string;
}

export function contactMutationHeaders(cookie: string): ContactMutationHeaders {
  return {
    cookie: 'mb_session=' + cookie,
    authorization: undefined,
    origin: contactMutationOrigin,
    csrfToken: deriveLocalSessionCsrf(cookie),
  };
}

export async function seedContactCsrf(
  access: AccessFixture,
  scenario: AccessScenario,
): Promise<void> {
  const result = await access.database.admin.query(
    'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE id=$2 AND tenant_id=$3 AND user_id=$4',
    [
      hashLocalCsrf(deriveLocalSessionCsrf(scenario.cookie)),
      scenario.sessionId,
      scenario.tenantId,
      scenario.actorId,
    ],
  );
  if (result.rowCount !== 1) throw new Error('Owned contact session CSRF initialization failed');
}

export function createContactMutation(access: AccessFixture): CurrentLocalMutationSession {
  const statements = new PinnedSessionLookupStatements();
  const reader = new DrizzleLocalAuthRepository(
    new PostgresLocalSessionLookup(access.database.pool, statements),
    statements,
    access.services.database,
  );
  const cookies = new CurrentLocalCookieAuthentication(
    access.services.authentication,
    reader,
    new AppConfig({
      NODE_ENV: 'test',
      DATABASE_URL: access.database.runtimeUrl,
      PORT: 3000,
      CORS_ORIGINS: '',
      LOCAL_AUTH_PUBLIC_ORIGIN: contactMutationOrigin,
    }),
  );
  return new CurrentLocalMutationSession(cookies, access.services.authentication);
}
