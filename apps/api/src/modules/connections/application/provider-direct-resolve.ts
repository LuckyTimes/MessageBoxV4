import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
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
}>;
type Address = Readonly<{ kind: 'phone' | 'username'; value: string }>;

export interface ProviderDirectResolveBackend {
  readonly provider: AccountProvider;
  /** Local read of account-bound runtime facts; performs no network calls. */
  current(route: ProviderDirectResolveRoute, kind: Address['kind']): unknown;
  lookup(
    input: Readonly<{
      route: ProviderDirectResolveRoute;
      address: Address;
      runtimeEpoch: string;
      signal: AbortSignal;
    }>,
  ): Promise<unknown>;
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

@Injectable()
export class ProviderDirectResolve {
  private readonly backends = new Map<AccountProvider, ProviderDirectResolveBackend>();

  register(backend: ProviderDirectResolveBackend): void {
    if (this.backends.has(backend.provider)) throw new ProviderAccountUnavailableError();
    this.backends.set(backend.provider, backend);
  }

  current(route: ProviderDirectResolveRoute, kind: Address['kind']): DirectResolveState | null {
    const backend = this.backends.get(route.account.provider);
    if (backend?.provider !== route.account.provider) return null;
    try {
      const observation = currentObservation.safeParse(backend.current(route, kind));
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
    const before = this.current(route, address.kind);
    if (
      !backend ||
      before?.readiness !== 'ready' ||
      before.resolve !== true ||
      before.startConversation !== true ||
      before.runtimeEpoch !== runtimeEpoch ||
      signal.aborted
    )
      return { status: 'unavailable' };
    const active = AbortSignal.any([signal, AbortSignal.timeout(2000)]);
    const raw = await bounded(
      backend.lookup({ route, address, runtimeEpoch, signal: active }),
      active,
    );
    if (!isDeepStrictEqual(this.current(route, address.kind), before))
      return { status: 'invalid_observation' };
    return checkedLookup(raw, { route, address, runtimeEpoch });
  }
}
