import { MessageBoxLivenessResponse } from '@app/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeContactResponse } from './contact-json';
import type { ContactResponseKind } from './contact-json';
import { requestContactJson, requestJson } from './http-client';

const id = '00000000-0000-4000-8000-000000000001';
const fetchMock = vi.fn<typeof fetch>();
const nativeParse: (text: string, reviver?: (key: string, value: unknown) => unknown) => unknown =
  JSON.parse;
const row = '"id":"' + id + '","display_name":"Контакт"';

function created(phones: string): string {
  return '{' + row + ',"phones":' + phones + ',"identities":[]}';
}

function details(phones: string, version = '1'): string {
  return (
    '{' +
    row +
    ',"phones":' +
    phones +
    ',"current_group_id":null,"subject_version":' +
    version +
    ',"assignment_version":2,"dialog_generation":3,"conversations":[],' +
    '"responsibility":null,"history_visibility":{' +
    '"policy":"current-and-historical-v1","rule":"current-subject-and-historical-groups"}}'
  );
}

function options(kind: ContactResponseKind = 'details') {
  const common = {
    endpoint: kind === 'details' ? '/v1/contacts/' + id : '/v1/contacts',
    responseKind: kind,
    scope: { identity: 'synthetic-A', signal: new AbortController().signal },
    credentials: { mode: 'local', csrf: 'synthetic-csrf' } as const,
  };
  return kind === 'created'
    ? { ...common, method: 'POST' as const, body: { display_name: 'Контакт', phones: ['+7900'] } }
    : common;
}

function response(text: string, status = 200): Response {
  return new Response(text, { status, headers: { 'Content-Type': 'application/json' } });
}

beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: 'https://example.test' } });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('exact contact phone representation', () => {
  it('preserves signed int64, decimals, exponents and nested empty container types', () => {
    const phones =
      '[9223372036854775807,-9223372036854775808,1.0000000000000001,' +
      '1e400,1E-9,-0,[],{},{"a":[true,false,null,"+7900"]}]';
    const result = decodeContactResponse(details(phones), 'details');
    expect(result.kind).toBe('details');
    if (result.kind !== 'details') throw new Error('Expected details');
    expect(result.contact.phonesJson).toBe(phones);
    expect(result.contact.metadata.subject_version).toBe(1);
    expect(result.contact.metadata.responsibility).toBeNull();
    expect(result.contact.metadata).not.toHaveProperty('phones');
  });

  it('keeps escaped keys and strings as plain JSON text without HTML interpretation', () => {
    const result = decodeContactResponse(
      created('{"a\\"b":"</script>\\n\\u0410","n":9007199254740993}'),
      'created',
    );
    if (result.kind !== 'created') throw new Error('Expected created');
    expect(result.contact.phonesJson).toBe('{"a\\"b":"</script>\\nА","n":9007199254740993}');
  });

  it('uses native last-key semantics and preserves an own __proto__ data property', () => {
    const phones = '{"n":1,"n":9007199254740993,"__proto__":{"p":-9223372036854775808}}';
    const result = decodeContactResponse(created(phones), 'created');
    if (result.kind !== 'created') throw new Error('Expected created');
    expect(result.contact.phonesJson).toBe(
      '{"n":9007199254740993,"__proto__":{"p":-9223372036854775808}}',
    );
    expect(Object.prototype).not.toHaveProperty('p');
  });

  it('validates the complete list envelope and preserves independent row representations', () => {
    const text =
      '{"items":[' +
      created('[9007199254740993]') +
      ',' +
      created('{"n":9007199254740995}') +
      '],"next_cursor":"opaque"}';
    const result = decodeContactResponse(text, 'list');
    if (result.kind !== 'list') throw new Error('Expected list');
    expect(result.nextCursor).toBe('opaque');
    expect(result.items.map((item) => item.phonesJson)).toEqual([
      '[9007199254740993]',
      '{"n":9007199254740995}',
    ]);
  });
});

describe('nested historical phone data', () => {
  it('preserves deep phone data without charging metadata envelope depth to the phone value', () => {
    const phones = '['.repeat(512) + '9007199254740993' + ']'.repeat(512);
    const result = decodeContactResponse(created(phones), 'created');
    if (result.kind !== 'created') throw new Error('Expected created');
    expect(result.contact.phonesJson).toBe(phones);
  });
});

describe('metadata and JSON admission', () => {
  it.each(['9007199254740993', '1.0000000000000001', '1e-400', '1.5'])(
    'rejects inexact or invalid metadata version %s instead of rounding it',
    (version) => {
      expect(() => decodeContactResponse(details('[]', version), 'details')).toThrow();
    },
  );

  it('accepts an exactly integral alternate numeric spelling in metadata', () => {
    const result = decodeContactResponse(details('[]', '1.00e0'), 'details');
    if (result.kind !== 'details') throw new Error('Expected details');
    expect(result.contact.metadata.subject_version).toBe(1);
  });

  it.each(['null', 'true', '"phone"', '123'])('rejects a scalar phones root %s', (phones) => {
    expect(() => decodeContactResponse(created(phones), 'created')).toThrow();
  });

  it.each(['{', '{"items":[],"next_cursor":null,"extra":1}', '{"items":null,"next_cursor":null}'])(
    'rejects malformed or invalid list envelope %s',
    (text) => {
      expect(() => decodeContactResponse(text, 'list')).toThrow();
    },
  );
});

describe('contact-only HTTP admission', () => {
  it('uses the actual transport fences and returns exact details phone text', async () => {
    fetchMock.mockResolvedValue(response(details('[9007199254740993]')));
    const result = await requestContactJson(options());
    if (result.kind !== 'details') throw new Error('Expected details');
    expect(result.contact.phonesJson).toBe('[9007199254740993]');
    expect(fetchMock).toHaveBeenCalledWith(
      new URL('https://example.test/api/v1/contacts/' + id),
      expect.objectContaining({ credentials: 'same-origin', redirect: 'error' }),
    );
  });

  it('rejects a valid contact returned for a different selected id', async () => {
    const other = '00000000-0000-4000-8000-000000000002';
    fetchMock.mockResolvedValue(response(details('[]').replace(id, other)));

    await expect(requestContactJson(options())).rejects.toMatchObject({
      kind: 'protocol',
      status: 200,
    });
  });

  it('sends one genuine local create request with CSRF and preserves the returned id', async () => {
    fetchMock.mockResolvedValue(response(created('["+7900"]'), 201));
    const result = await requestContactJson(options('created'));
    if (result.kind !== 'created') throw new Error('Expected created');
    expect(result.contact.metadata.id).toBe(id);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('X-CSRF-Token')).toBe('synthetic-csrf');
    expect(new Headers(init?.headers).has('Authorization')).toBe(false);
    expect(init?.body).toBe('{"display_name":"Контакт","phones":["+7900"]}');
  });

  it.each(['/v1/probe', '/v1/contacts/../other', '/v1/contacts/' + id + '?extra=1'])(
    'rejects a mismatched contact route %s before dispatch',
    async (endpoint) => {
      await expect(requestContactJson({ ...options(), endpoint })).rejects.toMatchObject({
        kind: 'configuration',
      });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('rejects a missing local write CSRF without dispatch', async () => {
    await expect(
      requestContactJson({ ...options('created'), credentials: { mode: 'local' } }),
    ).rejects.toMatchObject({ kind: 'closed' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('cancellation and safe failures', () => {
  it('rejects a late response even if fetch ignores scope cancellation', async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(() => {
      controller.abort();
      return Promise.resolve(response(details('[]')));
    });
    await expect(
      requestContactJson({
        ...options(),
        scope: { identity: 'A', signal: controller.signal },
      }),
    ).rejects.toMatchObject({ kind: 'cancelled' });
  });

  it('rejects scope retirement while the response body is being consumed', async () => {
    const controller = new AbortController();
    const value = response(details('[]'));
    vi.spyOn(value, 'text').mockImplementation(() => {
      controller.abort();
      return Promise.resolve(details('[]'));
    });
    fetchMock.mockResolvedValue(value);
    await expect(
      requestContactJson({
        ...options(),
        scope: { identity: 'A', signal: controller.signal },
      }),
    ).rejects.toMatchObject({ kind: 'cancelled' });
  });

  it('keeps only the safe standard error code and never the raw server message', async () => {
    fetchMock.mockResolvedValue(
      response(
        '{"error":{"code":"ACCESS_DENIED",' +
          '"message":"unsafe detail","correlationId":"' +
          id +
          '"}}',
        403,
      ),
    );
    await expect(requestContactJson(options())).rejects.toMatchObject({
      kind: 'http',
      status: 403,
      code: 'ACCESS_DENIED',
      message: 'Запрос не выполнен.',
    });
  });

  it('does not replay a nonidempotent create after a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('synthetic network failure'));
    await expect(requestContactJson(options('created'))).rejects.toMatchObject({ kind: 'network' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('native capability and unaffected generic requests', () => {
  it('fails closed if JSON.parse does not supply native numeric source context', async () => {
    vi.spyOn(JSON, 'parse').mockImplementation((text, reviver) => {
      const wrapped = (key: string, value: unknown): unknown => {
        const transformed: unknown = reviver?.(key, value);
        return transformed;
      };
      const parsed: unknown = nativeParse(text, reviver ? wrapped : undefined);
      return parsed;
    });
    fetchMock.mockResolvedValue(response(details('[9007199254740993]')));
    await expect(requestContactJson(options())).rejects.toMatchObject({ kind: 'protocol' });
  });

  it('rejects non-JSON success content as a safe protocol failure', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html/>', {
        headers: { 'Content-Type': 'text/html' },
      }),
    );
    await expect(requestContactJson(options())).rejects.toMatchObject({ kind: 'protocol' });
  });

  it('matches the JSON media type exactly and case-insensitively on both transports', async () => {
    const headers = { 'Content-Type': 'Application/JSON; charset=utf-8' };
    const probe = { ...options(), endpoint: '/v1/probe', schema: MessageBoxLivenessResponse };
    fetchMock.mockResolvedValueOnce(new Response(details('[]'), { headers }));
    fetchMock.mockResolvedValueOnce(new Response('{"status":"ok"}', { headers }));
    fetchMock.mockResolvedValueOnce(
      new Response('{"status":"ok"}', { headers: { 'Content-Type': 'image/json' } }),
    );

    await expect(requestContactJson(options())).resolves.toMatchObject({ kind: 'details' });
    await expect(requestJson(probe)).resolves.toEqual({ status: 'ok' });
    await expect(requestJson(probe)).rejects.toMatchObject({ kind: 'protocol' });
  });

  it('keeps the existing generic JSON contract path unchanged', async () => {
    fetchMock.mockResolvedValue(response('{"status":"ok"}'));
    await expect(
      requestJson({
        ...options(),
        endpoint: '/v1/probe',
        schema: MessageBoxLivenessResponse,
      }),
    ).resolves.toEqual({ status: 'ok' });
  });
});
