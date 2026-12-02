import { describe, expect, it } from 'vitest';
import { HttpException } from '@nestjs/common';
import { MessageBoxApiError } from '@app/contracts';
import { DomainError, type DomainErrorKind } from '#shared/domain/domain-error';
import { mapHttpError } from './errors.js';

const correlationId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

class SyntheticError extends DomainError {
  constructor(
    readonly code: string,
    readonly kind: DomainErrorKind,
  ) {
    super('MARKER_SECRET');
  }
}

describe('safe HTTP errors', () => {
  it.each([
    [400, 'VALIDATION_FAILED'],
    [401, 'AUTHENTICATION_REQUIRED'],
    [403, 'ACCESS_DENIED'],
    [404, 'RESOURCE_UNAVAILABLE'],
    [409, 'VERSION_CONFLICT'],
    [410, 'LAUNCH_UNAVAILABLE'],
    [422, 'VALIDATION_FAILED'],
    [429, 'RATE_LIMITED'],
    [503, 'DEPENDENCY_UNAVAILABLE'],
  ])('preserves framework status %i without reflecting its payload', (status, code) => {
    const result = mapHttpError(
      new HttpException({ message: 'MARKER_SECRET', details: 'MARKER_SECRET' }, status),
      correlationId,
    );
    expect(result.status).toBe(status);
    expect(result.body.error.code).toBe(code);
    expect(MessageBoxApiError.safeParse(result.body).success).toBe(true);
    expect(JSON.stringify(result.body)).not.toContain('MARKER_SECRET');
  });

  it('preserves an admitted domain code and drops its raw error', () => {
    const result = mapHttpError(
      new SyntheticError('COMMAND_OUTCOME_UNKNOWN', 'conflict'),
      correlationId,
    );
    expect(result.status).toBe(409);
    expect(result.body.error).toEqual({
      code: 'COMMAND_OUTCOME_UNKNOWN',
      message: 'Command outcome unknown.',
      correlationId,
    });
  });

  it('maps unknown domain codes to the safe kind fallback', () => {
    const result = mapHttpError(
      new SyntheticError('SECRET_CUSTOM_CODE', 'forbidden'),
      correlationId,
    );
    expect(result.body.error.code).toBe('ACCESS_DENIED');
    expect(JSON.stringify(result.body)).not.toContain('SECRET');
  });

  it('does not allow a domain code to override its status', () => {
    const result = mapHttpError(
      new SyntheticError('LAUNCH_UNAVAILABLE', 'forbidden'),
      correlationId,
    );
    expect(result.status).toBe(403);
    expect(result.body.error.code).toBe('ACCESS_DENIED');
  });

  it('redacts an unknown exception and its cause', () => {
    const result = mapHttpError(
      new Error('MARKER_SECRET', { cause: 'postgres://MARKER_SECRET' }),
      correlationId,
    );
    expect(result.status).toBe(500);
    expect(result.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(result.body)).not.toContain('MARKER_SECRET');
  });
});

describe('safe dialogue command errors', () => {
  it.each([
    ['OWNERSHIP_CHANGED', 'conflict', 409],
    ['CLAIM_GROUP_REQUIRED', 'validation', 422],
    ['ALREADY_OWNED', 'conflict', 409],
    ['ASSIGNMENT_CONFLICT', 'conflict', 409],
    ['GENERATION_CONFLICT', 'conflict', 409],
    ['DIALOG_ARCHIVED', 'conflict', 409],
    ['VERSION_EXHAUSTED', 'conflict', 409],
    ['INVALID_READ_REQUEST', 'validation', 422],
  ] as const)('retains %s without exposing input metadata', (code, kind, status) => {
    const result = mapHttpError(new SyntheticError(code, kind), correlationId);
    expect(result.status).toBe(status);
    expect(result.body.error.code).toBe(code);
    expect(result.body.error.correlationId).toBe(correlationId);
    expect(JSON.stringify(result.body)).not.toContain('MARKER_SECRET');
    expect(
      MessageBoxApiError.safeParse({ error: { ...result.body.error, details: {} } }).success,
    ).toBe(false);
  });
});
