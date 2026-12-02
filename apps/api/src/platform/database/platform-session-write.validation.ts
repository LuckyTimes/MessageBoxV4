import { z } from 'zod';
import type { PlatformEntry } from './platform-control.adapter.js';
import type { PlatformControlOperation } from './platform-control.js';
import { DatabaseUnavailableError } from './transaction-runner.js';

const operations = [
  'identity.platform-session.issue',
  'identity.platform-session.revoke',
  'identity.platform-bootstrap.current',
  'identity.platform-bootstrap.consume',
] as const;
type WriteOperation = (typeof operations)[number];
export function isSessionWriteOperation(
  operation: PlatformControlOperation,
): operation is WriteOperation {
  return operations.some((value) => value === operation);
}
const hash = z.instanceof(Buffer).refine((value) => value.length === 32);
const revision = z
  .string()
  .regex(/^[1-9][0-9]*$/)
  .refine((value) => value.length <= 19 && BigInt(value) <= 9223372036854775807n);
const issue = z.tuple([z.uuid(), z.uuid(), hash, hash, revision, revision, revision]);
function matches(value: unknown, expected: string | null | undefined): boolean {
  return (
    typeof expected === 'string' &&
    Buffer.isBuffer(value) &&
    value.length === 32 &&
    value.toString('hex') === expected
  );
}
function requireActivation(entry: PlatformEntry): void {
  if (entry.stage !== 'session-activate' || !entry.bootstrapDigest)
    throw new DatabaseUnavailableError();
}
function validateIssue(entry: PlatformEntry, parameters: readonly unknown[]): void {
  requireActivation(entry);
  const result = issue.safeParse(parameters);
  if (
    !result.success ||
    result.data[1] !== entry.principalId ||
    !matches(result.data[2], entry.sessionDigest)
  )
    throw new DatabaseUnavailableError();
}
function validateRevoke(entry: PlatformEntry, parameters: readonly unknown[]): void {
  const selected =
    entry.stage === 'session-activate' ? entry.predecessorDigest : entry.sessionDigest;
  if (entry.stage !== 'session-activate' && entry.stage !== 'session-terminate')
    throw new DatabaseUnavailableError();
  if (
    parameters.length !== 2 ||
    parameters[0] !== entry.principalId ||
    !matches(parameters[1], selected)
  )
    throw new DatabaseUnavailableError();
}
function validateBootstrap(
  entry: PlatformEntry,
  operation: WriteOperation,
  parameters: readonly unknown[],
): void {
  requireActivation(entry);
  const consuming = operation === 'identity.platform-bootstrap.consume';
  if (parameters.length !== (consuming ? 2 : 1) || !matches(parameters[0], entry.bootstrapDigest))
    throw new DatabaseUnavailableError();
  if (consuming && !hash.safeParse(parameters[1]).success) throw new DatabaseUnavailableError();
}
export function validateSessionWrite(
  entry: PlatformEntry,
  operation: WriteOperation,
  parameters: readonly unknown[],
): void {
  switch (operation) {
    case 'identity.platform-session.issue':
      validateIssue(entry, parameters);
      return;
    case 'identity.platform-session.revoke':
      validateRevoke(entry, parameters);
      return;
    case 'identity.platform-bootstrap.current':
    case 'identity.platform-bootstrap.consume':
      validateBootstrap(entry, operation, parameters);
      return;
  }
}
export function sessionWriteSelectors(
  entry: PlatformEntry,
  operation: PlatformControlOperation,
): readonly [string, string] {
  if (operation === 'identity.platform-session.issue') return [entry.sessionDigest, ''];
  if (operation === 'identity.platform-session.revoke') {
    const selected =
      entry.stage === 'session-activate' ? entry.predecessorDigest : entry.sessionDigest;
    if (!selected) throw new DatabaseUnavailableError();
    return [selected, ''];
  }
  if (
    operation === 'identity.platform-bootstrap.current' ||
    operation === 'identity.platform-bootstrap.consume'
  )
    return ['', entry.bootstrapDigest ?? ''];
  return ['', ''];
}
