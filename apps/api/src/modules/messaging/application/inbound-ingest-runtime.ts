import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  ProviderInboundSourceRegistration,
  type NativeInboundSource,
  type NativeInboundSourceIssuer,
} from '#modules/connections';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import { InboundCreationOrder } from './inbound-creation-order.js';
import { InboundIngestPolicy } from './inbound-ingest-policy.js';
import { InboundIngest } from './inbound-ingest.js';
type BoundSource = Readonly<{ issuer: NativeInboundSourceIssuer; reference: object }>;
export type InboundRuntimeRegistration = Readonly<{
  sourceId: string;
  source: NativeInboundSource;
  reference: object;
}>;
export abstract class InboundRuntimeRegistrationFacade {
  abstract register(input: InboundRuntimeRegistration): string;
}
export abstract class InboundRuntimeFacade {
  abstract poll(
    credential: string,
    signal: AbortSignal,
  ): Promise<Readonly<{ status: 'acknowledged' | 'unknown'; events: number }>>;
}
@Injectable()
export class RegisteredInboundRuntime
  extends InboundRuntimeFacade
  implements InboundRuntimeRegistrationFacade
{
  private readonly active = new Map<string, BoundSource | null>();
  private readonly registrations = new Map<string, BoundSource>();
  private readonly owners = new WeakMap<
    NativeInboundSource,
    Readonly<{ issuer: NativeInboundSourceIssuer; sourceId: string }>
  >();
  constructor(
    private readonly sources: ProviderInboundSourceRegistration,
    private readonly ingest: InboundIngest,
    private readonly order: InboundCreationOrder,
    private readonly policy: InboundIngestPolicy,
  ) {
    super();
  }
  register(input: InboundRuntimeRegistration): string {
    const owner = this.owners.get(input.source);
    const issuer = owner?.issuer ?? this.registerSource(input);
    if (owner && owner.sourceId !== input.sourceId) throw new InboundIdentityConflictError();
    const credential = randomBytes(32).toString('base64url');
    const registration = Object.freeze({ issuer, reference: input.reference });
    this.registrations.set(credential, registration);
    this.rememberRoute(input, registration);
    return credential;
  }
  private rememberRoute(input: InboundRuntimeRegistration, registration: BoundSource): void {
    // Registration can precede native readiness. Only a renewed service proof can capture a cut.
    try {
      const { origin } = input.source.resolve(input.reference);
      if (origin.provider !== 'telegram') return;
      const key = JSON.stringify([origin.tenantId, origin.accountId]);
      const previous = this.active.get(key);
      if (
        previous === undefined ||
        (previous?.issuer === registration.issuer && previous.reference === registration.reference)
      )
        this.active.set(key, registration);
      else this.active.set(key, null);
    } catch {
      return;
    }
  }
  private registerSource(input: InboundRuntimeRegistration): NativeInboundSourceIssuer {
    let issuer: NativeInboundSourceIssuer | undefined;
    const source = input.source;
    this.sources.register(input.sourceId, {
      bindIssuer: (value) => {
        source.bindIssuer(value);
        issuer = value;
      },
      resolve: (reference) => source.resolve(reference),
      requireCurrent: (scope, reference) => source.requireCurrent(scope, reference),
    });
    if (!issuer) throw new InboundIdentityConflictError();
    this.owners.set(source, Object.freeze({ issuer, sourceId: input.sourceId }));
    return issuer;
  }
  async captureCommitted(
    tenantId: string,
    accounts: readonly string[],
    boundaryId: string,
  ): Promise<void> {
    // The deletion is committed. A disconnected source retries its missing cut on the next poll.
    await Promise.allSettled(
      accounts.map(async (accountId) => {
        const registration = this.active.get(JSON.stringify([tenantId, accountId]));
        if (!registration) return;
        const proof = await registration.issuer.renew(registration.reference);
        const { origin } = this.policy.principal(proof);
        if (origin.tenantId === tenantId && origin.accountId === accountId)
          await this.order.capture(proof, AbortSignal.timeout(5000), boundaryId);
      }),
    );
  }
  async poll(
    credential: string,
    signal: AbortSignal,
  ): Promise<Readonly<{ status: 'acknowledged' | 'unknown'; events: number }>> {
    const registration = this.registrations.get(credential);
    if (!registration) throw new InboundIdentityConflictError();
    const proof = await registration.issuer.renew(registration.reference);
    const { origin } = this.policy.principal(proof);
    const result = await this.ingest.execute(proof, signal);
    if (origin.provider === 'telegram')
      this.active.set(JSON.stringify([origin.tenantId, origin.accountId]), registration);
    return result;
  }
}
