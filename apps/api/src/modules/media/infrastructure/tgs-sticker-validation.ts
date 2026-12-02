import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import { isPassiveStickerAnimation } from '../domain/sticker-animation.js';

const maxPackedBytes = 65_536;
const maxJsonBytes = 1_048_576;
const maxDurationSeconds = 3;
const decompress = promisify(gunzip);

type TgsValidation =
  'valid' | 'packed_limit' | 'unpacked_limit' | 'invalid_gzip' | 'invalid_animation';

export async function validateTgsSticker(bytes: Uint8Array): Promise<TgsValidation> {
  if (bytes.byteLength > maxPackedBytes) return 'packed_limit';
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return 'invalid_gzip';

  let decoded: Uint8Array;
  try {
    decoded = await decompress(bytes, {
      maxOutputLength: maxJsonBytes,
      rejectGarbageAfterEnd: true,
    });
  } catch (error) {
    return error instanceof RangeError && 'code' in error && error.code === 'ERR_BUFFER_TOO_LARGE'
      ? 'unpacked_limit'
      : 'invalid_gzip';
  }

  return isPassiveStickerAnimation(decodeJson(decoded), maxDurationSeconds)
    ? 'valid'
    : 'invalid_animation';
}

function decodeJson(decoded: Uint8Array): unknown {
  try {
    const json = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(decoded);
    return JSON.parse(json);
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) return null;
    throw error;
  }
}
