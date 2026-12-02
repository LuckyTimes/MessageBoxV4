import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade, LocalCookieAuthenticationFacade } from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { AccessFacade, type CurrentAccessProjection } from './access-policy.js';
import { RevocationFacade } from './revocation.js';

export interface CurrentAccessRequest {
  readonly cookie: unknown;
  readonly authorization: unknown;
}
@Injectable()
export class CurrentAccessQuery {
  constructor(
    private readonly access: AccessFacade,
    private readonly revocation: RevocationFacade,
  ) {}
  async execute(scope: TransactionScope, proof: object): Promise<CurrentAccessProjection> {
    const continuation = await this.revocation.capture(
      scope,
      { kind: 'local_cookie', proof },
      'http_read',
    );
    try {
      const context = await this.access.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof,
      });
      const projection = await this.access.currentProjection(scope, context);
      await this.revocation.checkpoint(scope, continuation, 'http_read');
      return projection;
    } finally {
      this.revocation.retire(continuation);
    }
  }
}
@Injectable()
export class CurrentAccessUseCase {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly query: CurrentAccessQuery,
  ) {}
  async execute(request: CurrentAccessRequest): Promise<CurrentAccessProjection> {
    const proof = await this.cookies.verify(request);
    const routing = this.authentication.resolve(proof);
    return this.transactions.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: routing.tenantId,
            resourceId: routing.tenantId,
            mode: 'shared',
          },
        ],
      },
      (scope) => this.query.execute(scope, proof),
    );
  }
}
