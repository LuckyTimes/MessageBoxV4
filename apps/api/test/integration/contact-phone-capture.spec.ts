import { expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { readContactRequestPhones } from '../../src/modules/messaging/presentation/contact-body-parser.js';
import {
  forgedContactRequest,
  openCaptureReplacementFixture,
} from '../fixtures/contact-phone-capture.js';

it('rejects missing private capture despite a valid public body, rawBody and forged header', () => {
  const forged = forgedContactRequest();
  try {
    expect(() => readContactRequestPhones(forged.request, forged.body, forged.body.phones)).toThrow(
      BadRequestException,
    );
  } finally {
    forged.request.destroy();
  }
});
it('rejects a replaced body only after observing genuine native-parser capture success', async () => {
  const fixture = await openCaptureReplacementFixture();
  try {
    const response = await fetch(fixture.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"display_name":"Capture","phones":["+1"]}',
      signal: AbortSignal.timeout(10000),
    });

    expect(fixture.positiveObserved()).toBe(true);
    expect(response.status).toBe(400);
  } finally {
    await fixture.close();
  }
}, 15000);
