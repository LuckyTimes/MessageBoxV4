import assert from 'node:assert/strict';
import { AttachmentAvailabilityFacade } from '#modules/media';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import { inboundCase, counts, failedWithoutACK } from './inbound-ingest-assertions.js';
export async function inboundMediaFault(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    media = f.app.get(AttachmentAvailabilityFacade),
    initialize = media.initialize.bind(media);
  media.initialize = async (...args) => {
    await initialize(...args);
    throw new Error('controlled Media failure after actual staged/consumed descriptors');
  };
  try {
    await failedWithoutACK(f, c);
  } finally {
    media.initialize = initialize;
  }
  assert.deepEqual(await counts(f, c), { inbox: 0, messages: 0, media: 0 });
  results.push(
    'mandatory Media participant fails after real stage/consume/initialize: message/contact/attachment/inbox/checkpoint all roll back, no ACK',
  );
}
