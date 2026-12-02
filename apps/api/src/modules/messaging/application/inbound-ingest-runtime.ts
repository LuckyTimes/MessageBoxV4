import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  ProviderInboundSourceRegistration,
  type NativeInboundSource,
  type NativeInboundSourceIssuer,
} from '#modules/connections';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import { InboundIngest } from './inbound-ingest.js';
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
  private readonly registrations = new Map<
    string,
    Readonly<{ issuer: NativeInboundSourceIssuer; reference: object }>
  >();
  private readonly owners = new WeakMap<
    NativeInboundSource,
    Readonly<{ issuer: NativeInboundSourceIssuer; sourceId: string }>
  >();
  constructor(
    private readonly sources: ProviderInboundSourceRegistration,
    private readonly ingest: InboundIngest,
  ) {
    super();
  }
  register(input: InboundRuntimeRegistration): string {
    const owner = this.owners.get(input.source);
    const issuer = owner?.issuer ?? this.registerSource(input);
    if (owner && owner.sourceId !== input.sourceId) throw new InboundIdentityConflictError();
    const credential = randomBytes(32).toString('base64url');
    this.registrations.set(credential, Object.freeze({ issuer, reference: input.reference }));
    return credential;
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
  async poll(
    credential: string,
    signal: AbortSignal,
  ): Promise<Readonly<{ status: 'acknowledged' | 'unknown'; events: number }>> {
    const registration = this.registrations.get(credential);
    if (!registration) throw new InboundIdentityConflictError();
    const proof = await registration.issuer.renew(registration.reference);
    return this.ingest.execute(proof, signal);
  }
}
