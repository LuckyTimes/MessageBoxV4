import { randomUUID } from 'node:crypto';
import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { MessageBoxApiError, type MessageBoxErrorCode } from '@app/contracts';
import { DomainError, type DomainErrorKind } from '#shared/domain/domain-error';

const serverCorrelation = Symbol('server-correlation');
export function readHttpCorrelation(request: object): string | undefined {
  const descriptor = Object.getOwnPropertyDescriptor(request, serverCorrelation);
  const value: unknown = descriptor?.value;
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
    ? value
    : undefined;
}

const errors = [
  { code: 'VALIDATION_FAILED', status: 413, message: 'Invalid request.' },
  { code: 'VALIDATION_FAILED', status: 422, message: 'Invalid request.' },
  { code: 'AUTHENTICATION_REQUIRED', status: 401, message: 'Authentication required.' },
  { code: 'SESSION_UNAVAILABLE', status: 401, message: 'Session unavailable.' },
  { code: 'ACCESS_DENIED', status: 403, message: 'Access denied.' },
  { code: 'csrf_invalid', status: 403, message: 'Access denied.' },
  { code: 'RESOURCE_UNAVAILABLE', status: 404, message: 'Resource unavailable.' },
  { code: 'VERSION_CONFLICT', status: 409, message: 'Request conflicts with current state.' },
  { code: 'CURSOR_EXPIRED', status: 409, message: 'Cursor expired.' },
  { code: 'SCOPE_CHANGED', status: 409, message: 'Access scope changed.' },
  { code: 'IDEMPOTENCY_CONFLICT', status: 409, message: 'Idempotency conflict.' },
  { code: 'COMMAND_OUTCOME_UNKNOWN', status: 409, message: 'Command outcome unknown.' },
  { code: 'TRANSACTION_BUSY', status: 409, message: 'Transaction busy.' },
  { code: 'LAUNCH_UNAVAILABLE', status: 410, message: 'Launch unavailable.' },
  { code: 'RATE_LIMITED', status: 429, message: 'Too many requests.' },
  { code: 'DEPENDENCY_UNAVAILABLE', status: 503, message: 'Dependency unavailable.' },
  { code: 'OWNERSHIP_CHANGED', status: 409, message: 'Responsibility changed.' },
  { code: 'CLAIM_GROUP_REQUIRED', status: 422, message: 'Choose an available claim group.' },
  { code: 'ALREADY_OWNED', status: 409, message: 'Dialogue already has a responsible operator.' },
  { code: 'ASSIGNMENT_CONFLICT', status: 409, message: 'Dialogue assignment changed.' },
  { code: 'GENERATION_CONFLICT', status: 409, message: 'Dialogue generation changed.' },
  { code: 'DIALOG_ARCHIVED', status: 409, message: 'Dialogue is archived.' },
  { code: 'VERSION_EXHAUSTED', status: 409, message: 'Dialogue version is exhausted.' },
  { code: 'INVALID_READ_REQUEST', status: 422, message: 'Invalid read request.' },
  { code: 'INTERNAL_ERROR', status: 500, message: 'Internal server error.' },
  { code: 'CONSENT_SUPERSEDED', status: 409, message: 'Channel consent superseded.' },
  { code: 'CHANNEL_CHOICE_REQUIRED', status: 409, message: 'Confirm the current channel.' },
  { code: 'ALREADY_BOUND', status: 409, message: 'Conversation is already bound.' },
  { code: 'INVALID_INCLUDE_CALLS', status: 422, message: 'Invalid call history option.' },
] as const;

const statuses: Record<DomainErrorKind, number> = {
  validation: 422,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  gone: 410,
  rate_limited: 429,
  unavailable: 503,
};

export function mapHttpError(
  error: unknown,
  correlationId: string,
): {
  status: number;
  body: MessageBoxApiError;
} {
  const status =
    error instanceof DomainError
      ? statuses[error.kind]
      : error instanceof HttpException
        ? error.getStatus()
        : 500;
  const matching =
    error instanceof DomainError
      ? errors.find((entry) => entry.code === error.code && entry.status === status)
      : undefined;
  const descriptor = matching ?? errors.find((entry) => entry.status === status);
  const safe = descriptor ?? {
    code: 'INTERNAL_ERROR',
    status: 500,
    message: 'Internal server error.',
  };
  // Framework validation uses 400; retain that status with the validation envelope.
  const isBadRequest = error instanceof HttpException && status === 400;
  return {
    status: isBadRequest ? 400 : safe.status,
    body: MessageBoxApiError.parse({
      error: {
        code: isBadRequest ? 'VALIDATION_FAILED' : safe.code,
        message: isBadRequest ? 'Invalid request.' : safe.message,
        correlationId,
      },
    }),
  };
}

@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly correlations = new WeakMap<
    object,
    { correlationId: string; errorCode?: MessageBoxErrorCode }
  >();

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  assignCorrelation(request: object): string {
    const existing = this.correlations.get(request);
    if (existing) return existing.correlationId;
    const assigned = readHttpCorrelation(request);
    const correlationId = assigned ?? randomUUID();
    if (!assigned) {
      Object.defineProperty(request, serverCorrelation, {
        value: correlationId,
        enumerable: false,
        writable: false,
        configurable: false,
      });
    }
    this.correlations.set(request, { correlationId });
    return correlationId;
  }

  errorCode(request: object): MessageBoxErrorCode | undefined {
    return this.correlations.get(request)?.errorCode;
  }

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<object>();
    const context = this.correlations.get(request) ?? {
      correlationId: this.assignCorrelation(request),
    };
    const result = mapHttpError(error, context.correlationId);
    this.correlations.set(request, { ...context, errorCode: result.body.error.code });
    this.adapterHost.httpAdapter.reply(http.getResponse<unknown>(), result.body, result.status);
  }
}
