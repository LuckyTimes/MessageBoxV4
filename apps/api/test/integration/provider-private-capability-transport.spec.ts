import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { afterEach, expect, it } from 'vitest';
import { AppConfig } from '../../src/platform/config/app-config.js';
import type { ProviderCapabilityConnector } from '../../src/platform/config/env.schema.js';
import type { ServerBoundAccount } from '../../src/modules/connections/domain/provider-contract.js';
import { PrivateProviderCapabilityTransport } from '../../src/modules/connections/infrastructure/provider-private-capability-transport.js';
import { ProviderContractAdapter } from '../../src/modules/connections/infrastructure/provider-contract-adapter.js';
import { boundAccount, rawCapabilities } from '../fixtures/provider-capabilities.fixture.js';
function outcome(status: string, reason: string, httpStatus?: number) {
  return Object.assign({ status, reason }, httpStatus === undefined ? {} : { httpStatus });
}
const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});
async function listen(
  handler: (request: IncomingMessage, response: ServerResponse) => void,
): Promise<string> {
  const server = createServer(handler);
  servers.push(server);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing synthetic address');
  return 'http://127.0.0.1:' + String(address.port);
}
function config(entries: readonly ProviderCapabilityConnector[]): AppConfig {
  return new AppConfig({
    DATABASE_URL: 'postgresql://localhost/synthetic',
    MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS: JSON.stringify(entries),
  });
}
function entry(origin: string, binding = boundAccount()): ProviderCapabilityConnector {
  return {
    provider: binding.provider,
    companyId: binding.companyId,
    connectorId: binding.connectorId,
    credentialRef: binding.privateCredentialRef,
    profile: binding.profile,
    origin,
    serviceCredential: randomUUID(),
  };
}
function transport(origin: string, binding = boundAccount()): PrivateProviderCapabilityTransport {
  return new PrivateProviderCapabilityTransport(config([entry(origin, binding)]));
}
function read(
  port: PrivateProviderCapabilityTransport,
  binding = boundAccount(),
  signal = new AbortController().signal,
) {
  return port.readCapabilities(binding, signal);
}
function reply(response: ServerResponse, payload: unknown = rawCapabilities()): void {
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify(payload));
}
function normalized(port: PrivateProviderCapabilityTransport, binding = boundAccount()) {
  return new ProviderContractAdapter(port, [
    { operation: 'message.text', direction: 'outgoing', chatKind: 'direct' },
  ]).readCapabilities(binding, new AbortController().signal);
}
it('P2-01 fixes GET path and server Bearer while preserving opaque native ID bytes', async () => {
  const binding = boundAccount({ nativeAccountId: '-90071992547409931234/ø?#%' });
  const requests: { method: string | undefined; url: string | undefined; authorized: boolean }[] =
    [];
  let credential = '';
  const origin = await listen((request, response) => {
    requests.push({
      method: request.method,
      url: request.url,
      authorized: request.headers.authorization === 'Bearer ' + credential,
    });
    reply(response);
  });
  const registration = entry(origin, binding);
  credential = registration.serviceCredential;
  const result = await read(
    new PrivateProviderCapabilityTransport(config([registration])),
    binding,
  );
  expect(result.status).toBe('observed');
  expect(requests).toEqual([
    {
      method: 'GET',
      url: '/v1/accounts/' + encodeURIComponent(binding.nativeAccountId) + '/capabilities',
      authorized: true,
    },
  ]);
});
it.each(['provider', 'connectorId', 'companyId', 'privateCredentialRef', 'profile'] as const)(
  'P2-02 denies mismatched registry tuple field %s before IO',
  async (key) => {
    let reads = 0;
    const origin = await listen((_request, response) => {
      reads++;
      reply(response);
    });
    const binding = boundAccount();
    const patch: Partial<ServerBoundAccount> =
      key === 'provider' ? { provider: 'max' } : { [key]: 'different' };
    expect(await read(transport(origin), boundAccount(patch))).toEqual(
      outcome('unavailable', 'provider_not_configured'),
    );
    expect(reads).toBe(0);
    expect(binding.resourceRevision).toBe(1);
  },
);
it('P2-03 missing server configuration fails closed', async () => {
  expect(await read(new PrivateProviderCapabilityTransport(config([])))).toEqual(
    outcome('unavailable', 'provider_not_configured'),
  );
});
it.each(['.', '..'])(
  'P2-04 rejects normalized dot segment %s before IO',
  async (nativeAccountId) => {
    let reads = 0;
    const origin = await listen((_request, response) => {
      reads++;
      reply(response);
    });
    expect(await read(transport(origin), boundAccount({ nativeAccountId }))).toEqual(
      outcome('invalid_observation', 'invalid_response'),
    );
    expect(reads).toBe(0);
  },
);
it.each([201, 202, 206, 401, 403, 404, 503])(
  'P2-05 preserves actual private HTTP %s without observations',
  async (status) => {
    const origin = await listen((_request, response) => {
      response.writeHead(status);
      response.end();
    });
    expect(await normalized(transport(origin))).toEqual(
      outcome('unavailable', 'provider_unavailable', status),
    );
  },
);
it('P2-06 refuses redirects without forwarding the Bearer', async () => {
  let second = 0;
  const target = await listen((_request, response) => {
    second++;
    reply(response);
  });
  const origin = await listen((_request, response) => {
    response.writeHead(302, { Location: target });
    response.end();
  });
  expect(await read(transport(origin))).toEqual(
    outcome('unavailable', 'provider_unavailable', 302),
  );
  expect(second).toBe(0);
});
it.each(['header', 'stream'])('P2-07 rejects oversized %s body', async (kind) => {
  const origin = await listen((_request, response) => {
    if (kind === 'header') response.setHeader('Content-Length', 1048577);
    response.write(' '.repeat(1048577));
    response.end();
  });
  expect(await read(transport(origin))).toEqual(
    outcome('invalid_observation', 'invalid_response', 200),
  );
});
it('P2-08 enforces the actual total deadline while streaming and returns no late facts', async () => {
  const origin = await listen((_request, response) => {
    response.writeHead(200);
    response.write('{');
  });
  const started = performance.now();
  expect(await normalized(transport(origin))).toEqual(outcome('unavailable', 'timeout', 200));
  expect(performance.now() - started).toBeGreaterThanOrEqual(1900);
  expect(performance.now() - started).toBeLessThan(4500);
});
it('P2-09 pre-cancelled reads perform zero IO', async () => {
  let reads = 0;
  const origin = await listen((_request, response) => {
    reads++;
    reply(response);
  });
  const controller = new AbortController();
  controller.abort();
  expect(await read(transport(origin), boundAccount(), controller.signal)).toEqual(
    outcome('cancelled', 'cancelled'),
  );
  expect(reads).toBe(0);
});
it('P2-10 caller cancellation interrupts streaming and retains only safe actual status', async () => {
  const controller = new AbortController();
  const origin = await listen((_request, response) => {
    response.writeHead(200);
    response.write('{');
    setTimeout(() => {
      controller.abort();
    }, 20);
  });
  expect(await read(transport(origin), boundAccount(), controller.signal)).toEqual(
    outcome('cancelled', 'cancelled', 200),
  );
});
it.each(['json', 'schema', 'identity'])('P2-11 rejects invalid %s observation', async (kind) => {
  const origin = await listen((_request, response) => {
    if (kind === 'json') response.end('{');
    else reply(response, kind === 'schema' ? {} : rawCapabilities({ accountId: 'foreign' }));
  });
  expect(await normalized(transport(origin))).toEqual(
    outcome('invalid_observation', 'invalid_response', 200),
  );
});
it('P2-12 provider outage is isolated and recovery is observed without caching false', async () => {
  let failed = true;
  const originA = await listen((_request, response) => {
    if (failed) {
      response.writeHead(503);
      response.end();
    } else reply(response);
  });
  const originB = await listen((_request, response) => {
    reply(response);
  });
  const a = boundAccount();
  const b = boundAccount({ provider: 'max', connectorId: 'second' });
  const port = new PrivateProviderCapabilityTransport(
    config([entry(originA, a), entry(originB, b)]),
  );
  expect((await read(port, a)).status).toBe('unavailable');
  expect((await read(port, b)).status).toBe('observed');
  failed = false;
  expect((await read(port, a)).status).toBe('observed');
});
it.each([true, false, null])(
  'P2-13 preserves explicit private lifecycle_stop=%s without dispatch authority',
  async (support) => {
    const origin = await listen((_request, response) => {
      reply(response, rawCapabilities({ lifecycle_stop: support }));
    });
    const result = await normalized(transport(origin));
    expect(result.status).toBe('observed');
    if (result.status !== 'observed') throw new Error('Observation missing');
    expect(result.technicalCapabilities).toEqual({
      lifecycleStop: { support, presence: 'explicit', provenance: 'advertised' },
    });
    expect(result.facts.some((fact) => fact.operation === 'lifecycle_stop')).toBe(false);
  },
);
it('P2-14 missing lifecycle_stop is unknown and omitted', async () => {
  const origin = await listen((_request, response) => {
    reply(response);
  });
  const result = await normalized(transport(origin));
  expect(result.status).toBe('observed');
  expect(Object.hasOwn(result, 'technicalCapabilities')).toBe(false);
});
it('P2-15 malformed lifecycle_stop invalidates observation', async () => {
  const origin = await listen((_request, response) => {
    reply(response, rawCapabilities({ lifecycle_stop: 'true' }));
  });
  expect((await normalized(transport(origin))).status).toBe('invalid_observation');
});
it('P2-16 freezes registry and rejects duplicate full tuples with generic errors', () => {
  const registration = entry('http://127.0.0.1:1');
  const parsed = config([registration]);
  expect(Object.isFrozen(parsed.providerCapabilityConnectors)).toBe(true);
  expect(Object.isFrozen(parsed.providerCapabilityConnectors[0])).toBe(true);
  expect(() => config([registration, registration])).toThrow(
    'Invalid configuration keys: MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS',
  );
});
it.each(['{', '[{}]', '[true]'])(
  'P2-17 rejects malformed registry with generic errors %s',
  (input) => {
    expect(
      () =>
        new AppConfig({
          DATABASE_URL: 'postgresql://localhost/synthetic',
          MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS: input,
        }),
    ).toThrow('Invalid configuration keys: MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS');
  },
);
it.each(['http://127.0.0.1/path', 'http://127.0.0.1?query', 'http://127.0.0.1#fragment'])(
  'P2-18 rejects non-origin connector configuration %s',
  (origin) => {
    expect(() => config([entry(origin)])).toThrow(
      'Invalid configuration keys: MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS',
    );
  },
);
