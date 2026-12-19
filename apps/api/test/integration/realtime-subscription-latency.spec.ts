import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import { fileURLToPath } from 'node:url';
import { expect, it, vi } from 'vitest';
import { MessageBoxRealtimeSubscriptionResponse } from '@app/contracts';
import { deriveLocalSessionCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { openAccessFixture, type AccessFixture } from '../fixtures/access.js';
import { SessionFixtureState } from '../fixtures/session-state.js';
import { UserPolicyState } from '../fixtures/user-group-policy-state.js';

const origin = 'https://cabinet.example.invalid';
const key = () => randomBytes(32).toString('base64url');

async function listen(server: Server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing synthetic port');
  return address.port;
}

async function startApi(access: AccessFixture, tenantId: string, apiOrigin: string) {
  const probe = createServer();
  const port = await listen(probe);
  await new Promise<void>((done) =>
    probe.close(() => {
      done();
    }),
  );
  const proxyKey = key();
  const entry = fileURLToPath(new URL('../../dist/main.js', import.meta.url));
  const child = spawn(process.execPath, [entry], {
    stdio: 'ignore',
    env: {
      NODE_ENV: 'test',
      PORT: String(port),
      DATABASE_URL: access.database.runtimeUrl,
      LOCAL_AUTH_PUBLIC_ORIGIN: origin,
      LOCAL_AUTH_RATE_KEY: key(),
      HISTORY_CURSOR_KEY: key(),
      LIST_CURSOR_KEY: key(),
      MESSAGEBOX_REALTIME_CONTROL_LIMITS: JSON.stringify({
        perSession: 8,
        total: 32,
        ttlMs: 120_000,
      }),
      MESSAGEBOX_REALTIME_BROKER: JSON.stringify({
        apiOrigin,
        apiKey: key(),
        proxyKey,
        signingKey: key(),
        ttlSeconds: 60,
        tenants: [tenantId],
      }),
    },
  });
  const exited = once(child, 'exit');
  const base = 'http://127.0.0.1:' + String(port) + '/api';
  return {
    proxyKey,
    endpoint: base + '/v1/realtime',
    ready: () =>
      vi.waitFor(
        async () => {
          expect(child.exitCode).toBeNull();
          expect((await fetch(base + '/health/ready')).status).toBe(200);
        },
        { timeout: 15_000, interval: 100 },
      ),
    close: async () => {
      child.kill('SIGTERM');
      await exited;
    },
  };
}

it('issues one scoped cabinet ticket within the client deadline and rechecks the selected scope on connect', async () => {
  const access = await openAccessFixture();
  const policies = new UserPolicyState(access);
  const state = new SessionFixtureState(access.database.admin);
  const broker = createServer((request, response) => {
    if (request.url === '/api/disconnect' && request.method === 'POST') {
      response
        .writeHead(200, { 'content-type': 'application/json' })
        .end(JSON.stringify({ result: {} }));
    } else response.writeHead(404).end();
  });
  try {
    const base = await access.seed({ role: 'tenant_admin', actorOwner: true, targetOwner: false });
    const actor = await policies.seed(base, { accounts: 1 });
    const session = { ...actor, csrf: deriveLocalSessionCsrf(actor.cookie) };
    await policies.csrf(session, true);
    const subject = await state.subject(session);
    await state.responsibility(session, subject);
    const db = access.database.admin;
    await db.query(
      'UPDATE connections.accounts SET accept_messages_after=to_timestamp(0) WHERE tenant_id=$1 AND id=$2',
      [actor.tenantId, subject.accountId],
    );
    const api = await startApi(
      access,
      actor.tenantId,
      'http://127.0.0.1:' + String(await listen(broker)),
    );
    try {
      await api.ready();
      const request = { subject_id: subject.id, tab_proof: key() };
      const headers = {
        origin,
        cookie: 'mb_session=' + actor.cookie,
        'x-csrf-token': session.csrf,
        'content-type': 'application/json',
      };
      const start = performance.now();
      const response = await fetch(api.endpoint + '/subscriptions', {
        method: 'POST',
        headers,
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(10_000),
      });
      expect(response.status).toBe(200);
      const grant = MessageBoxRealtimeSubscriptionResponse.parse(await response.json());
      expect(performance.now() - start).toBeLessThan(10_000);
      expect(grant.broker).toBeDefined();
      const binding = await db.query(
        'SELECT id FROM realtime.subscription_bindings WHERE tenant_id=$1 AND session_id=$2 AND disconnected_at IS NULL',
        [actor.tenantId, actor.sessionId],
      );
      expect(binding.rowCount).toBe(1);

      await db.query(
        'UPDATE messaging.subjects SET assignment_version=assignment_version+1 WHERE tenant_id=$1 AND id=$2',
        [actor.tenantId, subject.id],
      );
      const connect = await fetch(api.endpoint + '/broker/connect', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-messagebox-broker-key': api.proxyKey },
        body: JSON.stringify({ data: { ticket: grant.broker?.ticket } }),
      });
      expect(connect.status).toBe(200);
      expect(await connect.json()).toEqual({
        disconnect: { code: 3503, reason: 'Connection unavailable' },
      });
      const refresh = await fetch(api.endpoint + '/subscriptions/refresh', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          subscription_proof: grant.subscription_proof,
          tab_proof: request.tab_proof,
        }),
      });
      expect(refresh.status).toBe(403);
    } finally {
      await api.close();
    }
  } finally {
    broker.close();
    await access.database.admin.query(
      'DELETE FROM realtime.subscription_bindings WHERE tenant_id=ANY($1::uuid[])',
      [policies.tenants],
    );
    await state.cleanup(policies.tenants);
    await policies.cleanup();
    await access.close();
  }
}, 50_000);
