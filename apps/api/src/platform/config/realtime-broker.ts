import { z } from 'zod';
import { InvalidConfigurationError } from './app-config.js';

const key = z.string().regex(/^[A-Za-z0-9_-]{43}$/u);
const settings = z
  .strictObject({
    apiOrigin: z.url({ protocol: /^https?$/u }).refine((value) => new URL(value).origin === value),
    apiKey: key,
    proxyKey: key,
    signingKey: key,
    ttlSeconds: z.int().positive(),
    tenants: z.array(z.uuid().toLowerCase()).nonempty(),
  })
  .refine(({ apiKey, proxyKey, signingKey }) => new Set([apiKey, proxyKey, signingKey]).size === 3);

export type CabinetBrokerConfig = Readonly<z.infer<typeof settings>>;

/** Only an explicitly configured cabinet process owns broker delivery and privacy partitions. */
export function readRealtimeBroker(): CabinetBrokerConfig | undefined {
  const raw = process.env['MESSAGEBOX_REALTIME_BROKER'];
  if (raw === undefined) return undefined;
  try {
    const value: unknown = JSON.parse(raw);
    return settings.parse(value);
  } catch {
    throw new InvalidConfigurationError('Invalid configuration key MESSAGEBOX_REALTIME_BROKER');
  }
}
