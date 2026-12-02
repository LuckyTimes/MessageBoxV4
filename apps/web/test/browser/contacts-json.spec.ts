import type { ContactResponse, ContactResponseKind, AccessScope, Credentials } from '#shared/api';
import { test, expect } from './messagebox-fixtures';

type Decoder = (text: string, kind: ContactResponseKind) => ContactResponse;
type ContactRequest = (options: {
  endpoint: string;
  responseKind: ContactResponseKind;
  scope: AccessScope;
  credentials: Credentials;
}) => Promise<ContactResponse>;

const id = '00000000-0000-4000-8000-000000000001';
const exactPhones = '[9223372036854775807,-9223372036854775808,1.0000000000000001,1E-9,-0]';

function details(phones: string, version = '1'): string {
  return (
    '{"id":"' +
    id +
    '","display_name":"Контакт","phones":' +
    phones +
    ',"current_group_id":null,"subject_version":' +
    version +
    ',"assignment_version":2,"dialog_generation":3,"conversations":[],' +
    '"responsibility":null,"history_visibility":{' +
    '"policy":"current-and-historical-v1","rule":"current-subject-and-historical-groups"}}'
  );
}

test('observes native numeric source context in the actually launched Chromium', async ({
  page,
  browser,
}) => {
  await page.goto('/contacts');
  const sources = await page.evaluate(() => {
    const observed: string[] = [];
    JSON.parse(
      '[9223372036854775807,-9223372036854775808,1.0000000000000001,1E-9,-0]',
      (_key: string, value: unknown, context?: unknown): unknown => {
        if (typeof value !== 'number') return value;
        if (
          !context ||
          typeof context !== 'object' ||
          !('source' in context) ||
          typeof context.source !== 'string'
        ) {
          throw new Error('Native numeric source context unavailable');
        }
        observed.push(context.source);
        return context.source;
      },
    );
    return observed;
  });
  expect(browser.version()).toBe('156.0.8078.80');
  expect(sources).toEqual([
    '9223372036854775807',
    '-9223372036854775808',
    '1.0000000000000001',
    '1E-9',
    '-0',
  ]);
});

test('uses Vite-served production decoding for exact metadata and deeply nested phone values', async ({
  page,
}) => {
  await page.goto('/contacts');
  const deepPhones = '['.repeat(512) + '9007199254740993' + ']'.repeat(512);
  const values = await page.evaluate(
    async ({ modulePath, texts }) => {
      const module: unknown = await import(modulePath);
      if (!module || typeof module !== 'object' || !('decodeContactResponse' in module)) {
        throw new Error('Production decoder export missing');
      }
      function isDecoder(value: unknown): value is Decoder {
        return typeof value === 'function';
      }
      const decoder: unknown = module.decodeContactResponse;
      if (!isDecoder(decoder)) throw new Error('Invalid production decoder export');
      return texts.map((text) => decoder(text, 'details'));
    },
    {
      modulePath: '/src/shared/api/contact-json.ts',
      texts: [details(exactPhones), details(deepPhones)],
    },
  );
  expect(values).toHaveLength(2);
  for (const [index, phones] of [exactPhones, deepPhones].entries()) {
    const value = values[index];
    expect(value?.kind).toBe('details');
    if (value?.kind !== 'details') throw new Error('Expected actual detail result');
    expect(value.contact.phonesJson).toBe(phones);
    expect(value.contact.metadata.subject_version).toBe(1);
    expect(value.contact.metadata.responsibility).toBeNull();
    expect(value.contact.metadata).not.toHaveProperty('phones');
  }
});

test('keeps duplicate-key and prototype-safe phone semantics in the production decoder', async ({
  page,
}) => {
  await page.goto('/contacts');
  const value = await page.evaluate(
    async ({ modulePath, text }) => {
      const module: unknown = await import(modulePath);
      if (!module || typeof module !== 'object' || !('decodeContactResponse' in module)) {
        throw new Error('Production decoder export missing');
      }
      function isDecoder(input: unknown): input is Decoder {
        return typeof input === 'function';
      }
      const decoder: unknown = module.decodeContactResponse;
      if (!isDecoder(decoder)) throw new Error('Invalid production decoder export');
      return {
        response: decoder(text, 'details'),
        prototypeUnchanged: !Object.hasOwn(Object.prototype, 'p'),
      };
    },
    {
      modulePath: '/src/shared/api/contact-json.ts',
      text: details(
        '{"n":1,"n":9007199254740993,"__proto__":{"p":-9223372036854775808},"empty":[{},[]]}',
      ),
    },
  );
  expect(value.prototypeUnchanged).toBe(true);
  if (value.response.kind !== 'details') throw new Error('Expected actual detail result');
  expect(value.response.contact.phonesJson).toBe(
    '{"n":9007199254740993,"__proto__":{"p":-9223372036854775808},"empty":[{},[]]}',
  );
});

test('rejects malformed phone roots and rounded metadata in the actual production decoder', async ({
  page,
}) => {
  await page.goto('/contacts');
  const rejected = await page.evaluate(
    async ({ modulePath, texts }) => {
      const module: unknown = await import(modulePath);
      if (!module || typeof module !== 'object' || !('decodeContactResponse' in module)) {
        throw new Error('Production decoder export missing');
      }
      function isDecoder(value: unknown): value is Decoder {
        return typeof value === 'function';
      }
      const decoder: unknown = module.decodeContactResponse;
      if (!isDecoder(decoder)) throw new Error('Invalid production decoder export');
      return texts.map((text) => {
        try {
          decoder(text, 'details');
          return false;
        } catch {
          return true;
        }
      });
    },
    {
      modulePath: '/src/shared/api/contact-json.ts',
      texts: [details('null'), details('[]', '1.0000000000000001'), '{'],
    },
  );
  expect(rejected).toEqual([true, true, true]);
});

test('executes the production contact HTTP boundary against a declared routed transport fixture', async ({
  page,
}) => {
  const observed: string[] = [];
  await page.route('**/api/v1/contacts/' + id, async (route) => {
    observed.push(route.request().method());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: details(exactPhones),
    });
  });
  await page.goto('/contacts');
  const value = await page.evaluate(
    async ({ modulePath, endpoint }) => {
      const module: unknown = await import(modulePath);
      if (!module || typeof module !== 'object' || !('requestContactJson' in module)) {
        throw new Error('Production HTTP export missing');
      }
      function isRequest(input: unknown): input is ContactRequest {
        return typeof input === 'function';
      }
      const request: unknown = module.requestContactJson;
      if (!isRequest(request)) throw new Error('Invalid production HTTP export');
      return request({
        endpoint,
        responseKind: 'details',
        credentials: { mode: 'local' },
        scope: { identity: 'synthetic-transport-only', signal: new AbortController().signal },
      });
    },
    { modulePath: '/src/shared/api/index.ts', endpoint: '/v1/contacts/' + id },
  );
  expect(observed).toEqual(['GET']);
  if (value.kind !== 'details') throw new Error('Expected actual detail result');
  expect(value.contact.phonesJson).toBe(exactPhones);
});
