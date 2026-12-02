import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  PlatformSessionWriteRegistration,
  PlatformSessionActivationWorkflow,
  PlatformSessionTerminationWorkflow,
  PlatformSessionActivationPort,
  PlatformSessionTerminationPort,
} from './platform-session-write.js';
import { PlatformScopeRegistry, platformSessionWriteLocks } from './platform-control.adapter.js';
import type { PlatformControlScope } from './platform-control.js';
import { DatabasePool } from './transaction.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { executeControlWrite } from './control-write.transaction.js';
import { PostgresAdvisoryLocks } from './advisory-lock.adapter.js';

const digest = z.string().regex(/^[0-9a-f]{64}$/);
const identity = z.strictObject({ principalId: z.uuid(), sessionDigest: digest });
const activationIdentity = identity.extend({
  bootstrapDigest: digest,
  predecessorDigest: digest.nullable(),
});
type Descriptor = z.infer<typeof activationIdentity> | z.infer<typeof identity>;
type Work =
  | Readonly<{ stage: 'session-activate'; owner: PlatformSessionActivationWorkflow }>
  | Readonly<{ stage: 'session-terminate'; owner: PlatformSessionTerminationWorkflow }>;

export class PinnedPlatformSessionWrites extends PlatformSessionWriteRegistration {
  private activation: PlatformSessionActivationWorkflow | undefined;
  private termination: PlatformSessionTerminationWorkflow | undefined;
  registerActivation(workflow: PlatformSessionActivationWorkflow): void {
    if (this.activation && this.activation !== workflow) throw new DatabaseUnavailableError();
    this.activation = workflow;
  }
  registerTermination(workflow: PlatformSessionTerminationWorkflow): void {
    if (this.termination && this.termination !== workflow) throw new DatabaseUnavailableError();
    this.termination = workflow;
  }
  requireActivation(): PlatformSessionActivationWorkflow {
    if (!this.activation) throw new DatabaseUnavailableError();
    return this.activation;
  }
  requireTermination(): PlatformSessionTerminationWorkflow {
    if (!this.termination) throw new DatabaseUnavailableError();
    return this.termination;
  }
}
function descriptor(work: Work, intent: unknown): Descriptor {
  const schema = work.stage === 'session-activate' ? activationIdentity : identity;
  const result = schema.safeParse(work.owner.resolve(intent));
  if (!result.success) throw new DatabaseUnavailableError();
  if (
    'predecessorDigest' in result.data &&
    result.data.predecessorDigest === result.data.sessionDigest
  )
    throw new DatabaseUnavailableError();
  return Object.freeze({ ...result.data, principalId: result.data.principalId.toLowerCase() });
}

export class PostgresPlatformSessionWrites
  extends PlatformSessionActivationPort
  implements PlatformSessionTerminationPort
{
  private readonly locks = new PostgresAdvisoryLocks();
  constructor(
    private readonly pool: DatabasePool,
    private readonly scopes: PlatformScopeRegistry,
    private readonly workflows: PinnedPlatformSessionWrites,
  ) {
    super();
  }
  activate(intent: unknown, signal?: AbortSignal): Promise<void> {
    return this.execute(
      { stage: 'session-activate', owner: this.workflows.requireActivation() },
      intent,
      signal,
    );
  }
  terminate(intent: unknown, signal?: AbortSignal): Promise<void> {
    return this.execute(
      { stage: 'session-terminate', owner: this.workflows.requireTermination() },
      intent,
      signal,
    );
  }
  private async execute(work: Work, intent: unknown, signal?: AbortSignal): Promise<void> {
    const selected = descriptor(work, intent);
    const deadline = performance.now() + 5000;
    const bootstrapDigest = 'bootstrapDigest' in selected ? selected.bootstrapDigest : undefined;
    const predecessorDigest = 'predecessorDigest' in selected ? selected.predecessorDigest : null;
    await executeControlWrite(this.pool, 5000, signal, async (checkout) => {
      await this.locks.acquire(
        checkout.client,
        platformSessionWriteLocks(selected.principalId, bootstrapDigest),
        {
          session: false,
          signal: checkout.controller.signal,
          deadline: Math.min(deadline, performance.now() + 1000),
        },
      );
      const scope = this.scopes.open(
        {
          checkout,
          deadline,
          signal: checkout.controller.signal,
          principalId: selected.principalId,
          sessionDigest: selected.sessionDigest,
          stage: work.stage,
          bootstrapDigest,
          predecessorDigest,
          deploymentId: '',
          intentKey: '',
          completionOperationId: null,
          ledgerCompleted: false,
          reservation: null,
        },
        randomUUID(),
      );
      try {
        await this.apply(work, scope, intent);
        this.scopes.entry(scope);
      } finally {
        this.scopes.close(scope);
      }
    });
  }
  private async apply(work: Work, scope: PlatformControlScope, intent: unknown): Promise<void> {
    await work.owner.revalidate(scope, intent);
    if (work.stage === 'session-activate') await work.owner.activate(scope, intent);
    else await work.owner.terminate(scope, intent);
    await work.owner.revalidate(scope, intent);
  }
}
