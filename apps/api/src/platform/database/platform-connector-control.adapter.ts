import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { PostgresAdvisoryLocks } from './advisory-lock.adapter.js';
import { executeControlWrite } from './control-write.transaction.js';
import {
  PlatformScopeRegistry,
  platformPrincipalLock,
  type PlatformEntry,
} from './platform-control.adapter.js';
import type { PlatformControlRows, PlatformControlScope } from './platform-control.js';
import type { PostgresPlatformConnectorStatements } from './platform-connector-statements.js';
import {
  PlatformConnectorControl,
  platformConnectorKey,
  type PlatformConnectorKey,
  type PlatformConnectorMode,
  type PlatformConnectorControlRequest,
} from './platform-connector-control.js';
import { PinnedPlatformWorkflows } from './platform-provisioning.adapter.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { DatabasePool, type Checkout } from './transaction.js';

const budgetMs = 5000;
const identitySchema = z.strictObject({
  principalId: z.uuid(),
  sessionDigest: z.string().regex(/^[0-9a-f]{64}$/u),
});

export class PostgresPlatformConnectorControl extends PlatformConnectorControl {
  private readonly locks = new PostgresAdvisoryLocks();

  constructor(
    private readonly pool: DatabasePool,
    private readonly scopes: PlatformScopeRegistry,
    private readonly workflows: PinnedPlatformWorkflows,
    private readonly database: PostgresPlatformConnectorStatements,
  ) {
    super();
  }

  async run<T>(
    request: PlatformConnectorControlRequest,
    work: (scope: PlatformControlScope) => Promise<T>,
  ): Promise<T> {
    const { proof, key, mode, signal } = request;
    const connector = platformConnectorKey.safeParse(key);
    if (!connector.success) throw new DatabaseUnavailableError();
    const verifier = this.workflows.requireVerifier();
    const identity = identitySchema.safeParse(verifier.resolve(proof));
    if (!identity.success) throw new DatabaseUnavailableError();

    const deadline = performance.now() + budgetMs;
    return executeControlWrite(this.pool, budgetMs, signal, async (checkout) => {
      await this.locks.acquire(checkout.client, platformPrincipalLock(identity.data.principalId), {
        session: false,
        signal: checkout.controller.signal,
        deadline: Math.min(deadline, performance.now() + 1000),
      });
      const scope = this.open(checkout, deadline, identity.data, { key: connector.data, mode });
      try {
        await verifier.revalidate(scope, proof);
        const result = await work(scope);
        await verifier.revalidate(scope, proof);
        this.scopes.entry(scope);
        return result;
      } finally {
        this.scopes.close(scope);
      }
    });
  }

  async readSelection(
    key: PlatformConnectorKey,
    signal: AbortSignal,
  ): Promise<PlatformControlRows> {
    const connector = platformConnectorKey.safeParse(key);
    if (!connector.success) throw new DatabaseUnavailableError();
    const deadline = performance.now() + budgetMs;
    return this.pool.independentControlRead(() =>
      executeControlWrite(this.pool, budgetMs, signal, async (checkout) => {
        const scope = this.open(
          checkout,
          deadline,
          { principalId: '', sessionDigest: '' },
          { key: connector.data, mode: 'runtime' },
        );
        try {
          return await this.database.execute(scope, 'read', [
            connector.data.provider,
            connector.data.connectorId,
          ]);
        } finally {
          this.scopes.close(scope);
        }
      }),
    );
  }

  private open(
    checkout: Checkout,
    deadline: number,
    identity: Pick<PlatformEntry, 'principalId' | 'sessionDigest'>,
    lane: Readonly<{ key: PlatformConnectorKey; mode: PlatformConnectorMode | 'runtime' }>,
  ): PlatformControlScope {
    const scope = this.scopes.open(
      {
        checkout,
        deadline,
        signal: checkout.controller.signal,
        ...identity,
        stage: 'connector-configuration',
        deploymentId: '',
        intentKey: '',
        completionOperationId: null,
        ledgerCompleted: false,
        reservation: null,
      },
      randomUUID(),
    );
    this.database.bind(scope, lane.key, lane.mode);
    return scope;
  }
}
