import { beforeAll, expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import { z } from 'zod';

const resultSchema = z.array(z.strictObject({ name: z.string(), passed: z.literal(true) }));
let results: z.infer<typeof resultSchema>;
beforeAll(async () => {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      resolve(
        import.meta.dirname,
        '../../../../.cache/messagebox-v4/MB4-044/public-transport-outbound-a2-20261116/runtime/test/fixtures/provider-outbound-gateway-cases.js',
      ),
    ],
    { timeout: 90000, maxBuffer: 1024 * 1024 },
  );
  results = resultSchema.parse(JSON.parse(stdout));
}, 100000);
it('G01 actual production module shares one fixed backend and owner registry', () => {
  expect(
    results.find(
      (result) =>
        result.name === 'G01 actual production module shares one fixed backend and owner registry',
    )?.passed,
  ).toBe(true);
});
it('G02 real current account, genuine identity admission and private GET support reach one controlled send', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'G02 real current account, genuine identity admission and private GET support reach one controlled send',
    )?.passed,
  ).toBe(true);
});
it('G03 false current support denies native initiation despite a ready controlled backend', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'G03 false current support denies native initiation despite a ready controlled backend',
    )?.passed,
  ).toBe(true);
});
it('G04 provider unknown stays unknown without a second native send', () => {
  expect(
    results.find(
      (result) => result.name === 'G04 provider unknown stays unknown without a second native send',
    )?.passed,
  ).toBe(true);
});
it('G05 genuine account disable fences subsequent egress and preserves the native count', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'G05 genuine account disable fences subsequent egress and preserves the native count',
    )?.passed,
  ).toBe(true);
});
it('G06 a copied session handle cannot consume a real dispatch admission', () => {
  expect(
    results.find(
      (result) =>
        result.name === 'G06 a copied session handle cannot consume a real dispatch admission',
    )?.passed,
  ).toBe(true);
});
it('G07 a genuine different actor or tenant request cannot reauthorize a sealed native route', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'G07 a genuine different actor or tenant request cannot reauthorize a sealed native route',
    )?.passed,
  ).toBe(true);
});
it('G08 actual Media byte authority is required even when attachment metadata is structurally valid', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'G08 actual Media byte authority is required even when attachment metadata is structurally valid',
    )?.passed,
  ).toBe(true);
});
it('D01 registered lookup uses a fresh current account origin and is consumed once', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'D01 registered lookup uses a fresh current account origin and is consumed once',
    )?.passed,
  ).toBe(true);
});
it('D02 unsupported lookup never mints delivery evidence', () => {
  expect(
    results.find((result) => result.name === 'D02 unsupported lookup never mints delivery evidence')
      ?.passed,
  ).toBe(true);
});
it('D03 mismatched attempt snapshot is rejected by the existing strict authority', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'D03 mismatched attempt snapshot is rejected by the existing strict authority',
    )?.passed,
  ).toBe(true);
});
it('D04 raw event objects are not opaque references', () => {
  expect(
    results.find((result) => result.name === 'D04 raw event objects are not opaque references')
      ?.passed,
  ).toBe(true);
});
it('D05 a genuine provider receipt remains historical after account generation changes', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'D05 a genuine provider receipt remains historical after account generation changes',
    )?.passed,
  ).toBe(true);
});
it('D06 provider mutation between capture and lookup never reaches the wrong backend', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'D06 provider mutation between capture and lookup never reaches the wrong backend',
    )?.passed,
  ).toBe(true);
});
it('I01 exact native opaque identifiers and pending media survive strict parsing', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'I01 exact native opaque identifiers and pending media survive strict parsing',
    )?.passed,
  ).toBe(true);
});
it('I02 a forged ACK handle never calls native acknowledgement', () => {
  expect(
    results.find(
      (result) => result.name === 'I02 a forged ACK handle never calls native acknowledgement',
    )?.passed,
  ).toBe(true);
});
it('I03 incomplete durable event readback cannot authorize ACK', () => {
  expect(
    results.find(
      (result) => result.name === 'I03 incomplete durable event readback cannot authorize ACK',
    )?.passed,
  ).toBe(true);
});
it('I04 missing durable media job cannot authorize ACK', () => {
  expect(
    results.find((result) => result.name === 'I04 missing durable media job cannot authorize ACK')
      ?.passed,
  ).toBe(true);
});
it('I05 exact private owner readback authorizes one native ACK only', () => {
  expect(
    results.find(
      (result) => result.name === 'I05 exact private owner readback authorizes one native ACK only',
    )?.passed,
  ).toBe(true);
});
it('I06 stale lease cannot authorize native ACK', () => {
  expect(
    results.find((result) => result.name === 'I06 stale lease cannot authorize native ACK')?.passed,
  ).toBe(true);
});
it('I07 actual account generation change fences a previously authorized ACK', () => {
  expect(
    results.find(
      (result) =>
        result.name === 'I07 actual account generation change fences a previously authorized ACK',
    )?.passed,
  ).toBe(true);
});
it('I08 a later opaque native ACK cursor remains unknown', () => {
  expect(
    results.find((result) => result.name === 'I08 a later opaque native ACK cursor remains unknown')
      ?.passed,
  ).toBe(true);
});
it('I09 an invalid schema batch blocks publication and ACK', () => {
  expect(
    results.find(
      (result) => result.name === 'I09 an invalid schema batch blocks publication and ACK',
    )?.passed,
  ).toBe(true);
});
it('I10 aborted polling never calls the native backend', () => {
  expect(
    results.find((result) => result.name === 'I10 aborted polling never calls the native backend')
      ?.passed,
  ).toBe(true);
});
it('I11 resume token binds the exact current native origin', () => {
  expect(
    results.find(
      (result) => result.name === 'I11 resume token binds the exact current native origin',
    )?.passed,
  ).toBe(true);
});

it('I12 genuine human admission alone cannot poll without the private048 claim capability', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'I12 genuine human admission alone cannot poll without the private048 claim capability',
    )?.passed,
  ).toBe(true);
});

it('D07 fresh lookup consumption rejects account generation changed after observation', () => {
  expect(
    results.find(
      (result) =>
        result.name ===
        'D07 fresh lookup consumption rejects account generation changed after observation',
    )?.passed,
  ).toBe(true);
});
