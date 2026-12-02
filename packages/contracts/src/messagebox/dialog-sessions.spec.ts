import { describe, expect, it } from 'vitest';
import { MessageBoxSessionCommandRequest } from './dialog-sessions.js';
const input = { action: 'start', expected_version: 0, dialog_generation: 0 };
describe('session command compatibility', () => {
  it('accepts eight UTF-8 bytes encoded by two supplementary codepoints', () => {
    expect(
      MessageBoxSessionCommandRequest.safeParse({ ...input, idempotency_key: '😀😀' }).success,
    ).toBe(true);
  });
  it('rejects a key shorter than eight UTF-8 bytes', () => {
    expect(
      MessageBoxSessionCommandRequest.safeParse({ ...input, idempotency_key: 'ééé' }).success,
    ).toBe(false);
  });
  it('accepts exactly 128 UTF-8 bytes', () => {
    expect(
      MessageBoxSessionCommandRequest.safeParse({ ...input, idempotency_key: '😀'.repeat(32) })
        .success,
    ).toBe(true);
  });
  it('rejects more than 128 UTF-8 bytes despite fewer than 128 characters', () => {
    expect(
      MessageBoxSessionCommandRequest.safeParse({ ...input, idempotency_key: 'é'.repeat(65) })
        .success,
    ).toBe(false);
  });
  it('rejects an unpaired surrogate instead of aliasing its replacement encoding', () => {
    expect(
      MessageBoxSessionCommandRequest.safeParse({ ...input, idempotency_key: 'abcdefgh\ud800' })
        .success,
    ).toBe(false);
  });
  it('requires an explicit generation rather than silently defaulting to zero', () => {
    expect(
      MessageBoxSessionCommandRequest.safeParse({
        action: 'start',
        expected_version: 0,
        idempotency_key: 'abcdefgh',
      }).success,
    ).toBe(false);
  });
  it('preserves the optional assignment precondition', () => {
    expect(
      MessageBoxSessionCommandRequest.parse({ ...input, idempotency_key: 'abcdefgh' })
        .expected_assignment_version,
    ).toBeUndefined();
  });
});
