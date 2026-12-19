import { Buffer } from 'node:buffer';
import { promisify } from 'node:util';
import { crc32, inflateRaw } from 'node:zlib';
import { isPassiveStickerAnimation } from '../domain/sticker-animation.js';

const maxArchiveBytes = 1_048_576;
const maxJsonBytes = 1_048_576;
const maxUnpackedBytes = 2_097_152;
const maxEntries = 16;
const maxDurationSeconds = 10;
const endRecordSize = 22;
const directoryHeaderSize = 46;
const localHeaderSize = 30;
const descriptorFlag = 8;
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const inflate = promisify(inflateRaw);

type Directory = Readonly<{ offset: number; end: number; count: number }>;
type Entry = Readonly<{
  version: number;
  flags: number;
  method: number;
  crc: number;
  packed: number;
  size: number;
  offset: number;
  name: string;
}>;

class InvalidWasArchive extends Error {}

function requireArchive(condition: unknown): asserts condition {
  if (!condition) throw new InvalidWasArchive();
}

function findDirectory(archive: Buffer): Directory {
  let end = -1;
  for (
    let at = archive.length - endRecordSize;
    at >= Math.max(0, archive.length - endRecordSize - 65_535);
    at--
  ) {
    if (
      archive.readUInt32LE(at) === 0x06054b50 &&
      at + endRecordSize + archive.readUInt16LE(at + 20) === archive.length
    ) {
      requireArchive(end === -1);
      end = at;
    }
  }
  requireArchive(end >= 0);
  const count = archive.readUInt16LE(end + 10);
  requireArchive(count > 0 && count <= maxEntries);
  requireArchive(archive.readUInt32LE(end + 4) === 0 && archive.readUInt16LE(end + 8) === count);
  const offset = archive.readUInt32LE(end + 16);
  requireArchive(offset + archive.readUInt32LE(end + 12) === end);
  return { offset, end, count };
}

function readName(archive: Buffer, offset: number, length: number): string {
  requireArchive(length > 0 && length <= 256);
  const name = utf8.decode(archive.subarray(offset, offset + length));
  requireArchive(!/[\p{C}\\:]/u.test(name));
  for (const part of name.split('/')) {
    requireArchive(part !== '' && part !== '.' && part !== '..' && !/[. ]$/u.test(part));
  }
  return name;
}

function checkExtraFields(archive: Buffer, start: number, length: number): void {
  const end = start + length;
  let at = start;
  while (at < end) {
    requireArchive(at + 4 <= end && archive.readUInt16LE(at) !== 1);
    at += 4 + archive.readUInt16LE(at + 2);
    requireArchive(at <= end);
  }
}

function checkEntryFlags(entry: Entry, external: number): void {
  requireArchive(entry.version <= 20 && (entry.flags & ~0x080e) === 0);
  requireArchive(entry.method === 8 || (entry.method === 0 && (entry.flags & 6) === 0));
  const unixType = (external >>> 16) & 0xf000;
  requireArchive((external & 0x10) === 0 && (unixType === 0 || unixType === 0x8000));
}

function readDirectoryEntry(archive: Buffer, at: number, end: number) {
  requireArchive(at + directoryHeaderSize <= end && archive.readUInt32LE(at) === 0x02014b50);
  requireArchive(archive.readUInt16LE(at + 34) === 0);
  const nameLength = archive.readUInt16LE(at + 28);
  const extraLength = archive.readUInt16LE(at + 30);
  const commentLength = archive.readUInt16LE(at + 32);
  const nameOffset = at + directoryHeaderSize;
  const next = nameOffset + nameLength + extraLength + commentLength;
  requireArchive(next <= end);
  const entry: Entry = {
    version: archive.readUInt16LE(at + 6),
    flags: archive.readUInt16LE(at + 8),
    method: archive.readUInt16LE(at + 10),
    crc: archive.readUInt32LE(at + 16),
    packed: archive.readUInt32LE(at + 20),
    size: archive.readUInt32LE(at + 24),
    offset: archive.readUInt32LE(at + 42),
    name: readName(archive, nameOffset, nameLength),
  };
  checkEntryFlags(entry, archive.readUInt32LE(at + 38));
  checkExtraFields(archive, nameOffset + nameLength, extraLength);
  return { entry, next };
}

function readEntries(archive: Buffer, directory: Directory): Entry[] {
  const entries: Entry[] = [];
  let at = directory.offset;
  for (let index = 0; index < directory.count; index++) {
    const { entry, next } = readDirectoryEntry(archive, at, directory.end);
    const sameName = new RegExp(
      '^' + entry.name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&') + '$',
      'iu',
    );
    requireArchive(!entries.some((other) => sameName.test(other.name)));
    entries.push(entry);
    at = next;
  }
  requireArchive(at === directory.end);
  return entries.sort((left, right) => left.offset - right.offset);
}

function selectAnimation(entries: readonly Entry[]): Entry {
  const named = entries.filter((entry) => entry.name.split('/').at(-1) === 'animation.json');
  const candidates = named.length ? named : entries.filter((entry) => /\.json$/iu.test(entry.name));
  const selected = candidates[0];
  requireArchive(candidates.length === 1 && selected);
  return selected;
}

function headerSizesMatch(
  archive: Buffer,
  start: number,
  entry: Entry,
  allowZero: boolean,
): boolean {
  const values = [entry.crc, entry.packed, entry.size];
  return values.every((expected, index) => {
    const actual = archive.readUInt32LE(start + 4 * index);
    return actual === expected || (allowZero && actual === 0);
  });
}

function readLocalEntry(archive: Buffer, entry: Entry, directoryOffset: number) {
  const at = entry.offset;
  requireArchive(
    at + localHeaderSize <= directoryOffset &&
      archive.readUInt32LE(at) === 0x04034b50 &&
      archive.readUInt16LE(at + 4) === entry.version &&
      archive.readUInt16LE(at + 6) === entry.flags &&
      archive.readUInt16LE(at + 8) === entry.method,
  );
  const hasDescriptor = (entry.flags & descriptorFlag) !== 0;
  requireArchive(headerSizesMatch(archive, at + 14, entry, hasDescriptor));
  const nameLength = archive.readUInt16LE(at + 26);
  const extraLength = archive.readUInt16LE(at + 28);
  const nameOffset = at + localHeaderSize;
  const dataOffset = nameOffset + nameLength + extraLength;
  const dataEnd = dataOffset + entry.packed;
  const next = dataEnd + (hasDescriptor ? 16 : 0);
  requireArchive(next <= directoryOffset);
  requireArchive(readName(archive, nameOffset, nameLength) === entry.name);
  checkExtraFields(archive, nameOffset + nameLength, extraLength);
  if (hasDescriptor) {
    requireArchive(
      archive.readUInt32LE(dataEnd) === 0x08074b50 &&
        headerSizesMatch(archive, dataEnd + 4, entry, false),
    );
  }
  return { packed: archive.subarray(dataOffset, dataEnd), dataOffset, next };
}

async function unpack(packed: Buffer, entry: Entry): Promise<Buffer> {
  const bytes =
    entry.method === 0
      ? packed
      : await inflate(packed, {
          maxOutputLength: Math.max(1, entry.size),
          rejectGarbageAfterEnd: true,
        });
  requireArchive(bytes.length === entry.size && crc32(bytes) === entry.crc);
  return bytes;
}

type AnimationEntry = Readonly<{
  offset: number;
  length: number;
  compression: 'stored' | 'deflate-raw';
}>;
async function readAnimation(archive: Buffer): Promise<AnimationEntry | null> {
  const directory = findDirectory(archive);
  const entries = readEntries(archive, directory);
  const selected = selectAnimation(entries);
  let localEnd = 0;
  let total = 0;
  let animation: AnimationEntry | null = null;
  for (const entry of entries) {
    total += entry.size;
    requireArchive(entry.offset === localEnd && total <= maxUnpackedBytes);
    requireArchive(entry !== selected || entry.size <= maxJsonBytes);
    const { packed, dataOffset, next } = readLocalEntry(archive, entry, directory.offset);
    const bytes = await unpack(packed, entry);
    if (entry === selected && isValidAnimation(bytes)) {
      animation = {
        offset: dataOffset,
        length: packed.length,
        compression: entry.method === 0 ? 'stored' : 'deflate-raw',
      };
    }
    localEnd = next;
  }
  requireArchive(localEnd === directory.offset);
  return animation;
}

function isValidAnimation(bytes: Buffer): boolean {
  try {
    const animation: unknown = JSON.parse(utf8.decode(bytes));
    return isPassiveStickerAnimation(animation, maxDurationSeconds);
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) return false;
    throw error;
  }
}

function isInvalidArchive(error: unknown): boolean {
  if (error instanceof InvalidWasArchive) return true;
  if (!(error instanceof Error) || !('code' in error)) return false;
  return (
    error.code === 'ERR_BUFFER_TOO_LARGE' ||
    error.code === 'ERR_ENCODING_INVALID_ENCODED_DATA' ||
    error.code === 'ERR_TRAILING_JUNK_AFTER_STREAM_END' ||
    error.code === 'Z_DATA_ERROR' ||
    error.code === 'Z_BUF_ERROR' ||
    error.code === 'Z_NEED_DICT'
  );
}

export async function inspectWasSticker(bytes: Uint8Array): Promise<AnimationEntry | null> {
  if (bytes.length < endRecordSize || bytes.length > maxArchiveBytes) return null;
  try {
    return await readAnimation(Buffer.from(bytes));
  } catch (error) {
    if (isInvalidArchive(error)) return null;
    throw error;
  }
}

export async function validateWasSticker(bytes: Uint8Array): Promise<boolean> {
  return (await inspectWasSticker(bytes)) !== null;
}
