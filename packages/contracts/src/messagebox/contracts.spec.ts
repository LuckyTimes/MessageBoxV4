import { describe, expect, it } from 'vitest';
import {
  MessageBoxUuid,
  MessageBoxLegacyId,
  MessageBoxExternalId,
  MessageBoxCursor,
  MessageBoxTimestamp,
  MessageBoxConfigVersion,
  MessageBoxAccessRevision,
  MessageBoxSubjectVersion,
  MessageBoxAssignmentVersion,
  MessageBoxDialogGeneration,
  MessageBoxScopeRevision,
  MessageBoxAccountGeneration,
  MessageBoxClientEpoch,
  MessageBoxCorrelationId,
  MessageBoxApiError,
  MessageBoxErrorCode,
  MessageBoxLegacyApiError,
  MessageBoxProvider,
  MessageBoxCapabilitySupport,
  MessageBoxCapabilityReadiness,
  MessageBoxCapabilityReadinessReason,
  MessageBoxCapabilityProvenance,
  MessageBoxRealtimeEvent,
  MessageBoxFrameEvent,
  MessageBoxRenewalRequest,
  MessageBoxLivenessResponse,
  MessageBoxReadinessResponse,
} from '../index.js';

const uuid = '11111111-1111-4111-8111-111111111111';
const baseError = { message: 'Unavailable.', correlationId: uuid };
const frame = { schemaVersion: 1, instanceId: uuid, generation: 1, requestNonce: 'nonce' };
const hint = {
  schemaVersion: 1,
  type: 'state_invalidated',
  eventId: uuid,
  occurredAt: '2026-11-09T00:00:00.123456Z',
};

describe('MessageBox foundation contracts', () => {
  it.each(['-1009007199254740993', '000123', '000123@lid', uuid])(
    'preserves opaque external and legacy value %s without numeric conversion',
    (value) => {
      expect(MessageBoxLegacyId.parse(value)).toBe(value);
      expect(MessageBoxExternalId.parse(value)).toBe(value);
      expect(MessageBoxCursor.parse(value)).toBe(value);
    },
  );
  it.each([123, -100, '', null, undefined])('rejects non-opaque ID %s', (value) => {
    expect(MessageBoxExternalId.safeParse(value).success).toBe(false);
    expect(MessageBoxLegacyId.safeParse(value).success).toBe(false);
  });
  it('validates UUID syntax without claiming tenant authorization', () => {
    expect(MessageBoxUuid.parse(uuid)).toBe(uuid);
    expect(MessageBoxUuid.safeParse('000123').success).toBe(false);
    expect(MessageBoxCorrelationId.safeParse('not-server-uuid').success).toBe(false);
  });
  it('retains microsecond wire precision', () => {
    expect(MessageBoxTimestamp.parse(hint.occurredAt)).toBe(hint.occurredAt);
    expect(MessageBoxTimestamp.safeParse('2026-11-09').success).toBe(false);
  });
  it.each([
    ['config', MessageBoxConfigVersion],
    ['access', MessageBoxAccessRevision],
    ['subject', MessageBoxSubjectVersion],
    ['assignment', MessageBoxAssignmentVersion],
    ['dialog generation', MessageBoxDialogGeneration],
    ['scope', MessageBoxScopeRevision],
    ['account generation', MessageBoxAccountGeneration],
    ['client epoch', MessageBoxClientEpoch],
  ] as const)('requires nonnegative safe integer %s without coercion', (_label, schema) => {
    expect(schema.parse(0)).toBe(0);
    expect(schema.parse(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
    expect(schema.safeParse('1').success).toBe(false);
    expect(schema.safeParse(-1).success).toBe(false);
    expect(schema.safeParse(1.5).success).toBe(false);
    expect(schema.safeParse(Number.MAX_SAFE_INTEGER + 1).success).toBe(false);
  });
  it.each([
    'AUTHENTICATION_REQUIRED',
    'SESSION_UNAVAILABLE',
    'ACCESS_DENIED',
    'RESOURCE_UNAVAILABLE',
    'CURSOR_EXPIRED',
    'SCOPE_CHANGED',
    'VERSION_CONFLICT',
    'IDEMPOTENCY_CONFLICT',
    'COMMAND_OUTCOME_UNKNOWN',
    'TRANSACTION_BUSY',
    'LAUNCH_UNAVAILABLE',
    'VALIDATION_FAILED',
    'RATE_LIMITED',
    'DEPENDENCY_UNAVAILABLE',
    'INTERNAL_ERROR',
  ])('parses recognized error %s with server correlation', (code) => {
    const value = { error: { ...baseError, code } };
    expect(MessageBoxApiError.parse(value)).toEqual(value);
  });
  it('admits the exact read revocation code only in the strict HTTP error envelope', () => {
    const code = 'csrf_invalid';
    const value = { error: { code, message: 'Access denied.', correlationId: uuid } };

    expect(MessageBoxErrorCode.parse(code)).toBe(code);
    expect(MessageBoxApiError.parse(value)).toEqual(value);
    expect(MessageBoxErrorCode.safeParse('CSRF_INVALID').success).toBe(false);
    expect(
      MessageBoxApiError.safeParse({ error: { ...value.error, code: 'CSRF_INVALID' } }).success,
    ).toBe(false);
    expect(MessageBoxApiError.safeParse({ error: { ...value.error, details: {} } }).success).toBe(
      false,
    );
    expect(
      MessageBoxApiError.safeParse({ error: { code, message: value.error.message } }).success,
    ).toBe(false);
    expect(MessageBoxApiError.safeParse({ ...value, accepted_message_ids: [] }).success).toBe(
      false,
    );
    expect(
      MessageBoxFrameEvent.safeParse({ ...frame, type: 'error', errorCode: code }).success,
    ).toBe(false);
  });
  it.each(['COMMAND_OUTCOME_UNKNOWN', 'TRANSACTION_BUSY', 'LAUNCH_UNAVAILABLE'])(
    'does not expose private state or retry instructions for %s',
    (code) => {
      expect(
        MessageBoxApiError.safeParse({
          error: { ...baseError, code, details: { retry: true } },
        }).success,
      ).toBe(false);
    },
  );
  it('requires correlation and rejects unknown codes', () => {
    expect(
      MessageBoxApiError.safeParse({
        error: { code: 'ACCESS_DENIED', message: 'Denied.' },
      }).success,
    ).toBe(false);
    expect(
      MessageBoxApiError.safeParse({
        error: { ...baseError, code: 'FUTURE_CODE' },
      }).success,
    ).toBe(false);
  });
  it('bounds safe validation details and rejects input values', () => {
    const valid = {
      error: {
        ...baseError,
        code: 'VALIDATION_FAILED',
        details: { issues: [{ field: 'subject.name', reason: 'invalid' }] },
      },
    };
    expect(MessageBoxApiError.parse(valid)).toEqual(valid);
    expect(
      MessageBoxApiError.safeParse({
        error: {
          ...valid.error,
          details: { issues: [{ field: 'password', reason: 'invalid', value: 'secret' }] },
        },
      }).success,
    ).toBe(false);
    expect(
      MessageBoxApiError.safeParse({
        error: {
          ...valid.error,
          details: {
            issues: Array.from({ length: 101 }, () => ({ field: 'name', reason: 'invalid' })),
          },
        },
      }).success,
    ).toBe(false);
  });
  it.each(['RATE_LIMITED', 'DEPENDENCY_UNAVAILABLE'])(
    'admits only safe retry delay for %s',
    (code) => {
      expect(
        MessageBoxApiError.safeParse({
          error: { ...baseError, code, details: { retryAfterSeconds: 2 } },
        }).success,
      ).toBe(true);
      expect(
        MessageBoxApiError.safeParse({
          error: { ...baseError, code, details: { retryAfterSeconds: -1 } },
        }).success,
      ).toBe(false);
      expect(
        MessageBoxApiError.safeParse({
          error: { ...baseError, code, details: { retryAfterSeconds: 2, stack: 'secret' } },
        }).success,
      ).toBe(false);
    },
  );
  it('keeps legacy flat launch failure separate and opaque', () => {
    const legacy = {
      code: 'launch_unavailable',
      message: 'Unavailable.',
      retryable: false,
      details: {},
    };
    expect(MessageBoxLegacyApiError.parse(legacy)).toEqual(legacy);
    expect(MessageBoxApiError.safeParse(legacy).success).toBe(false);
    expect(
      MessageBoxLegacyApiError.safeParse({
        error: { ...baseError, code: 'LAUNCH_UNAVAILABLE' },
      }).success,
    ).toBe(false);
  });
  it.each([true, false, null])('preserves exact capability support %s', (support) => {
    expect(MessageBoxCapabilitySupport.parse(support)).toBe(support);
  });
  it.each(['true', 'false', 'null', 0, 1, undefined])('rejects coerced support %s', (support) => {
    expect(MessageBoxCapabilitySupport.safeParse(support).success).toBe(false);
  });
  it('keeps known support during provider unavailability', () => {
    expect(MessageBoxCapabilitySupport.parse(true)).toBe(true);
    expect(MessageBoxCapabilityReadiness.parse('unavailable')).toBe('unavailable');
    expect(MessageBoxCapabilityReadinessReason.parse('provider_unavailable')).toBe(
      'provider_unavailable',
    );
    expect(MessageBoxCapabilityProvenance.parse('advertised')).toBe('advertised');
  });
  it('rejects unknown provider and observation vocabulary', () => {
    expect(MessageBoxProvider.safeParse('future-provider').success).toBe(false);
    expect(MessageBoxCapabilityReadiness.safeParse('available').success).toBe(false);
    expect(MessageBoxCapabilityReadinessReason.safeParse('raw URL').success).toBe(false);
    expect(MessageBoxCapabilityProvenance.safeParse('inferred').success).toBe(false);
  });
  it('accepts minimal invalidation without resource disclosure', () => {
    expect(MessageBoxRealtimeEvent.parse(hint)).toEqual(hint);
    expect(MessageBoxRealtimeEvent.safeParse({ ...hint, subjectId: uuid }).success).toBe(false);
    expect(MessageBoxRealtimeEvent.safeParse({ ...hint, message: 'private' }).success).toBe(false);
  });
  it.each([0, 2, '1', undefined])('rejects unknown event schema version %s', (schemaVersion) => {
    expect(MessageBoxRealtimeEvent.safeParse({ ...hint, schemaVersion }).success).toBe(false);
    expect(MessageBoxFrameEvent.safeParse({ ...frame, type: 'ready', schemaVersion }).success).toBe(
      false,
    );
  });
  it.each(['ready', 'expired', 'revoked'])('accepts bounded lifecycle %s', (type) => {
    expect(MessageBoxFrameEvent.parse({ ...frame, type })).toEqual({ ...frame, type });
  });
  it('allows safe frame error metadata only', () => {
    const value = { ...frame, type: 'error', errorCode: 'ACCESS_DENIED', correlationId: uuid };
    expect(MessageBoxFrameEvent.parse(value)).toEqual(value);
    expect(MessageBoxFrameEvent.safeParse({ ...value, message: 'secret' }).success).toBe(false);
    expect(MessageBoxFrameEvent.safeParse({ ...value, errorCode: 'FUTURE_CODE' }).success).toBe(
      false,
    );
  });
  it.each(['code', 'bearer', 'assertion', 'tenantId', 'callbackUrl'])(
    'rejects %s in frame coordination',
    (field) => {
      expect(
        MessageBoxFrameEvent.safeParse({
          ...frame,
          type: 'ready',
          [field]: 'secret',
        }).success,
      ).toBe(false);
      expect(
        MessageBoxRenewalRequest.safeParse({
          ...frame,
          type: 'renewal_requested',
          renewalSelector: 'selector',
          [field]: 'secret',
        }).success,
      ).toBe(false);
    },
  );
  it('keeps private renewal selector outside public lifecycle union', () => {
    const value = { ...frame, type: 'renewal_requested', renewalSelector: 'selector' };
    expect(MessageBoxRenewalRequest.parse(value)).toEqual(value);
    expect(MessageBoxFrameEvent.safeParse(value).success).toBe(false);
    expect(MessageBoxRenewalRequest.safeParse({ ...value, requestNonce: '' }).success).toBe(false);
  });
  it('distinguishes liveness from readiness without operational details', () => {
    expect(MessageBoxLivenessResponse.parse({ status: 'ok' })).toEqual({ status: 'ok' });
    expect(MessageBoxReadinessResponse.parse({ status: 'ready' })).toEqual({ status: 'ready' });
    expect(MessageBoxReadinessResponse.safeParse({ status: 'ok' }).success).toBe(false);
    expect(MessageBoxLivenessResponse.safeParse({ status: 'ok', database: 'secret' }).success).toBe(
      false,
    );
  });
});
