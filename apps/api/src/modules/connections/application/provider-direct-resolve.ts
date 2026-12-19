import { isDeepStrictEqual } from 'node:util';
import { Injectable, Optional } from '@nestjs/common';
import { z } from 'zod';
import { bounded } from '#platform/database/transaction';
import {
  ProviderAccountUnavailableError,
  type AccountProvider,
} from '../domain/provider-accounts.js';

export type ProviderDirectResolveRoute = Readonly<{
  account: Readonly<{
    tenantId: string;
    accountId: string;
    provider: AccountProvider;
    accountGeneration: number;
    configVersion: number;
    resourceRevision: number;
  }>;
  connectorId: string;
  companyId: string;
  nativeAccountId: string;
  profile: string;
  privateCredentialRef?: string;
}>;
type Address = Readonly<{ kind: 'phone' | 'username'; value: string }>;

export type NativeResolveInput = Readonly<{
  route: ProviderDirectResolveRoute;
  address: Address;
  runtimeEpoch: string;
  signal: AbortSignal;
}>;

export interface ProviderDirectResolveBackend {
  readonly provider: AccountProvider;
  /** Reads local account-bound facts without network calls. */
  current(route: ProviderDirectResolveRoute, kind: Address['kind']): unknown;
  lookup(input: NativeResolveInput): Promise<unknown>;
}

export abstract class NativeProviderDirectResolve {
  abstract supports(provider: AccountProvider): boolean;
  abstract observe(
    route: ProviderDirectResolveRoute,
    kind: Address['kind'],
    signal: AbortSignal,
  ): Promise<unknown>;
  abstract lookup(input: NativeResolveInput): Promise<unknown>;
}

const currentObservation = z.strictObject({
  route: z.unknown(),
  addressKind: z.enum(['phone', 'username']),
  readiness: z.enum(['ready', 'unknown', 'unavailable']),
  runtimeEpoch: z
    .string()
    .min(1)
    .max(128)
    .refine((value) => value.isWellFormed() && !/[\p{Cc}]/u.test(value))
    .nullable(),
  resolve: z.boolean().nullable(),
  startConversation: z.boolean().nullable(),
});
const lookupObservation = z.strictObject({
  route: z.unknown(),
  address: z.unknown(),
  runtimeEpoch: z.string(),
  result: z.unknown(),
});

type DirectResolveState = Readonly<{
  account: ProviderDirectResolveRoute['account'];
  addressKind: Address['kind'];
  readiness: 'ready' | 'unknown' | 'unavailable';
  runtimeEpoch: string | null;
  resolve: boolean | null;
  startConversation: boolean | null;
}>;

function checkedLookup(
  raw: unknown,
  expected: { route: ProviderDirectResolveRoute; address: Address; runtimeEpoch: string },
): unknown {
  const reply = lookupObservation.safeParse(raw);
  if (
    !reply.success ||
    !isDeepStrictEqual(reply.data.route, expected.route) ||
    !isDeepStrictEqual(reply.data.address, expected.address) ||
    reply.data.runtimeEpoch !== expected.runtimeEpoch
  )
    return { status: 'invalid_observation' };
  return reply.data.result;
}

function checkedCurrent(
  raw: unknown,
  route: ProviderDirectResolveRoute,
  kind: Address['kind'],
): DirectResolveState | null {
  const observation = currentObservation.safeParse(raw);
  if (
    !observation.success ||
    !isDeepStrictEqual(observation.data.route, route) ||
    observation.data.addressKind !== kind
  )
    return null;
  const { readiness, runtimeEpoch, resolve, startConversation } = observation.data;
  return Object.freeze({
    account: route.account,
    addressKind: kind,
    readiness,
    runtimeEpoch,
    resolve,
    startConversation,
  });
}

@Injectable()
export class ProviderDirectResolve {
  private readonly backends = new Map<AccountProvider, ProviderDirectResolveBackend>();

  constructor(@Optional() private readonly native?: NativeProviderDirectResolve) {}

  usesNative(route: ProviderDirectResolveRoute): boolean {
    const provider = route.account.provider;
    return !this.backends.has(provider) && this.native?.supports(provider) === true;
  }

  async observeNative(
    route: ProviderDirectResolveRoute,
    kind: Address['kind'],
    signal: AbortSignal,
  ): Promise<DirectResolveState | null> {
    if (!this.usesNative(route) || !this.native) return null;
    const active = AbortSignal.any([signal, AbortSignal.timeout(2000)]);
    try {
      return checkedCurrent(
        await bounded(this.native.observe(route, kind, active), active),
        route,
        kind,
      );
    } catch {
      return null;
    }
  }

  register(backend: ProviderDirectResolveBackend): void {
    if (this.backends.has(backend.provider)) throw new ProviderAccountUnavailableError();
    this.backends.set(backend.provider, backend);
  }

  current(route: ProviderDirectResolveRoute, kind: Address['kind']): DirectResolveState | null {
    const backend = this.backends.get(route.account.provider);
    if (backend?.provider !== route.account.provider) return null;
    try {
      return checkedCurrent(backend.current(route, kind), route, kind);
    } catch {
      return null;
    }
  }

  async lookup(
    route: ProviderDirectResolveRoute,
    address: Address,
    runtimeEpoch: string,
    signal: AbortSignal,
  ): Promise<unknown> {
    const backend = this.backends.get(route.account.provider);
    const active = AbortSignal.any([signal, AbortSignal.timeout(2000)]);
    if (!backend) return this.lookupNative({ route, address, runtimeEpoch, signal: active });
    const before = this.current(route, address.kind);
    if (
      before?.readiness !== 'ready' ||
      before.resolve !== true ||
      before.startConversation !== true ||
      before.runtimeEpoch !== runtimeEpoch ||
      signal.aborted
    )
      return { status: 'unavailable' };
    const raw = await bounded(
      backend.lookup({ route, address, runtimeEpoch, signal: active }),
      active,
    );
    if (!isDeepStrictEqual(this.current(route, address.kind), before))
      return { status: 'invalid_observation' };
    return checkedLookup(raw, { route, address, runtimeEpoch });
  }

  private async lookupNative(input: NativeResolveInput): Promise<unknown> {
    if (input.signal.aborted || !this.native?.supports(input.route.account.provider))
      return { status: 'unavailable' };
    return checkedLookup(await bounded(this.native.lookup(input), input.signal), input);
  }
}
