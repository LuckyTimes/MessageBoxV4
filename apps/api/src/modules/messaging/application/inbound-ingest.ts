import { Injectable } from '@nestjs/common';
import { ProviderInboundFacade, type InboundBatch } from '#modules/connections';
import { InboundCreationOrder } from './inbound-creation-order.js';
import { InboundIngestPolicy } from './inbound-ingest-policy.js';
import {
  InboundIngestRepository,
  type InboundWork,
  type InboundClaim,
} from './inbound-ingest.repository.js';
@Injectable()
export class InboundIngest {
  constructor(
    private readonly policy: InboundIngestPolicy,
    private readonly repository: InboundIngestRepository,
    private readonly provider: ProviderInboundFacade,
    private readonly order: InboundCreationOrder,
  ) {}
  async execute(
    proof: unknown,
    signal: AbortSignal,
  ): Promise<Readonly<{ status: 'acknowledged' | 'unknown'; events: number }>> {
    const request = this.policy.request(proof),
      principal = this.policy.principal(proof);
    const polling = await this.policy.transactions.run(request, async (scope) => {
      const check = await this.policy.guard(scope, proof, 'poll');
      const claim = await this.repository.claim(scope, principal.sourceId, principal.origin);
      await check();
      return {
        claim,
        authorization: this.order.issuer.authorizePoll(scope, {
          origin: principal.origin,
          claimId: claim.claimId,
          claimRevision: claim.revision,
          leaseExpiresAt: claim.leaseExpiresAt,
        }),
      };
    });
    await this.order.capture(proof, signal);
    const resume =
      polling.claim.cursor === null
        ? null
        : this.order.issuer.resume(principal.origin, polling.claim.cursor);
    const batch = await this.provider.poll(
      { ...request, signal },
      polling.authorization,
      resume,
      signal,
    );
    const work = await this.plan(proof, batch, polling.claim);
    const witnesses = await this.order.verify(proof, batch, work, signal);
    const stored = await this.policy.transactions.run(
      this.policy.request(proof, work.locks),
      async (scope) => {
        const check = await this.policy.guard(scope, proof, 'ingest');
        const admitted = await this.order.admit(scope, proof, batch, { work, witnesses });
        await this.repository.persist(scope, admitted, check);
        await check();
        return admitted;
      },
    );
    return this.acknowledge(proof, batch, stored, signal);
  }
  private async plan(
    proof: unknown,
    batch: InboundBatch,
    claim: InboundClaim,
  ): Promise<InboundWork> {
    return this.policy.transactions.run(this.policy.request(proof), async (scope) => {
      const check = await this.policy.guard(scope, proof, 'ingest');
      const work = await this.repository.plan(
        scope,
        this.provider.describe(batch),
        claim,
        this.policy.principal(proof),
      );
      await check();
      return { ...work, batch };
    });
  }
  private async acknowledge(
    proof: unknown,
    batch: InboundBatch,
    work: InboundWork,
    signal: AbortSignal,
  ) {
    const request = this.policy.request(proof, work.locks);
    const result = await this.policy.transactions.withSessionLocks(request, async (handle) => {
      const authorization = await this.policy.transactions.runWithSessionLocks(
        handle,
        request,
        async (scope) => {
          const check = await this.policy.guard(scope, proof, 'committed_readback');
          const rows = await this.repository.readback(scope, work, check);
          await check();
          const ack = await this.policy.guard(scope, proof, 'ack');
          await ack();
          return this.order.issuer.authorizeAcknowledgement(scope, batch, rows);
        },
      );
      const outcome = await this.provider.acknowledgeWithSession(
        { ...request, signal },
        handle,
        authorization,
        signal,
      );
      await this.policy.transactions.runWithSessionLocks(handle, request, async (scope) => {
        const check = await this.policy.guard(scope, proof, 'committed_readback');
        await this.repository.release(scope, work, outcome.status === 'acknowledged');
        await check();
      });
      return outcome;
    });
    return Object.freeze({
      status: result.status,
      events:
        work.view.page.items.length === 0 && work.recovery
          ? work.recovery.eventIds.length
          : work.view.page.items.length,
    });
  }
}
