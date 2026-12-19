import { messageBoxAvatarMaxBytes } from '@app/contracts';
import { createHash } from 'node:crypto';
import { crc32, inflateSync } from 'node:zlib';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import type { MaxAvatarImage, VerifiedMaxAvatar } from '../application/avatar-authority.js';

const maxBytes = messageBoxAvatarMaxBytes;
interface Size {
  width: number;
  height: number;
}
function size(width: number, height: number): Size | null {
  return width > 0 && height > 0 && width <= 4096 && height <= 4096 && width * height <= 4_194_304
    ? { width, height }
    : null;
}

// Scan past byte stuffing and restart markers to the next JPEG segment.
function scanEnd(bytes: Buffer, start: number): number {
  let at = start;
  while (at < bytes.length) {
    const next = bytes.indexOf(0xff, at);
    if (next < 0) return bytes.length;
    at = next + 1;
    while (bytes[at] === 0xff) at++;
    const marker = bytes[at++];
    if (marker !== 0 && !(marker !== undefined && marker >= 0xd0 && marker <= 0xd7)) return next;
  }
  return bytes.length;
}
interface Segment {
  marker: number;
  start: number;
  length: number;
}
function validSegment(length: number, remaining: number): boolean {
  return length >= 2 && length <= remaining;
}
function* jpegSegments(bytes: Buffer): Generator<Segment> {
  let at = 2;
  while (at < bytes.length) {
    if (bytes[at++] !== 0xff) return;
    while (bytes[at] === 0xff) at++;
    const marker = bytes.readUInt8(at++);
    if (marker === 0xd9) {
      if (at === bytes.length) yield { marker, start: at, length: 0 };
      return;
    }
    const length = bytes.readUInt16BE(at);
    if ([0, 0xd8].includes(marker) || !validSegment(length, bytes.length - at)) return;
    yield { marker, start: at, length };
    at = marker === 0xda ? scanEnd(bytes, at + length) : at + length;
  }
}
function jpegFrame(bytes: Buffer, start: number, length: number): Size {
  if (length < 8) throw new RangeError('Short JPEG frame');
  const frame = size(bytes.readUInt16BE(start + 5), bytes.readUInt16BE(start + 3));
  if (!frame) throw new RangeError('Invalid JPEG size');
  return frame;
}
function jpegSize(bytes: Buffer): Size | null {
  if (bytes.readUInt16BE(0) !== 0xffd8) return null;
  let frame: Size | null = null;
  let scanned = false;
  for (const { marker, start, length } of jpegSegments(bytes)) {
    if (marker === 0xd9) return scanned ? frame : null;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (frame) return null;
      frame = jpegFrame(bytes, start, length);
    }
    if (marker === 0xda) {
      if (!frame) return null;
      scanned = true;
    }
  }
  return null;
}
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const adam7 = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
] as const;

const channelsByColor = [1, 0, 3, 1, 2, 0, 4];
function bitsPerPixel(header: Buffer): number {
  const depth = header.readUInt8(8),
    color = header.readUInt8(9);
  const channels = channelsByColor[color];
  if (!channels || ![1, 2, 4, 8, 16].includes(depth)) return 0;
  if (color === 3 && depth === 16) return 0;
  if (color !== 0 && color !== 3 && depth < 8) return 0;
  return channels * depth;
}
function scanBytes(frame: Size, header: Buffer): number {
  const bits = bitsPerPixel(header);
  if (!bits || header[10] !== 0 || header[11] !== 0 || ![0, 1].includes(header.readUInt8(12)))
    return 0;
  const passes = header[12] === 1 ? adam7 : [[0, 0, 1, 1] as const];
  let total = 0;
  for (const [x, y, dx, dy] of passes) {
    const w = Math.ceil((frame.width - x) / dx),
      h = Math.ceil((frame.height - y) / dy);
    if (w > 0 && h > 0) total += (1 + Math.ceil((w * bits) / 8)) * h;
  }
  return total;
}
function validChunkTag(tag: string): boolean {
  return /^[A-Za-z]{2}[A-Z][A-Za-z]$/u.test(tag) && !['acTL', 'fcTL', 'fdAT'].includes(tag);
}
function* pngChunks(bytes: Buffer) {
  for (let at = 8; at + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(at);
    const end = at + 8 + length;
    if (end + 4 > bytes.length || crc32(bytes.subarray(at + 4, end)) !== bytes.readUInt32BE(end))
      return;
    const tag = bytes.toString('latin1', at + 4, at + 8);
    if (!validChunkTag(tag)) return;
    if (tag === 'IHDR' && at !== 8) return;
    if (tag === 'IEND' && (length !== 0 || end + 4 !== bytes.length)) return;
    yield { tag, data: bytes.subarray(at + 8, end) };
    at = end + 4;
  }
}
function paletteValid(color: number, depth: number, length: number): boolean {
  return (
    color !== 0 &&
    color !== 4 &&
    length > 0 &&
    length % 3 === 0 &&
    length <= 768 &&
    (color !== 3 || length / 3 <= 2 ** depth)
  );
}
interface PngData {
  blocks: Buffer[];
  phase: 'before' | 'reading' | 'after';
  palette: boolean;
}
function collectPixels(state: PngData, data: Buffer, indexed: boolean): boolean {
  if (state.phase === 'after' || (indexed && !state.palette)) return false;
  state.phase = 'reading';
  if (data.length) state.blocks.push(data);
  return true;
}
function collectPalette(state: PngData, header: Buffer, data: Buffer): boolean {
  if (
    state.phase !== 'before' ||
    state.palette ||
    !paletteValid(header.readUInt8(9), header.readUInt8(8), data.length)
  )
    return false;
  state.palette = true;
  return true;
}
function packedPixels(bytes: Buffer, header: Buffer): Buffer | null {
  const state: PngData = { blocks: [], phase: 'before', palette: false };
  for (const { tag, data } of pngChunks(bytes)) {
    if (tag === 'IEND') return state.blocks.length ? Buffer.concat(state.blocks) : null;
    if (tag === 'IDAT') {
      if (!collectPixels(state, data, header[9] === 3)) return null;
    } else {
      if (state.phase === 'reading') state.phase = 'after';
      if (tag === 'PLTE' && !collectPalette(state, header, data)) return null;
    }
  }
  return null;
}
function pngSize(bytes: Buffer): Size | null {
  if (
    !bytes.subarray(0, 8).equals(pngSignature) ||
    bytes.readUInt32BE(8) !== 13 ||
    bytes.toString('latin1', 12, 16) !== 'IHDR'
  )
    return null;
  const header = bytes.subarray(16, 29);
  const frame = size(header.readUInt32BE(0), header.readUInt32BE(4));
  if (!frame) return null;
  const expected = scanBytes(frame, header);
  if (!expected) return null;
  const packed = packedPixels(bytes, header);
  if (!packed) return null;
  // pngjs processes Adam7 internally without an inflate cap. Confirm exact scan bytes first.
  const raw = inflateSync(packed, { maxOutputLength: expected, rejectGarbageAfterEnd: true });
  return raw.length === expected ? frame : null;
}
function verifiedFrame(bytes: Buffer, mime: 'image/png' | 'image/jpeg'): Size | null {
  const frame = mime === 'image/png' ? pngSize(bytes) : jpegSize(bytes);
  if (!frame) return null;
  const result =
    mime === 'image/png'
      ? PNG.sync.read(bytes, { checkCRC: true })
      : jpeg.decode(bytes, {
          useTArray: true,
          formatAsRGBA: true,
          tolerantDecoding: false,
          maxResolutionInMP: 4.194304,
          maxMemoryUsageInMB: 160,
        });
  return result.width === frame.width &&
    result.height === frame.height &&
    result.data.length === frame.width * frame.height * 4
    ? frame
    : null;
}
export function decodeMaxAvatar(image: MaxAvatarImage): VerifiedMaxAvatar | null {
  const { mime } = image;
  if (
    !(image.bytes instanceof Uint8Array) ||
    image.bytes.length < 1 ||
    image.bytes.length > maxBytes
  )
    return null;
  if (mime !== 'image/png' && mime !== 'image/jpeg') return null;
  const bytes = Buffer.from(image.bytes);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (sha256 !== image.sha256) return null;
  try {
    const frame = verifiedFrame(bytes, mime);
    return frame && Object.freeze({ ...frame, mime, bytes, sha256 });
  } catch {
    return null;
  }
}
