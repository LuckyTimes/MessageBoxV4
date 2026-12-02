import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import { parseLocalCredential } from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import { hashLocalCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';
import { contactMutationOrigin } from './contact-mutation.js';

const markerSchema = z.object({
  type: z.enum([
    'ready',
    'armed',
    'released',
    'http-correlation',
    'business-audit-complete',
    'consumer-csrf-complete',
    'runner-final-session-read',
    'intent-finished',
    'startup-failed',
    'invalid-control',
    'controlled-admin-csrf-replaced',
    'controlled-admin-csrf-restored',
  ]),
  url: z.url().optional(),
  pid: z.number().int().positive().optional(),
  id: z.uuid().optional(),
  correlationId: z.uuid().optional(),
  subjects: z.number().int().optional(),
  contacts: z.number().int().optional(),
  audits: z.number().int().optional(),
});
type Marker = z.infer<typeof markerSchema>;
export type ContactCsrfScenario = AccessScenario & Readonly<{ csrf: string }>;
const countsSchema = z.object({
  subjects: z.number().int(),
  contacts: z.number().int(),
  audits: z.number().int(),
});
export const contactCsrfRawBody =
  '{"display_name":"Final CSRF contact","phones":[9223372036854775807],"group_id":null}';

function cookie(response: Response, name: string): string {
  const selected = response.headers.getSetCookie().filter((v) => v.startsWith(name + '='));
  const value = selected[0]?.split(';')[0];
  if (selected.length !== 1 || !value) throw new Error('Missing actual synthetic cookie');
  return value;
}

async function login(origin: string, scenario: AccessScenario): Promise<ContactCsrfScenario> {
  const bootstrap = await fetch(origin + '/api/v1/auth/bootstrap');
  const anonymous = MessageBoxLocalBootstrapResponse.parse(await bootstrap.json());
  const response = await fetch(origin + '/api/v1/auth/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: contactMutationOrigin,
      cookie: cookie(bootstrap, 'mb_auth_bootstrap'),
      'x-csrf-token': anonymous.csrfToken,
    },
    body: JSON.stringify({
      tenantId: scenario.tenantId,
      email: scenario.actorId + '@example.invalid',
      password: 'synthetic-access-password',
    }),
  });
  if (response.status !== 200) throw new Error('Actual contact fixture password login failed');
  const session = MessageBoxLocalSessionResponse.parse(await response.json());
  if (
    session.state !== 'authenticated' ||
    session.principal.tenantId !== scenario.tenantId ||
    session.principal.userId !== scenario.actorId
  )
    throw new Error('Contact fixture login binding mismatch');
  return {
    ...scenario,
    cookie: cookie(response, 'mb_session'),
    csrf: session.csrfToken,
    sessionId: session.principal.sessionId,
    membershipId: session.principal.membershipId,
  };
}

function start(access: AccessFixture): ChildProcess {
  return spawn(
    process.execPath,
    [new URL('./contacts-final-csrf-child.mjs', import.meta.url).pathname],
    {
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      env: {
        NODE_ENV: 'test',
        PORT: '3000',
        DATABASE_URL: access.database.runtimeUrl,
        LOCAL_AUTH_PUBLIC_ORIGIN: contactMutationOrigin,
        LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
        LIST_CURSOR_KEY: randomBytes(32).toString('base64url'),
      },
    },
  );
}

async function stop(child: ChildProcess): Promise<void> {
  if (child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
    try {
      await exited;
    } finally {
      clearTimeout(timer);
    }
  }
  if (child.exitCode !== 0 || child.signalCode !== null)
    throw new Error('Contact fixture child did not close with exit code zero');
}

export class ContactsFinalCsrfFixture {
  readonly events: Marker[] = [];
  private readonly tenants: string[] = [];
  private base = '';
  constructor(
    readonly access: AccessFixture,
    private readonly child: ChildProcess,
  ) {
    child.on('message', (input: unknown) => {
      const parsed = markerSchema.safeParse(input);
      if (parsed.success) this.events.push(parsed.data);
    });
  }

  async ready(): Promise<void> {
    const message = await this.marker('ready');
    const target = new URL(z.url().parse(message.url));
    if (target.hostname !== '127.0.0.1' || target.protocol !== 'http:')
      throw new Error('Contact child listener is not loopback HTTP');
    this.base = target.origin;
  }

  async marker(type: Marker['type']): Promise<Marker> {
    const existing = this.events.find((event) => event.type === type);
    if (existing) return existing;
    return new Promise((resolve, reject) => {
      const done = () => {
        clearTimeout(timer);
        this.child.off('message', received);
        this.child.off('exit', exited);
      };
      const received = (input: unknown) => {
        const parsed = markerSchema.safeParse(input);
        if (!parsed.success) return;
        if (parsed.data.type === 'startup-failed' || parsed.data.type === 'invalid-control') {
          done();
          reject(new Error('Contact child rejected control or startup'));
        } else if (parsed.data.type === type) {
          done();
          resolve(parsed.data);
        }
      };
      const exited = () => {
        done();
        reject(new Error('Contact child exited before ' + type));
      };
      const timer = setTimeout(() => {
        done();
        reject(new Error('Contact child marker deadline: ' + type));
      }, 10000);
      this.child.on('message', received);
      this.child.once('exit', exited);
    });
  }

  async seed(): Promise<ContactCsrfScenario> {
    const seeded = await this.access.seed();
    this.tenants.push(seeded.tenantId);
    const scenario = await login(this.base, seeded);
    const parsed = parseLocalCredential(scenario.cookie.slice('mb_session='.length));
    const result = await this.access.database.admin.query(
      'SELECT id,csrf_hash=$4 AS matched FROM identity.local_auth_sessions WHERE tenant_id=$1 AND user_id=$2 AND token_hash=$3',
      [
        scenario.tenantId,
        scenario.actorId,
        Buffer.from(parsed.credentialHash, 'hex'),
        hashLocalCsrf(scenario.csrf),
      ],
    );
    const actual = z.object({ id: z.uuid(), matched: z.literal(true) }).parse(result.rows[0]);
    if (result.rows.length !== 1 || actual.id !== scenario.sessionId)
      throw new Error('Actual login session discovery was not unique');
    return { ...scenario, sessionId: actual.id };
  }

  async arm(s: ContactCsrfScenario): Promise<void> {
    this.child.send({
      type: 'arm',
      tenantId: s.tenantId,
      actorId: s.actorId,
      sessionId: s.sessionId,
    });
    await this.marker('armed');
  }

  post(s: ContactCsrfScenario): Promise<Response> {
    return fetch(this.base + '/api/v1/contacts', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: contactMutationOrigin,
        cookie: s.cookie,
        'x-csrf-token': s.csrf,
        'x-correlation-id': 'untrusted-contact-correlation',
      },
      body: contactCsrfRawBody,
    });
  }

  async release(): Promise<void> {
    this.child.send({ type: 'release' });
    await this.marker('released');
  }

  async csrfWriteAllowed(): Promise<boolean> {
    const result = await this.access.database.admin.query(
      "SELECT has_column_privilege('mb4_runtime','identity.local_auth_sessions','csrf_hash','UPDATE') AS allowed",
    );
    return z.object({ allowed: z.boolean() }).parse(result.rows[0]).allowed;
  }

  async replaceCsrf(s: ContactCsrfScenario, restore = false): Promise<void> {
    const result = await this.access.database.admin.query(
      'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE id=$2 AND tenant_id=$3 AND user_id=$4',
      [restore ? hashLocalCsrf(s.csrf) : randomBytes(32), s.sessionId, s.tenantId, s.actorId],
    );
    if (result.rowCount !== 1) throw new Error('Exact contact login session CSRF update failed');
    this.events.push({
      type: restore ? 'controlled-admin-csrf-restored' : 'controlled-admin-csrf-replaced',
    });
  }

  async counts(s: ContactCsrfScenario): Promise<z.infer<typeof countsSchema>> {
    const result = await this.access.database.admin.query(
      "SELECT (SELECT count(*)::int FROM messaging.subjects WHERE tenant_id=$1) AS subjects,(SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=$1) AS contacts,(SELECT count(*)::int FROM audit.events WHERE tenant_id=$1 AND action='contact.create') AS audits",
      [s.tenantId],
    );
    return countsSchema.parse(result.rows[0]);
  }

  async stored(
    s: ContactCsrfScenario,
    id: string,
  ): Promise<{ phones: string; correlation: string }> {
    const result = await this.access.database.admin.query(
      "SELECT c.phones::text AS phones,a.correlation_id AS correlation FROM messaging.contacts c JOIN audit.events a ON a.tenant_id=c.tenant_id AND a.entity_id=c.id AND a.action='contact.create' WHERE c.tenant_id=$1 AND c.id=$2",
      [s.tenantId, id],
    );
    if (result.rows.length !== 1) throw new Error('Contact retry audit/storage is not unique');
    return z.object({ phones: z.string(), correlation: z.uuid() }).parse(result.rows[0]);
  }

  async close(): Promise<void> {
    try {
      await stop(this.child);
    } finally {
      try {
        await this.access.database.admin.query(
          'DELETE FROM messaging.contacts WHERE tenant_id=ANY($1::uuid[])',
          [this.tenants],
        );
        await this.access.database.admin.query(
          'DELETE FROM messaging.subjects WHERE tenant_id=ANY($1::uuid[])',
          [this.tenants],
        );
      } finally {
        await this.access.close();
      }
    }
  }
}

export async function openContactsFinalCsrfFixture(): Promise<ContactsFinalCsrfFixture> {
  const access = await openAccessFixture();
  const fixture = new ContactsFinalCsrfFixture(access, start(access));
  try {
    await fixture.ready();
    return fixture;
  } catch (error: unknown) {
    await fixture.close();
    throw error;
  }
}
