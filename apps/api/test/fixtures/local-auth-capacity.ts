import { randomBytes } from 'node:crypto';
import type { LocalAuthAcceptanceFixture } from './local-auth-acceptance.js';
import { localAuthBootstrapStatements } from '../../src/modules/identity/infrastructure/persistence/local-auth-bootstrap.statements.js';
import { localLoginAttemptStatements } from '../../src/modules/identity/infrastructure/persistence/local-login-attempts.statements.js';

export type CapacityKind = 'bootstrap' | 'rates';
const table = {
  bootstrap: 'identity.local_auth_bootstraps',
  rates: 'identity.local_login_attempts',
};
const column = { bootstrap: 'token_hash', rates: 'bucket_digest' };
const expired = {
  bootstrap: 'expires_at<=clock_timestamp()',
  rates: "window_started<clock_timestamp()-interval '15 minutes'",
};
export class LocalAuthCapacity {
  private readonly batches: { kind: CapacityKind; prefix: string }[] = [];
  private locked = false;
  constructor(readonly fixture: LocalAuthAcceptanceFixture) {}
  async batch(kind: CapacityKind, count: number, old = false): Promise<string> {
    if (!Number.isInteger(count) || count < 0 || count > 100000)
      throw new Error('Invalid finite batch');
    const prefix = randomBytes(16).toString('hex');
    this.batches.push({ kind, prefix });
    const key = "decode($1||md5(g::text),'hex')";
    const when = "CASE WHEN $3::boolean THEN timestamptz '2000-01-01' ELSE clock_timestamp() END";
    const statement =
      kind === 'bootstrap'
        ? 'WITH moment AS MATERIALIZED (SELECT ' +
          when +
          ' AS now) INSERT INTO identity.local_auth_bootstraps(token_hash,csrf_hash,ip_digest,created_at,expires_at,consumed_at) SELECT ' +
          key +
          ',' +
          key +
          ",decode($1||repeat('0',32),'hex'),m.now,m.now+interval '15 minutes',m.now FROM generate_series(1,$2::int)g CROSS JOIN moment m"
        : 'INSERT INTO identity.local_login_attempts(bucket_digest,attempts,window_started) SELECT ' +
          key +
          ',1,' +
          when +
          ' FROM generate_series(1,$2::int)g';
    await this.fixture.terminal.seed.database.admin.query(statement, [prefix, count, old]);
    return prefix;
  }
  async count(kind: CapacityKind): Promise<number> {
    const where = kind === 'bootstrap' ? ' WHERE expires_at>clock_timestamp()' : '';
    const result = await this.fixture.terminal.seed.database.admin.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM ' + table[kind] + where,
    );
    const n = result.rows[0]?.n;
    if (n === undefined) throw new Error('Missing finite count');
    return n;
  }
  async owned(kind: CapacityKind, prefix: string, expiredOnly = false): Promise<number> {
    const result = await this.fixture.terminal.seed.database.admin.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM ' +
        table[kind] +
        ' WHERE substring(' +
        column[kind] +
        " FROM 1 FOR 16)=decode($1,'hex')" +
        (expiredOnly ? ' AND ' + expired[kind] : ''),
      [prefix],
    );
    const n = result.rows[0]?.n;
    if (n === undefined) throw new Error('Missing owned count');
    return n;
  }
  async fill(kind: CapacityKind, target: number): Promise<string> {
    const current = await this.count(kind);
    if (current > target)
      throw new Error('Synthetic table already exceeds target; no foreign rows removed');
    return this.batch(kind, target - current);
  }
  allocate(kind: CapacityKind): Promise<unknown> {
    return kind === 'bootstrap'
      ? this.fixture.allocateDigest()
      : this.fixture.reserveDigest(randomBytes(32).toString('hex'));
  }
  async lock(kind: CapacityKind): Promise<void> {
    const admin = this.fixture.terminal.seed.database.admin;
    await admin.query('BEGIN');
    this.locked = true;
    await admin.query(
      kind === 'bootstrap'
        ? localAuthBootstrapStatements.allocationLock
        : localLoginAttemptStatements.allocationLock,
    );
  }
  async unlock(commit = true): Promise<void> {
    if (!this.locked) return;
    this.locked = false;
    await this.fixture.terminal.seed.database.admin.query(commit ? 'COMMIT' : 'ROLLBACK');
  }
  async waiters(): Promise<void> {
    const admin = this.fixture.terminal.seed.database.admin;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      await admin.query('SELECT pg_stat_clear_snapshot()');
      const r = await admin.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND usename='mb4_runtime' AND wait_event='advisory' AND query LIKE 'SELECT pg_advisory_xact_lock(hashtextextended%'",
      );
      if ((r.rows[0]?.n ?? 0) >= 2) return;
      await admin.query('SELECT pg_sleep(0.005)');
    }
    throw new Error('Two actual allocation waiters not observed');
  }
  async lastSlot(kind: CapacityKind): Promise<readonly PromiseSettledResult<unknown>[]> {
    await this.allocate(kind);
    await this.fill(kind, 99998);
    await this.lock(kind);
    const results = Promise.allSettled([this.allocate(kind), this.allocate(kind)]);
    try {
      await this.waiters();
      await this.batch(kind, 1);
    } finally {
      await this.unlock();
      await results;
    }
    return results;
  }
  async firstRate(prefix: string): Promise<string> {
    const r = await this.fixture.terminal.seed.database.admin.query<{ hash: string }>(
      "SELECT encode(bucket_digest,'hex') AS hash FROM identity.local_login_attempts WHERE substring(bucket_digest FROM 1 FOR 16)=decode($1,'hex') LIMIT 1",
      [prefix],
    );
    const hash = r.rows[0]?.hash;
    if (!hash) throw new Error('Missing synthetic rate row');
    return hash;
  }
  async clear(): Promise<void> {
    await this.unlock(false);
    for (const b of this.batches) {
      await this.fixture.terminal.seed.database.admin.query(
        'DELETE FROM ' +
          table[b.kind] +
          ' WHERE substring(' +
          column[b.kind] +
          " FROM 1 FOR 16)=decode($1,'hex')",
        [b.prefix],
      );
    }
    this.batches.length = 0;
  }
}
