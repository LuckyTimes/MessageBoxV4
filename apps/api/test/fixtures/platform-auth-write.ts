import { randomUUID, randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { DatabaseFixture } from './database.js';
import {
  PlatformScopeRegistry,
  PinnedPlatformStatements,
  PostgresPlatformControlDatabase,
} from '../../src/platform/database/platform-control.adapter.js';
import {
  PinnedPlatformSessionWrites,
  PostgresPlatformSessionWrites,
} from '../../src/platform/database/platform-session-write.adapter.js';
import {
  PlatformSessionActivationWorkflow,
  PlatformSessionTerminationWorkflow,
  type PlatformSessionActivationIdentity,
} from '../../src/platform/database/platform-session-write.js';
import type { PlatformControlScope } from '../../src/platform/database/platform-control.js';
import {
  platformSessionIssueSql,
  platformSessionRevokeSql,
  platformSessionCurrentSql,
  platformBootstrapCurrentSql,
  platformBootstrapConsumeSql,
  parsePlatformSession,
} from '../../src/modules/identity/infrastructure/persistence/platform-session-lookup.js';

const bootstrap = z.object({ consumed: z.boolean(), is_unexpired: z.boolean() });
export const hash = (): string => randomBytes(32).toString('hex');
type Hook = (scope: PlatformControlScope) => Promise<void>;

export class TechnicalActivation extends PlatformSessionActivationWorkflow {
  readonly intent = Object.freeze({});
  readonly principalId = randomUUID();
  readonly sessionId = randomUUID();
  readonly sessionDigest = hash();
  readonly csrf = Buffer.alloc(32, 7);
  readonly predecessorDigest = hash();
  lastScope: PlatformControlScope | undefined;
  consumed = false;
  validations = 0;
  activations = 0;
  before: Hook = () => Promise.resolve();
  after: Hook = () => Promise.resolve();
  constructor(
    readonly database: PostgresPlatformControlDatabase,
    readonly bootstrapDigest: string,
  ) {
    super();
  }
  resolve(intent: unknown): PlatformSessionActivationIdentity {
    if (intent !== this.intent) throw new Error('Unknown technical intent');
    return {
      principalId: this.principalId,
      sessionDigest: this.sessionDigest,
      bootstrapDigest: this.bootstrapDigest,
      predecessorDigest: this.predecessorDigest,
    };
  }
  async revalidate(scope: PlatformControlScope): Promise<void> {
    this.lastScope = scope;
    this.validations += 1;
    await this.before(scope);
    const rows = await this.database.execute(scope, 'identity.platform-bootstrap.current', [
      Buffer.from(this.bootstrapDigest, 'hex'),
    ]);
    const row = bootstrap.parse(rows[0]);
    if (!row.is_unexpired || row.consumed !== this.consumed)
      throw new Error('Bootstrap unavailable');
    if (this.consumed) await this.requireCurrent(scope);
  }
  async activate(scope: PlatformControlScope): Promise<void> {
    this.activations += 1;
    const rows = await this.database.execute(scope, 'identity.platform-bootstrap.consume', [
      Buffer.from(this.bootstrapDigest, 'hex'),
      this.csrf,
    ]);
    if (rows.length !== 1) throw new Error('Already consumed');
    await this.database.execute(scope, 'identity.platform-session.issue', this.issueParameters());
    await this.database.execute(scope, 'identity.platform-session.revoke', [
      this.principalId,
      Buffer.from(this.predecessorDigest, 'hex'),
    ]);
    this.consumed = true;
    await this.after(scope);
  }
  issueParameters(): readonly unknown[] {
    return [
      this.sessionId,
      this.principalId,
      Buffer.from(this.sessionDigest, 'hex'),
      this.csrf,
      '1',
      '1',
      '1',
    ];
  }
  async requireCurrent(scope: PlatformControlScope): Promise<void> {
    const current = parsePlatformSession(
      await this.database.execute(scope, 'identity.platform-session.current', [
        this.principalId,
        Buffer.from(this.sessionDigest, 'hex'),
      ]),
    );
    if (!current?.is_unexpired || current.revoked_at !== null)
      throw new Error('Session unavailable');
  }
}

export class TechnicalTermination extends PlatformSessionTerminationWorkflow {
  readonly intent = Object.freeze({});
  revoked = false;
  before: Hook = () => Promise.resolve();
  constructor(readonly activation: TechnicalActivation) {
    super();
  }
  resolve(intent: unknown): Readonly<{ principalId: string; sessionDigest: string }> {
    if (intent !== this.intent) throw new Error('Unknown termination intent');
    return {
      principalId: this.activation.principalId,
      sessionDigest: this.activation.sessionDigest,
    };
  }
  async revalidate(scope: PlatformControlScope): Promise<void> {
    await this.before(scope);
    const current = parsePlatformSession(
      await this.activation.database.execute(scope, 'identity.platform-session.current', [
        this.activation.principalId,
        Buffer.from(this.activation.sessionDigest, 'hex'),
      ]),
    );
    if (!current?.is_unexpired || (current.revoked_at !== null) !== this.revoked)
      throw new Error('Revocation changed');
  }
  async terminate(scope: PlatformControlScope): Promise<void> {
    const rows = await this.activation.database.execute(scope, 'identity.platform-session.revoke', [
      this.activation.principalId,
      Buffer.from(this.activation.sessionDigest, 'hex'),
    ]);
    if (rows.length !== 1) throw new Error('Missing session');
    this.revoked = true;
  }
}

export function scenario(fixture: DatabaseFixture, bootstrapDigest = hash()): Scenario {
  const scopes = new PlatformScopeRegistry();
  const statements = new PinnedPlatformStatements();
  statements.register('identity.platform-session.issue', platformSessionIssueSql);
  statements.register('identity.platform-session.revoke', platformSessionRevokeSql);
  statements.register('identity.platform-session.current', platformSessionCurrentSql);
  statements.register('identity.platform-bootstrap.current', platformBootstrapCurrentSql);
  statements.register('identity.platform-bootstrap.consume', platformBootstrapConsumeSql);
  const database = new PostgresPlatformControlDatabase(scopes, statements);
  const workflows = new PinnedPlatformSessionWrites();
  const activation = new TechnicalActivation(database, bootstrapDigest);
  const termination = new TechnicalTermination(activation);
  workflows.registerActivation(activation);
  workflows.registerTermination(termination);
  const executor = new PostgresPlatformSessionWrites(fixture.pool, scopes, workflows);
  return { scopes, statements, database, workflows, activation, termination, executor };
}
export type Scenario = Readonly<{
  scopes: PlatformScopeRegistry;
  statements: PinnedPlatformStatements;
  database: PostgresPlatformControlDatabase;
  workflows: PinnedPlatformSessionWrites;
  activation: TechnicalActivation;
  termination: TechnicalTermination;
  executor: PostgresPlatformSessionWrites;
}>;
export async function seed(fixture: DatabaseFixture, test: Scenario): Promise<void> {
  await fixture.admin.query(
    `INSERT INTO identity.local_auth_bootstraps
    (token_hash,csrf_hash,ip_digest,created_at,expires_at)
    VALUES ($1,$2,$2,now(),now()+interval '15 minutes')
    ON CONFLICT DO NOTHING`,
    [Buffer.from(test.activation.bootstrapDigest, 'hex'), test.activation.csrf],
  );
  await fixture.admin.query(
    `INSERT INTO identity.platform_auth_sessions
    (id,principal_id,token_hash,csrf_hash,credential_revision,auth_revision,grant_revision,row_version,created_at,updated_at,expires_at)
    VALUES ($1,$2,$3,$4,1,1,1,1,now(),now(),now()+interval '12 hours')`,
    [
      randomUUID(),
      test.activation.principalId,
      Buffer.from(test.activation.predecessorDigest, 'hex'),
      test.activation.csrf,
    ],
  );
}
export async function persisted(
  fixture: DatabaseFixture,
  test: Scenario,
): Promise<
  Readonly<{
    consumed: boolean | undefined;
    issued: boolean;
    predecessorRevoked: boolean | undefined;
  }>
> {
  const a = test.activation;
  const boot = await fixture.admin.query<{ consumed: boolean }>(
    'SELECT consumed_at IS NOT NULL AS consumed FROM identity.local_auth_bootstraps WHERE token_hash=$1',
    [Buffer.from(a.bootstrapDigest, 'hex')],
  );
  const sessions = await fixture.admin.query<{ token: string; revoked: boolean }>(
    "SELECT encode(token_hash,'hex') AS token, revoked_at IS NOT NULL AS revoked FROM identity.platform_auth_sessions WHERE principal_id=$1",
    [a.principalId],
  );
  return {
    consumed: boot.rows[0]?.consumed,
    issued: sessions.rows.some((r) => r.token === a.sessionDigest),
    predecessorRevoked: sessions.rows.find((r) => r.token === a.predecessorDigest)?.revoked,
  };
}
