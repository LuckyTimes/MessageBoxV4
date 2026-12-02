import { z } from 'zod';
import type { InboundSourceSnapshot } from '../application/provider-inbound-source.facade.js';
import { ProviderInboundUnavailableError } from '../domain/provider-inbound.js';
import { captureInboundOrigin } from './provider-inbound-validation.js';

const sourceId = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9:._-]*$/u);
const snapshot = z.strictObject({
  purpose: z.literal('native_account_inbound'),
  origin: z.unknown(),
  runtimeEpoch: z
    .string()
    .min(1)
    .max(256)
    .refine((value) => value.isWellFormed() && !/\p{Cc}/u.test(value)),
  expiresAt: z.iso.datetime({ offset: true }),
});
export function captureSourceId(raw: unknown): string {
  const value = sourceId.safeParse(raw);
  if (!value.success) throw new ProviderInboundUnavailableError();
  return value.data;
}
export function captureSourceSnapshot(raw: unknown): InboundSourceSnapshot {
  const value = snapshot.safeParse(raw);
  if (!value.success || Date.parse(value.data.expiresAt) <= Date.now())
    throw new ProviderInboundUnavailableError();
  return Object.freeze({ ...value.data, origin: captureInboundOrigin(value.data.origin) });
}
