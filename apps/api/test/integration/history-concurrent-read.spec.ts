import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { expect, it, vi } from 'vitest';
import { MessageBoxHistoryResponseWithCalls } from '@app/contracts';
import { HistoryAccountsFacade } from '#modules/connections';
import { DomainExceptionFilter } from '#platform/http/errors';
import { AppModule } from '../../src/app.module.js';
import { openAccessFixture } from '../fixtures/access.js';
import { HistoryDatasets } from '../fixtures/history-datasets.js';
import { HistorySeed } from '../fixtures/history-seed.js';
import { HistoryState } from '../fixtures/history-state.js';
import { UserPolicyState } from '../fixtures/user-group-policy-state.js';

const origin = 'https://history.example.invalid';

async function readPage(url: string, cookie: string) {
  const response = await fetch(url, { headers: { origin, cookie } });
  expect(response.status).toBe(200);
  return MessageBoxHistoryResponseWithCalls.parse(await response.json());
}

it('loads the locked account set once per concurrent history page including Telegram calls', async () => {
  const fixture = await openAccessFixture();
  const policies = new UserPolicyState(fixture);
  const state = new HistoryState(fixture.database.admin);
  const seed = new HistorySeed(fixture.database.admin);
  try {
    const actor = await policies.seed(
      await fixture.seed({ role: 'tenant_admin', actorOwner: true, targetOwner: false }),
      { accounts: 1 },
    );
    await seed.configureAccounts(actor);
    const dataset = await new HistoryDatasets(fixture.database.admin, seed).messagesOnly({
      ...actor,
      csrf: '',
    });
    const before = await state.fingerprint(actor.tenantId);
    vi.stubEnv('DATABASE_URL', fixture.database.runtimeUrl);
    vi.stubEnv('LOCAL_AUTH_PUBLIC_ORIGIN', origin);
    vi.stubEnv('LOCAL_AUTH_RATE_KEY', randomBytes(32).toString('base64url'));
    vi.stubEnv('HISTORY_CURSOR_KEY', randomBytes(32).toString('base64url'));
    const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
    try {
      app.setGlobalPrefix('api');
      app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
      app.useGlobalFilters(app.get(DomainExceptionFilter));
      await app.listen(0, '127.0.0.1');
      const accounts = vi.spyOn(app.get(HistoryAccountsFacade), 'read');
      const url =
        (await app.getUrl()) +
        '/api/v1/subjects/' +
        dataset.subject.id +
        '/history?include_calls=1';
      const cookie = 'mb_session=' + actor.cookie;
      const [first, second] = await Promise.all([readPage(url, cookie), readPage(url, cookie)]);
      expect(first.items.map((row) => row.id)).toEqual(
        dataset.facts.slice(-50).map((row) => row.id),
      );
      expect(second.items).toEqual(first.items);
      expect(first.has_more).toBe(true);
      expect(accounts).toHaveBeenCalledTimes(2);
      expect(accounts.mock.calls[0]?.[0]).not.toBe(accounts.mock.calls[1]?.[0]);
      expect(await state.fingerprint(actor.tenantId)).toBe(before);
      await fixture.database.admin.query(
        'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1 AND id=$2',
        [actor.tenantId, actor.sessionId],
      );
      const denied = await fetch(url, { headers: { origin, cookie } });
      expect(denied.status).toBe(401);
      expect(accounts).toHaveBeenCalledTimes(2);
    } finally {
      await app.close();
    }
  } finally {
    vi.unstubAllEnvs();
    await state.cleanup(policies.tenants);
    await policies.cleanup();
    await fixture.close();
  }
}, 30_000);
