import type { MediaDeliveryStateResponse } from '@app/contracts';

export type StickerProof = NonNullable<MediaDeliveryStateResponse['sticker']>;
export interface VerifiedAnimation {
  data: object;
  signal: AbortSignal;
  revalidate: (signal: AbortSignal) => Promise<boolean>;
}

async function unpack(stream: ReadableStream<Uint8Array>, signal: AbortSignal): Promise<object> {
  const reader = stream.getReader();
  const chunks: BlobPart[] = [];
  let size = 0;
  try {
    for (;;) {
      signal.throwIfAborted();
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > 1_048_576) throw new RangeError('Sticker animation is too large');
      chunks.push(new Uint8Array(chunk.value));
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
  signal.throwIfAborted();
  const json = new TextDecoder('utf-8', { fatal: true }).decode(
    await new Blob(chunks).arrayBuffer(),
  );
  const value: unknown = JSON.parse(json);
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new TypeError('Invalid sticker animation');
  return value;
}

function sameProof(expected: StickerProof, current: StickerProof | undefined): boolean {
  if (
    current?.format !== expected.format ||
    current.sha256 !== expected.sha256 ||
    current.bytes !== expected.bytes
  )
    return false;
  return (
    expected.format === 'tgs' ||
    (current.format === 'was' &&
      current.entry.offset === expected.entry.offset &&
      current.entry.length === expected.entry.length &&
      current.entry.compression === expected.entry.compression)
  );
}
export async function verifyAnimation(input: {
  blob: Blob;
  proof: StickerProof;
  signal: AbortSignal;
  status: (signal: AbortSignal) => Promise<StickerProof | undefined>;
}): Promise<VerifiedAnimation | null> {
  const { blob, proof, signal, status } = input;
  const data = await readSticker(blob, proof, signal);
  const revalidate = async (now: AbortSignal) => sameProof(proof, await status(now));
  if (!(await revalidate(signal))) return null;
  signal.throwIfAborted();
  return { data, signal, revalidate };
}

async function readSticker(blob: Blob, proof: StickerProof, signal: AbortSignal): Promise<object> {
  if (blob.type !== 'application/octet-stream' || blob.size !== proof.bytes)
    throw new TypeError('Invalid sticker body');
  const bytes = await blob.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  if (Array.from(hash, (value) => value.toString(16).padStart(2, '0')).join('') !== proof.sha256)
    throw new TypeError('Sticker digest mismatch');
  signal.throwIfAborted();
  if (proof.format === 'tgs')
    return unpack(blob.stream().pipeThrough(new DecompressionStream('gzip')), signal);
  const { offset, length, compression } = proof.entry;
  const stream = blob.slice(offset, offset + length).stream();
  return unpack(
    compression === 'stored' ? stream : stream.pipeThrough(new DecompressionStream('deflate-raw')),
    signal,
  );
}
