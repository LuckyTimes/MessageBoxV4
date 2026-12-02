import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { NativeInboundServiceFacade, type NativeInboundServiceOperation } from '#modules/access';
import {
  NativeAccountServiceAdmission,
  type NativeAccountServicePrincipal,
} from '#platform/database/native-account-service';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
@Injectable()
export class InboundIngestPolicy {
  constructor(
    readonly transactions: TransactionRunner,
    private readonly bridge: NativeAccountServiceAdmission,
    private readonly access: NativeInboundServiceFacade,
  ) {}
  principal(proof: unknown): NativeAccountServicePrincipal {
    return this.bridge.resolve(proof);
  }
  request(proof: unknown, locks: LockPlan = []): TransactionRequest {
    const p = this.principal(proof);
    const tenantId = p.origin.tenantId;
    return {
      admission: proof,
      operationId: randomUUID(),
      dbOnlyAttempts: 1,
      locks: [
        { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
        {
          rank: 20,
          namespace: 'connections-account',
          tenantId,
          resourceId: p.origin.accountId,
          mode: 'shared',
        },
        {
          rank: 20,
          namespace: 'messaging-inbound-stream',
          tenantId,
          resourceId: p.origin.accountId,
          mode: 'exclusive',
        },
        ...locks,
      ],
    };
  }
  async guard(
    scope: TransactionScope,
    proof: unknown,
    operation: NativeInboundServiceOperation,
  ): Promise<() => Promise<void>> {
    const request = { operation, target: this.principal(proof) };
    const permission = await this.access.authorize(scope, proof, request);
    return async () => {
      await this.access.revalidate(scope, permission, request);
    };
  }
}
