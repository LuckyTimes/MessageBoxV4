import { afterAll, beforeAll, expect, it } from 'vitest';
import { httpPhoneVectors } from '../fixtures/contact-phone-http-vectors.js';
import {
  openContactPhoneHttpFixture,
  type ContactPhoneHttpFixture,
} from '../fixtures/contact-phone-http.js';

let fixture: ContactPhoneHttpFixture;
beforeAll(async () => {
  fixture = await openContactPhoneHttpFixture();
}, 30000);
afterAll(async () => {
  await fixture.close();
}, 30000);

it.each(httpPhoneVectors)(
  'measures raw contact HTTP and SQL evidence for $id',
  async (vector) => {
    const receipt = await fixture.measure(vector);

    expect(receipt.vector.id).toBe(vector.id);
    expect(receipt.reply.status).toBeGreaterThanOrEqual(200);
    expect(receipt.reply.status).toBeLessThan(600);
    expect(receipt.request.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(receipt.reply.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(receipt.after.subjectIds).toBeInstanceOf(Array);
  },
  15000,
);
