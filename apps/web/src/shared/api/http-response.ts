import { MessageBoxApiError } from '@app/contracts';
import type { z } from 'zod';

export type FailureKind =
  'closed' | 'cancelled' | 'configuration' | 'network' | 'protocol' | 'http';
export class HttpFailure extends Error {
  readonly kind: FailureKind;
  readonly status: number | undefined;
  readonly code: string | undefined;

  constructor(kind: FailureKind, status?: number, code?: string) {
    super(kind === 'cancelled' ? 'Запрос отменён.' : 'Запрос не выполнен.');
    this.name = 'HttpFailure';
    this.kind = kind;
    this.status = status;
    this.code = code;
  }
}

export function followsIdCursor(items: readonly { id: string }[], after: string | null): boolean {
  let last = after?.toLowerCase() ?? '';
  for (const { id } of items) {
    const next = id.toLowerCase();
    if (next <= last) return false;
    last = next;
  }
  return true;
}

export function requireJson(response: Response): void {
  const type = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
  if (type !== 'application/json') throw new HttpFailure('protocol', response.status);
}

export function parseJson(text: string, response: Response): unknown {
  requireJson(response);
  try {
    const value: unknown = JSON.parse(text);
    return value;
  } catch {
    throw new HttpFailure('protocol', response.status);
  }
}

export function rejectError(response: Response, text: string): void {
  if (response.ok) return;
  const parsed = MessageBoxApiError.safeParse(parseJson(text, response));
  if (!parsed.success) throw new HttpFailure('protocol', response.status);
  throw new HttpFailure('http', response.status, parsed.data.error.code);
}

export function decodeJson<T>(response: Response, text: string, schema: z.ZodType<T>): T {
  rejectError(response, text);
  const parsed = schema.safeParse(parseJson(text, response));
  if (!parsed.success) throw new HttpFailure('protocol', response.status);
  return parsed.data;
}

export type PrivateBlobLimits = Readonly<{ contentTypes: readonly string[]; maxBytes: number }>;
export type PrivateBlob = Readonly<{ blob: Blob; filename: string | null }>;

const mediaType = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/;

export function privateBlobAccept({ contentTypes, maxBytes }: PrivateBlobLimits): string {
  if (
    !Number.isSafeInteger(maxBytes) ||
    maxBytes <= 0 ||
    contentTypes.length === 0 ||
    !contentTypes.every((type) => mediaType.test(type))
  ) {
    throw new HttpFailure('configuration');
  }
  return [...contentTypes, 'application/json'].join(', ');
}

function blobContentType(response: Response, limits: PrivateBlobLimits): string {
  const type = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
  if (
    response.status !== 200 ||
    response.headers.has('content-range') ||
    !type ||
    !limits.contentTypes.includes(type)
  ) {
    throw new HttpFailure('protocol', response.status);
  }
  return type;
}

function blobContentLength(response: Response, maxBytes: number): number | null {
  const header = response.headers.get('content-length');
  if (header === null) return null;
  const length = Number(header);
  if (!/^\d+$/.test(header) || length <= 0 || length > maxBytes) {
    throw new HttpFailure('protocol', response.status);
  }
  return length;
}

function blobFilename(headers: Headers): string | null {
  const disposition = headers.get('content-disposition');
  if (!disposition) return null;
  const match =
    /^(?:inline|attachment);\s*filename="([^"]*)"(?:;\s*filename\*=UTF-8''([^;]*))?$/i.exec(
      disposition,
    );
  if (!match) return null;
  const [, fallback, encoded] = match;
  let name: string;
  try {
    name = encoded ? decodeURIComponent(encoded) : (fallback ?? '');
  } catch {
    name = fallback ?? '';
  }
  return (
    name
      .replace(/[\\/"\p{Cc}]/gu, '_')
      .trim()
      .slice(0, 255) || null
  );
}

function assertActive(signal: AbortSignal): void {
  if (signal.aborted) throw new HttpFailure('cancelled');
}

async function boundedBlobParts(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  limit: number,
  status: number,
  signal: AbortSignal,
): Promise<{ parts: BlobPart[]; size: number }> {
  const parts: BlobPart[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    assertActive(signal);
    if (done) break;
    size += value.byteLength;
    if (size > limit) throw new HttpFailure('protocol', status);
    if (value.byteLength > 0) parts.push(new Uint8Array(value));
  }
  return { parts, size };
}

export async function readPrivateBlob(
  response: Response,
  limits: PrivateBlobLimits,
  signal: AbortSignal,
): Promise<PrivateBlob> {
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  const cancel = () => {
    const stream = reader ?? response.body;
    void stream?.cancel().catch(() => undefined);
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    assertActive(signal);
    const type = blobContentType(response, limits);
    const length = blobContentLength(response, limits.maxBytes);
    if (!response.body) throw new HttpFailure('protocol', response.status);
    reader = response.body.getReader();
    const { parts, size } = await boundedBlobParts(
      reader,
      length ?? limits.maxBytes,
      response.status,
      signal,
    );
    assertActive(signal);
    if (size === 0 || (length !== null && size !== length)) {
      throw new HttpFailure('protocol', response.status);
    }
    return { blob: new Blob(parts, { type }), filename: blobFilename(response.headers) };
  } catch (error) {
    assertActive(signal);
    if (error instanceof HttpFailure) throw error;
    throw new HttpFailure('network', response.status);
  } finally {
    signal.removeEventListener('abort', cancel);
    cancel();
    reader?.releaseLock();
  }
}
