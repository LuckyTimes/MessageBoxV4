import { z } from 'zod';
import { MessageBoxErrorCode } from '@app/contracts';

export const DiagnosticOperation = z.enum([
  'http',
  'send',
  'revoke',
  'migration',
  'authentication',
  'audit',
  'provider',
]);
export const DiagnosticSurface = z.enum(['api', 'worker', 'integration']);
export const DiagnosticOutcome = z.enum(['started', 'completed', 'failed', 'unavailable']);
export const DiagnosticReason = z.enum([
  'none',
  'invalid_input',
  'access_denied',
  'dependency_unavailable',
  'internal_error',
  'timeout',
  'sink_failure',
]);
const DiagnosticRecord = z.strictObject({
  operation: DiagnosticOperation,
  surface: DiagnosticSurface,
  outcome: DiagnosticOutcome,
  reason: DiagnosticReason,
  errorCode: MessageBoxErrorCode.optional(),
  httpStatus: z.number().int().min(100).max(599).optional(),
});
const OperationContext = z.strictObject({ correlationId: z.uuid() });
export type SafeDiagnosticRecord = z.infer<typeof DiagnosticRecord>;
export type SafeOperationContext = z.infer<typeof OperationContext>;
export type RedactionResult<T> =
  { readonly status: 'safe'; readonly value: T } | { readonly status: 'invalid_input' };

function project(input: unknown, keys: readonly string[]): Record<string, unknown> | null {
  if (typeof input !== 'object' || input === null) return null;
  try {
    const values: Record<string, unknown> = {};
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (!descriptor) continue;
      if (!Object.hasOwn(descriptor, 'value')) return null;
      const value: unknown = descriptor.value;
      if (typeof value !== 'string' && typeof value !== 'number') return null;
      values[key] = value;
    }
    return values;
  } catch {
    return null;
  }
}

export function redactDiagnostic(input: unknown): RedactionResult<SafeDiagnosticRecord> {
  const result = DiagnosticRecord.safeParse(
    project(input, ['operation', 'surface', 'outcome', 'reason', 'httpStatus', 'errorCode']),
  );
  return result.success
    ? { status: 'safe', value: Object.freeze(result.data) }
    : { status: 'invalid_input' };
}

export function redactContext(input: unknown): RedactionResult<SafeOperationContext> {
  const result = OperationContext.safeParse(project(input, ['correlationId']));
  return result.success
    ? { status: 'safe', value: Object.freeze(result.data) }
    : { status: 'invalid_input' };
}
