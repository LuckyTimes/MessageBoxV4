import type { IncomingMessage } from 'node:http';
import { AttachmentUploadControl, AttachmentUploadResponse } from '@app/contracts';
import type { UploadContent, UploadMetadata } from '#modules/media';
import { InvalidAttachmentError } from '#modules/media';

interface Part {
  readonly headers: string;
  readonly body: Buffer;
}
function boundary(request: IncomingMessage): string {
  const contentType = request.headers['content-type'];
  if (typeof contentType !== 'string') throw new InvalidAttachmentError();
  const match =
    /^multipart\/form-data;\s*boundary=(?:"([A-Za-z0-9'()+_,./:=?-]{1,70})"|([A-Za-z0-9'()+_,./:=?-]{1,70}))$/u.exec(
      contentType,
    );
  const value = match?.[1] ?? match?.[2];
  if (!value) throw new InvalidAttachmentError();
  return value;
}
async function collect(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const value of request) {
    if (!Buffer.isBuffer(value)) throw new InvalidAttachmentError();
    size += value.length;
    if (size > 52428800 + 16384) throw new InvalidAttachmentError();
    chunks.push(value);
  }
  if (!request.complete) throw new InvalidAttachmentError();
  return Buffer.concat(chunks, size);
}
function parts(body: Buffer, delimiter: string): readonly Part[] {
  const marker = Buffer.from('--' + delimiter);
  const next = Buffer.from('\r\n--' + delimiter);
  if (!body.subarray(0, marker.length + 2).equals(Buffer.from('--' + delimiter + '\r\n')))
    throw new InvalidAttachmentError();
  let offset = marker.length + 2;
  const result: Part[] = [];
  while (result.length < 2) {
    const endHeaders = body.indexOf('\r\n\r\n', offset);
    if (endHeaders < 0 || endHeaders - offset > 4096) throw new InvalidAttachmentError();
    const end = body.indexOf(next, endHeaders + 4);
    if (end < 0) throw new InvalidAttachmentError();
    result.push({
      headers: body.subarray(offset, endHeaders).toString('utf8'),
      body: body.subarray(endHeaders + 4, end),
    });
    offset = end + next.length;
    if (
      body.subarray(offset).equals(Buffer.from('--\r\n')) ||
      body.subarray(offset).equals(Buffer.from('--'))
    )
      return result;
    if (!body.subarray(offset, offset + 2).equals(Buffer.from('\r\n')))
      throw new InvalidAttachmentError();
    offset += 2;
  }
  throw new InvalidAttachmentError();
}
function parseFile(part: Part): Omit<UploadContent, 'kind'> {
  const lines = part.headers.split('\r\n');
  if (lines.length !== 2) throw new InvalidAttachmentError();
  const name = /^Content-Disposition: form-data; name="file"; filename="([^"\r\n]{1,255})"$/iu.exec(
    lines[0] ?? '',
  )?.[1];
  const mime = /^Content-Type: ([a-z0-9.+-]+\/[a-z0-9.+-]+)$/iu.exec(lines[1] ?? '')?.[1];
  if (!name || !mime) throw new InvalidAttachmentError();
  return { filename: name, mime: mime.toLowerCase(), bytes: part.body };
}
export async function parseAttachmentMultipart(
  request: IncomingMessage,
): Promise<{ control: AttachmentUploadControl; content: UploadContent }> {
  const delimiter = boundary(request);
  const entries = parts(await collect(request), delimiter);
  const control = entries[0],
    file = entries[1];
  if (
    entries.length !== 2 ||
    !control ||
    !file ||
    control.headers !== 'Content-Disposition: form-data; name="control"' ||
    control.body.length > 4096
  )
    throw new InvalidAttachmentError();
  let value: unknown;
  try {
    value = JSON.parse(control.body.toString('utf8'));
  } catch {
    throw new InvalidAttachmentError();
  }
  const parsed = AttachmentUploadControl.safeParse(value);
  if (!parsed.success) throw new InvalidAttachmentError();
  return { control: parsed.data, content: { ...parseFile(file), kind: parsed.data.kind } };
}

export function attachmentUploadResponse(row: UploadMetadata): AttachmentUploadResponse {
  return AttachmentUploadResponse.parse({
    id: row.id,
    subject_id: row.subjectId,
    kind: row.kind,
    filename: row.filename,
    mime: row.mime,
    bytes: row.bytes,
    sha256: row.sha256,
    state: row.state,
    message_id: row.messageId,
    attachment_id: row.attachmentId,
  });
}
