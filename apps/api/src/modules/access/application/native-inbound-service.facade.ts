import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import {
  NativeAccountServiceAdmission,
  type NativeAccountServicePrincipal,
} from '#platform/database/native-account-service';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessDeniedError } from './access-policy.js';

const operations = ['poll', 'ingest', 'committed_readback', 'ack'] as const;
export type NativeInboundServiceOperation = (typeof operations)[number];
export interface NativeInboundServiceRequest {
  readonly operation: NativeInboundServiceOperation;
  readonly target: NativeAccountServicePrincipal;
}
export interface CheckedNativeInboundServicePermission {
  readonly kind: 'native_account_service';
  readonly purpose: 'native_account_inbound';
  readonly operation: NativeInboundServiceOperation;
  readonly principal: NativeAccountServicePrincipal;
}
const counter = z.int().nonnegative();
const principalSchema = z.strictObject({
  kind: z.literal('native_account_service'),
  purpose: z.literal('native_account_inbound'),
  principalId: z.string().min(1),
  sourceId: z.string().min(1),
  runtimeEpoch: z.string().min(1),
  expiresAt: z.string().min(1),
  workspaceRevision: counter,
  origin: z.strictObject({
    tenantId: z.string().min(1),
    accountId: z.string().min(1),
    provider: z.enum(['telegram', 'whatsapp', 'max']),
    connectorId: z.string().min(1),
    companyId: z.string().min(1),
    nativeAccountId: z.string().min(1),
    profile: z.string().min(1),
    nativeIdentityFingerprint: z.string().min(1),
    accountGeneration: counter,
    configVersion: counter,
    resourceRevision: counter,
    effectiveCutoff: z.string().min(1),
  }),
});
const requestSchema = z.strictObject({
  operation: z.enum(operations),
  target: principalSchema,
});
function capture(request: NativeInboundServiceRequest): NativeInboundServiceRequest {
  const parsed = requestSchema.safeParse(request);
  if (!parsed.success) throw new AccessDeniedError();
  const value = parsed.data;
  return Object.freeze({
    operation: value.operation,
    target: Object.freeze({
      ...value.target,
      origin: Object.freeze(value.target.origin),
    }),
  });
}
function sameTarget(a: NativeAccountServicePrincipal, b: NativeAccountServicePrincipal): boolean {
  // Canonical schema order compares every public binding; input property order is immaterial.
  return JSON.stringify(principalSchema.parse(a)) === JSON.stringify(principalSchema.parse(b));
}
/**
 * Current inbound account/source policy only, never membership, Media target authority,
 * a durable claim, committed-row receipt or provider ACK/dispatch permit.
 * Revalidate the exact request after awaited owning work and at each protected fence.
 */
export abstract class NativeInboundServiceFacade {
  abstract authorize(
    scope: TransactionScope,
    proof: unknown,
    request: NativeInboundServiceRequest,
  ): Promise<object>;
  abstract revalidate(
    scope: TransactionScope,
    permission: unknown,
    request: NativeInboundServiceRequest,
  ): Promise<CheckedNativeInboundServicePermission>;
}
interface Entry {
  readonly scope: TransactionScope;
  readonly proof: unknown;
  readonly request: NativeInboundServiceRequest;
}
@Injectable()
export class CurrentNativeInboundService extends NativeInboundServiceFacade {
  private readonly permissions = new WeakMap<object, Entry>();
  constructor(private readonly admission: NativeAccountServiceAdmission) {
    super();
  }
  async authorize(
    scope: TransactionScope,
    proof: unknown,
    request: NativeInboundServiceRequest,
  ): Promise<object> {
    const entry = Object.freeze({ scope, proof, request: capture(request) });
    await this.check(entry);
    const permission = Object.freeze({});
    this.permissions.set(permission, entry);
    return permission;
  }
  async revalidate(
    scope: TransactionScope,
    permission: unknown,
    request: NativeInboundServiceRequest,
  ): Promise<CheckedNativeInboundServicePermission> {
    if (typeof permission !== 'object' || permission === null) throw new AccessDeniedError();
    const entry = this.permissions.get(permission);
    const input = capture(request);
    if (
      entry?.scope !== scope ||
      entry.request.operation !== input.operation ||
      !sameTarget(entry.request.target, input.target)
    )
      throw new AccessDeniedError();
    return this.check(entry);
  }
  private async check(entry: Entry): Promise<CheckedNativeInboundServicePermission> {
    const principal = await this.admission.revalidate(entry.scope, entry.proof);
    if (!sameTarget(entry.request.target, principal)) throw new AccessDeniedError();
    return Object.freeze({
      kind: 'native_account_service',
      purpose: 'native_account_inbound',
      operation: entry.request.operation,
      principal,
    });
  }
}
