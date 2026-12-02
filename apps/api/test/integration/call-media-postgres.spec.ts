import { setTimeout as delay } from 'node:timers/promises';
import { createHash, randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { Client } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CallDeniedError } from '../../src/modules/calls/domain/call-control.js';
import {
  bindCallMedia,
  type CallMediaLease,
  type CallMediaState,
} from '../../src/modules/calls/domain/call-media.js';
import { PostgresCallMediaStore } from '../../src/modules/calls/infrastructure/call-media-adapter.js';
import {
  DatabaseUnavailableError,
  TransactionBusyError,
} from '../../src/platform/database/transaction-runner.js';
import { MediaFixture } from '../fixtures/call-media-postgres.js';
import { openDatabaseFixture, type DatabaseFixture } from '../fixtures/database.js';

function replacement(state: Extract<CallMediaState, { kind: 'ticket' }>): CallMediaLease {
  const { target, binding, callRevision } = state;
  return {
    kind: 'lease',
    target,
    binding,
    callRevision,
    leaseId: randomUUID(),
    expiresAt: Date.now() + 10_000,
  };
}

describe('MB4-064 PostgreSQL scoped media CAS', () => {
  let db: DatabaseFixture;
  let f: MediaFixture;
  let close: DatabaseFixture['close'] | undefined;

  beforeAll(async () => {
    db = await openDatabaseFixture('generated');
    close = db.close;
    const { rows } = await db.admin.query<{ ready: boolean }>(`
      select relrowsecurity and relforcerowsecurity
        and has_table_privilege('mb4_runtime', oid, 'SELECT')
        and has_table_privilege('mb4_runtime', oid, 'INSERT')
        and not has_table_privilege('mb4_runtime', oid, 'DELETE,TRUNCATE') as ready
      from pg_class where oid = 'calls.media_epochs'::regclass
    `);
    expect(rows[0]?.ready).toBe(true);
  });
  afterAll(async () => {
    await close?.();
  });
  beforeEach(() => {
    f = new MediaFixture(db);
  });

  it('replaces the digest once and keeps the original revision through renewal', async () => {
    const ticket = await f.issued();
    const state = await f.requireTicket();
    expect(state.digest).toBe(createHash('sha256').update(ticket).digest('hex'));
    expect(JSON.stringify(state).includes(ticket)).toBe(false);

    const results = await Promise.allSettled([
      f.media.consume(f.access, ticket),
      f.media.consume(f.access, ticket),
    ]);
    const winner = results.find((result) => result.status === 'fulfilled');
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(f.effects).toEqual(['open']);
    if (winner?.status !== 'fulfilled') throw new Error('Expected a lease');
    f.call = { ...f.call, revision: f.call.revision + 1 };
    await f.media.renew(f.access, winner.value.leaseId);

    const stored = await f.read();
    if (stored?.kind !== 'lease') throw new Error('Missing stored lease');
    expect(stored.expiresAt).toBeGreaterThan(Date.now());
    expect(stored).toEqual({
      kind: 'lease',
      target: f.target,
      binding: state.binding,
      callRevision: state.callRevision,
      leaseId: winner.value.leaseId,
      expiresAt: stored.expiresAt,
    });
    expect(f.effects).toEqual(['open', 'renew']);
  });

  it('rejects another target, changed authority and user cleanup', async () => {
    const ticket = await f.issued();
    await expect(
      f.media.consume({ ...f.access, transportEpoch: randomUUID() }, ticket),
    ).rejects.toThrow(CallDeniedError);
    await expect(f.media.revoke(f.user, f.target)).rejects.toThrow(CallDeniedError);
    f.call = {
      ...f.call,
      owner: { ...f.call.owner, authorityStamp: 'different-group-and-scope-revision' },
    };
    await expect(f.media.consume(f.access, ticket)).rejects.toThrow(CallDeniedError);
    expect((await f.read())?.kind).toBe('ticket');
    expect(f.effects).toEqual([]);
  });

  it.each(['consume', 'revoke'] as const)('serializes a %s-first interleaving', async (first) => {
    const ticket = await f.issued();
    const gate = f.pauseAuthority();
    const consume = () => f.media.consume(f.access, ticket);
    const revoke = () => f.media.revoke(f.service, f.target);
    const one = first === 'consume' ? consume() : revoke();
    await gate.entered;
    const two = first === 'consume' ? revoke() : consume();
    gate.release();
    const executions = await Promise.allSettled([one, two]);
    expect(executions.map(({ status }) => status)).toEqual([
      'fulfilled',
      first === 'consume' ? 'fulfilled' : 'rejected',
    ]);
    expect(f.effects).toEqual(first === 'consume' ? ['open', 'close'] : []);
    expect(await f.read()).toEqual({ kind: 'closed', target: f.target });
  });

  it('retains the tombstone across an independent pool and never permits reissue', async () => {
    await f.media.revoke(f.service, f.target);
    const restarted = await openDatabaseFixture('generated');
    try {
      const store = new PostgresCallMediaStore(restarted.runner, restarted.database);
      await restarted.runner.run(f.request(), async (scope) => {
        expect(await store.find(scope, f.target)).toEqual({ kind: 'closed', target: f.target });
        expect(
          await store.compareAndSet(scope, {
            previous: null,
            next: { kind: 'closed', target: f.target },
          }),
        ).toBe(false);
      });
      await expect(f.issued()).rejects.toThrow(CallDeniedError);
    } finally {
      await restarted.close();
    }
  });

  it('requires the expected row, scope locks and tenant and rolls back on error', async () => {
    await f.issued();
    const previous = await f.requireTicket();
    const next = replacement(previous);
    const validUntil = next.expiresAt;
    const request = f.request();
    await expect(
      db.runner.run({ ...request, locks: request.locks.slice(0, 2) }, (scope) =>
        f.store.compareAndSet(scope, { previous, next, validUntil }),
      ),
    ).rejects.toThrow(DatabaseUnavailableError);

    await expect(
      db.runner.run(request, async (scope) => {
        expect(
          await f.store.compareAndSet(scope, {
            previous: { ...previous, digest: '0'.repeat(64) },
            next,
            validUntil,
          }),
        ).toBe(false);
        expect(await f.store.compareAndSet(scope, { previous, next, validUntil })).toBe(true);
        throw new Error('synthetic rollback');
      }),
    ).rejects.toThrow('synthetic rollback');
    expect(await f.read()).toEqual(previous);
  });

  it('denies foreign writes and hides foreign rows even at the runtime SQL role', async () => {
    await f.issued();
    const foreign = new MediaFixture(db);
    await db.runner
      .run(foreign.request(), async (scope) => {
        await expect(f.store.find(scope, f.target)).rejects.toThrow(CallDeniedError);
        const tenantLock = foreign.request().locks[0];
        if (!tenantLock) throw new Error('Missing tenant lock');
        const connection = db.database.resolve(scope, db.runner.assertActive(scope, tenantLock));
        const seen = await connection.execute(
          sql`select 1 from calls.media_epochs where tenant_id = ${f.target.tenantId}`,
        );
        expect(seen.rows).toHaveLength(0);
        await expect(
          connection.execute(sql`
        insert into calls.media_epochs (tenant_id, account_id, subject_id, conversation_id, call_id, transport_epoch, kind)
        values (${f.target.tenantId}, ${randomUUID()}, ${randomUUID()}, ${randomUUID()}, ${randomUUID()}, ${randomUUID()}, 'closed')
      `),
        ).rejects.toMatchObject({ cause: { code: '42501' } });
      })
      .catch((error: unknown) => {
        // PostgreSQL aborts the transaction on the expected RLS violation.
        if (!(error instanceof DatabaseUnavailableError)) throw error;
      });
    expect((await f.read())?.kind).toBe('ticket');
  });

  it('uses a fresh scope for retry after an advisory lock conflict', async () => {
    const gate = Promise.withResolvers<undefined>();
    const held = Promise.withResolvers<undefined>();
    const blocker = db.runner.run(f.request(), async () => {
      held.resolve(undefined);
      await gate.promise;
    });
    await held.promise;
    try {
      await expect(
        db.runner.run({ ...f.request(), lockWait: 'nowait' }, (scope) =>
          f.store.find(scope, f.target),
        ),
      ).rejects.toThrow(TransactionBusyError);
    } finally {
      gate.resolve(undefined);
      await blocker;
    }
    expect(await f.read()).toBeNull();
    await f.issued();
    expect((await f.read())?.kind).toBe('ticket');
  });

  it('rejects an insert at the cutoff and leaves the epoch empty', async () => {
    const { rows } = await db.admin.query<{ cutoff: string }>(
      'select floor(extract(epoch from clock_timestamp()) * 1000)::text as cutoff',
    );
    const cutoff = Number(rows[0]?.cutoff);
    expect(Number.isSafeInteger(cutoff)).toBe(true);
    const next = {
      kind: 'ticket',
      target: f.target,
      binding: bindCallMedia(f.call, f.access.origin),
      digest: 'a'.repeat(64),
      expiresAt: cutoff + 1000,
      callRevision: f.call.revision,
    } as const;
    const stored = await db.runner.run(f.request(), (scope) =>
      f.store.compareAndSet(scope, { previous: null, next, validUntil: cutoff }),
    );
    expect(stored).toBe(false);
    expect(await f.read()).toBeNull();
  });

  it('rejects an update whose PostgreSQL cutoff expires while its conflicting row is locked', async () => {
    await f.issued();
    const previous = await f.requireTicket();
    const next = replacement(previous);
    const observer = new Client({ connectionString: db.runtimeUrl });
    await observer.connect();
    try {
      const { rows } = await db.admin.query<{ pid: number }>('select pg_backend_pid() as pid');
      const blocker = rows[0]?.pid;
      if (blocker === undefined) throw new Error('Missing PostgreSQL blocker PID');

      await db.admin.query('begin');
      await db.admin.query(
        'select 1 from calls.media_epochs where tenant_id = $1 for no key update',
        [f.target.tenantId],
      );
      const validUntil = Date.now() + 1200;
      const update = db.runner.run(f.request(), (scope) =>
        f.store.compareAndSet(scope, { previous, next, validUntil }),
      );
      let accepted: boolean;
      try {
        await expect
          .poll(
            async () => {
              const state = await observer.query<{ waiting: boolean }>(
                'select exists (select from pg_stat_activity where usename = current_user and $1 = any(pg_blocking_pids(pid))) as waiting',
                [blocker],
              );
              return state.rows[0]?.waiting;
            },
            { interval: 20, timeout: 850 },
          )
          .toBe(true);
        await delay(Math.max(0, validUntil - Date.now()) + 30);
      } finally {
        await db.admin.query('rollback');
        accepted = await update;
      }
      expect(accepted).toBe(false);
    } finally {
      await db.admin.query('rollback');
      await observer.end();
    }
    expect(await f.read()).toEqual(previous);
  });
});
