import { once } from 'node:events';
import type { ServerResponse } from 'node:http';
import { Injectable } from '@nestjs/common';
import type { PreparedMediaDelivery } from '#modules/media';
import { DeliverMedia, type ActiveMediaDelivery } from '../application/media-delivery.js';

function disposition(content: PreparedMediaDelivery): string {
  const name = content.content.filename.replace(/[\\/"\p{Cc}]/gu, '_');
  const ascii = name.replace(/[^\x20-\x7e]/gu, '_');
  const encoded = encodeURIComponent(name).replace(
    /['()*]/gu,
    (character) => '%' + character.charCodeAt(0).toString(16).toUpperCase(),
  );
  return content.disposition + '; filename="' + ascii + "\"; filename*=UTF-8''" + encoded;
}
function headers(response: ServerResponse, content: PreparedMediaDelivery): void {
  const range = content.range;
  response.statusCode = range.status;
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Accept-Ranges', 'bytes');
  response.setHeader('Content-Type', content.mime);
  response.setHeader('Content-Disposition', disposition(content));
  response.setHeader('Content-Length', range.length);
  if (range.status === 206)
    response.setHeader(
      'Content-Range',
      `bytes ${range.start}-${range.start + range.length - 1}/${range.total}`,
    );
}
type DeliveryResponseInput = Readonly<{
  signal: AbortSignal;
  head: boolean;
  publish: (write: () => boolean) => Promise<boolean>;
}>;

export async function sendMediaDelivery(
  response: ServerResponse,
  content: PreparedMediaDelivery,
  input: DeliveryResponseInput,
): Promise<void> {
  const { start, length } = content.range;
  if (input.head || length === 0) {
    await input.publish(() => {
      headers(response, content);
      response.end();
      return true;
    });
    return;
  }
  for (let offset = 0; offset < length; offset += 65536) {
    const end = Math.min(length, offset + 65536);
    const chunk = content.content.bytes.subarray(start + offset, start + end);
    await input.publish(() => {
      if (!response.headersSent) headers(response, content);
      const writable = response.write(chunk);
      if (end === length) response.end();
      return writable;
    });
    if (response.writableNeedDrain && end !== length)
      await once(response, 'drain', { signal: input.signal });
  }
}

@Injectable()
export class MediaDeliveryResponse {
  constructor(private readonly delivery: DeliverMedia) {}
  async send(
    response: ServerResponse,
    active: ActiveMediaDelivery,
    input: Readonly<{ signal: AbortSignal; head: boolean }>,
  ): Promise<void> {
    try {
      await sendMediaDelivery(response, active.content, {
        ...input,
        publish: (write) => this.delivery.publish(active, input.signal, write),
      });
    } catch (error) {
      if (response.headersSent || input.signal.aborted) {
        response.destroy();
        return;
      }
      throw error;
    } finally {
      this.delivery.close(active);
    }
  }
}
