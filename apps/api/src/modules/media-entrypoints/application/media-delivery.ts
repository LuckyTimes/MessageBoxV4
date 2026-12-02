import { Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import type { PreparedMediaDelivery, MediaDeliveryState } from '#modules/media';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import {
  MediaDeliveryAuthority,
  type DeliveryTarget,
  type DeliverySnapshot,
} from './media-delivery-authority.js';

export interface ActiveMediaDelivery {
  readonly proof: unknown;
  readonly target: DeliveryTarget;
  readonly accounts: readonly string[];
  readonly snapshot: DeliverySnapshot;
  readonly content: PreparedMediaDelivery;
}
export function mediaDeliveryLocks(
  tenantId: string,
  target: DeliveryTarget,
  accounts: readonly string[],
): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    ...[...new Set(accounts)].sort().map((resourceId) => ({
      rank: 20 as const,
      namespace: 'connections-account',
      tenantId,
      resourceId,
      mode: 'shared' as const,
    })),
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: target.subjectId,
      mode: 'exclusive',
    },
    ...(target.messageId === null
      ? []
      : [
          {
            rank: 40 as const,
            namespace: 'messaging-message',
            tenantId,
            resourceId: target.messageId,
            mode: 'exclusive' as const,
          },
        ]),
  ];
}
@Injectable()
export class DeliverMedia {
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly authority: MediaDeliveryAuthority,
  ) {}
  private scoped<T>(
    proof: unknown,
    target: DeliveryTarget,
    accounts: readonly string[],
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    const tenantId = this.authentication.resolve(proof).tenantId;
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'media:delivery',
        locks: mediaDeliveryLocks(tenantId, target, accounts),
      },
      work,
    );
  }
  async open(
    proof: unknown,
    input: Readonly<{
      target: DeliveryTarget;
      range: string | undefined;
      signal: AbortSignal;
    }>,
  ): Promise<ActiveMediaDelivery> {
    input.signal.throwIfAborted();
    const target = Object.freeze({ ...input.target });
    const accounts = await this.scoped(proof, target, [], (scope) =>
      this.authority.discover(scope, proof, target),
    );
    const prepared = await this.scoped(proof, target, accounts, (scope) =>
      this.authority.prepare(scope, proof, { target, range: input.range }),
    );
    return Object.freeze({ proof, target, accounts, ...prepared });
  }
  async publish(
    active: ActiveMediaDelivery,
    signal: AbortSignal,
    write: () => boolean,
  ): Promise<boolean> {
    return this.scoped(active.proof, active.target, active.accounts, async (scope) => {
      await this.authority.checkpoint(scope, active.proof, active.snapshot);
      signal.throwIfAborted();
      return write();
    });
  }
  async describe(
    proof: unknown,
    target: DeliveryTarget,
    publish: (state: MediaDeliveryState) => void,
  ): Promise<void> {
    const accounts = await this.scoped(proof, target, [], (scope) =>
      this.authority.discover(scope, proof, target),
    );
    return this.scoped(proof, target, accounts, async (scope) => {
      const result = await this.authority.describe(scope, proof, target);
      publish(result);
    });
  }
  close(active: ActiveMediaDelivery): void {
    this.authority.retire(active.snapshot);
  }
}
