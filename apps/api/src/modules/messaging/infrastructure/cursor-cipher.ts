import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

interface CursorCipherContext {
  readonly key: Buffer;
  readonly version: 'lc1' | 'hc1';
  readonly purpose: 'contacts' | 'dialogs' | 'history';
}
interface SealRequest extends CursorCipherContext {
  readonly plaintext: string;
}
interface OpenRequest extends CursorCipherContext {
  readonly token: string;
}

function associatedData(context: CursorCipherContext): Buffer {
  const isListContext =
    context.version === 'lc1' &&
    (context.purpose === 'contacts' || context.purpose === 'dialogs');
  const isHistoryContext = context.version === 'hc1' && context.purpose === 'history';
  const valid = isListContext || isHistoryContext;
  if (!valid || context.key.length !== 32) throw new Error('Invalid cursor cipher context');
  return Buffer.from('messagebox:cursor:' + context.version + ':' + context.purpose, 'utf8');
}

function decodePart(value: string, exactBytes?: number): Buffer {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid cursor encoding');
  const bytes = Buffer.from(value, 'base64url');
  if (
    bytes.toString('base64url') !== value ||
    (exactBytes !== undefined && bytes.length !== exactBytes)
  )
    throw new Error('Invalid cursor encoding');
  return bytes;
}

/** Private byte codec only. Each owning adapter validates its distinct typed payload. */
export function sealCursorCipher(request: SealRequest): string {
  const aad = associatedData(request);
  const maximumLength = request.version === 'lc1' ? 1536 : 4096;
  if (Buffer.byteLength(request.plaintext, 'utf8') > maximumLength)
    throw new Error('Cursor payload is too large');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', request.key, iv, { authTagLength: 16 });
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(request.plaintext, 'utf8'), cipher.final()]);
  const token = [
    request.version,
    request.purpose,
    iv.toString('base64url'),
    ciphertext.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
  ].join('.');
  if (token.length > maximumLength) throw new Error('Cursor payload is too large');
  return token;
}

export function openCursorCipher(request: OpenRequest): string {
  const aad = associatedData(request);
  const maximumLength = request.version === 'lc1' ? 1536 : 4096;
  if (!request.token || request.token.length > maximumLength)
    throw new Error('Invalid cursor length');
  const parts = request.token.split('.');
  const [version, purpose, iv, ciphertext, tag] = parts;
  if (
    parts.length !== 5 ||
    version !== request.version ||
    purpose !== request.purpose ||
    iv === undefined ||
    ciphertext === undefined ||
    tag === undefined
  )
    throw new Error('Invalid cursor envelope');
  const decipher = createDecipheriv('aes-256-gcm', request.key, decodePart(iv, 12), {
    authTagLength: 16,
  });
  decipher.setAAD(aad);
  decipher.setAuthTag(decodePart(tag, 16));
  return Buffer.concat([decipher.update(decodePart(ciphertext)), decipher.final()]).toString(
    'utf8',
  );
}
