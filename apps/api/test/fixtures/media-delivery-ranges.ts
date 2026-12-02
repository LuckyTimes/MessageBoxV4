import { it, expect } from 'vitest';
import {
  deliveryRange,
  InvalidMediaRangeError,
} from '../../src/modules/media/domain/media-delivery.js';
import { projectAttachmentEcho, type AttachmentEchoCandidate } from '#modules/media';
import { BoundedMediaDeliveryRepresentation } from '../../src/modules/media/infrastructure/media-delivery-adapter.js';

function pair(): readonly AttachmentEchoCandidate[] {
  return [
    {
      id: 'local',
      origin: 'local',
      available: true,
      provider: 'max',
      canonicalOutboundId: 'accepted',
      acceptedProviderMessageId: 'native',
      providerMessageId: null,
    },
    {
      id: 'remote',
      origin: 'remote',
      available: true,
      provider: 'max',
      canonicalOutboundId: 'accepted',
      acceptedProviderMessageId: null,
      providerMessageId: 'native',
    },
  ];
}
export function registerDeliveryRanges(): void {
  registerRanges();
  registerSignatures();
  registerEcho();
}

function registerRanges(): void {
  it.each([
    [undefined, 200, 0, 10],
    ['bytes=0-0', 206, 0, 1],
    ['bytes=9-9', 206, 9, 1],
    ['bytes=3-', 206, 3, 7],
    ['bytes=-3', 206, 7, 3],
    ['bytes=-99', 206, 0, 10],
    ['bytes=7-99', 206, 7, 3],
  ] as const)('range %s has exact bounded offsets', (header, status, start, length) => {
    expect(deliveryRange(10, header)).toEqual({ status, start, length, total: 10 });
  });
  it.each([
    'bytes=10-',
    'bytes=4-3',
    'bytes=-0',
    'bytes=-',
    'bytes=0-1,3-4',
    'bytes= 0-1',
    'items=0-1',
    'bytes=9007199254740992-',
    'bytes=0-9007199254740992',
    'bytes=1.5-2',
    'bytes=+1-2',
    'bytes=0--1',
  ])('range %s refuses instead of wrapping', (header) => {
    expect(() => deliveryRange(10, header)).toThrow(InvalidMediaRangeError);
  });
  it('defines empty representation without admitting empty persisted files', () => {
    expect(deliveryRange(0, undefined)).toEqual({ status: 200, start: 0, length: 0, total: 0 });
    expect(() => deliveryRange(0, 'bytes=0-')).toThrow(InvalidMediaRangeError);
  });
}

function registerSignatures(): void {
  it.each([
    ['image/png', [137, 80, 78, 71, 13, 10, 26, 10]],
    ['image/jpeg', [255, 216, 255]],
    ['image/gif', [71, 73, 70, 56, 57, 97]],
    ['audio/ogg', [79, 103, 103, 83]],
    ['video/webm', [26, 69, 223, 163]],
    ['application/pdf', [37, 80, 68, 70, 45]],
    ['application/octet-stream', [60, 115, 99, 114, 105, 112, 116]],
  ] as const)('allowlists actual signature %s', (mime, bytes) => {
    const prepared = new BoundedMediaDeliveryRepresentation().prepare(
      {
        id: 'owned',
        filename: 'document',
        mime: 'application/octet-stream',
        sha256: 'unused',
        bytes: Uint8Array.from(bytes),
      },
      undefined,
    );
    expect(prepared.mime).toBe(mime);
  });
}

function registerEcho(): void {
  it('projects only the proven accepted MAX pair and preserves source objects', () => {
    const original = pair();
    expect(projectAttachmentEcho(original)).toEqual([original[0]]);
    expect(original).toHaveLength(2);
    expect(projectAttachmentEcho([...original].reverse())).toEqual([original[0]]);
  });
  it.each([
    'missing-local',
    'ambiguous',
    'foreign-canonical',
    'new-native-id',
    'not-accepted',
    'other-provider',
    'malformed-duplicate',
  ])('keeps remote fallback for %s', (mode) => {
    const original = alteredPair(mode);
    expect(projectAttachmentEcho(original)).toEqual(original);
  });
}

function alteredPair(mode: string): readonly AttachmentEchoCandidate[] {
  const [local, remote] = pair();
  if (!local || !remote) throw new Error('Missing fixture pair');
  switch (mode) {
    case 'missing-local':
      return [{ ...local, available: false }, remote];
    case 'ambiguous':
      return [local, remote, { ...remote, id: 'second' }];
    case 'foreign-canonical':
      return [local, { ...remote, canonicalOutboundId: 'other' }];
    case 'new-native-id':
      return [local, { ...remote, providerMessageId: 'new' }];
    case 'not-accepted':
      return [{ ...local, acceptedProviderMessageId: null }, remote];
    case 'other-provider':
      return [{ ...local, provider: 'telegram' }, remote];
    default:
      return [local, remote, remote];
  }
}
