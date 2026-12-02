import type { NativeInboundEnvelope } from '../domain/provider-inbound-envelope.js';
import { ProviderInboundUnavailableError } from '../domain/provider-inbound.js';

/** Compare instants without discarding PostgreSQL/native sub-millisecond precision. */
function time(value: string): Readonly<{ seconds: number; fraction: string }> {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/u.exec(
    value,
  );
  const [, clock, fraction = '', zone] = match ?? [];
  if (!clock || !zone) throw new ProviderInboundUnavailableError();
  const seconds = Date.parse(clock + zone);
  if (!Number.isFinite(seconds)) throw new ProviderInboundUnavailableError();
  return { seconds, fraction };
}
export function isBeforeCutoff(value: string, cutoff: string): boolean {
  const left = time(value);
  const right = time(cutoff);
  if (left.seconds !== right.seconds) return left.seconds < right.seconds;
  const length = Math.max(left.fraction.length, right.fraction.length);
  return left.fraction.padEnd(length, '0') < right.fraction.padEnd(length, '0');
}
export function requireIgnoredBeforeCutoff(event: NativeInboundEnvelope, cutoff: string): void {
  if (event.kind === 'message') {
    if (isBeforeCutoff(event.payload.occurred_at, cutoff)) return;
  } else if (event.kind === 'contact_story' && isBeforeCutoff(event.payload.occurred_at, cutoff))
    return;
  throw new ProviderInboundUnavailableError();
}
