import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { IncomingMessage } from 'node:http';
import { Socket } from 'node:net';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AppConfig } from '#platform/config/app-config';
import { CabinetBrowserPolicy } from '../../src/modules/integration-entrypoints/application/cabinet-browser-policy.js';

const receipt = z.object({
  status: z.literal('PASS'),
  compiledProductionRoot: z.literal(true),
  generatedBatch: z.literal('082_002'),
  cases: z.array(z.object({ id: z.string(), status: z.literal('PASS') })).min(60),
  cleanup: z.literal('PASS'),
});

describe('MB4-082 cabinet SSO production HTTP and generated PostgreSQL', () => {
  it('admits a same-origin credentialless current GET with no Origin on the private hop', () => {
    const browser = new CabinetBrowserPolicy(
      new AppConfig({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgres://fixture:fixture@localhost/fixture',
        LOCAL_AUTH_PUBLIC_ORIGIN: 'https://cabinet.invalid:18482',
      }),
    );
    const socket = new Socket();
    Object.defineProperty(socket, 'remoteAddress', { value: '127.0.0.1' });
    const request = new IncomingMessage(socket);
    request.method = 'GET';
    request.url = '/api/v1/cabinet-sso/current';
    vi.spyOn(request, 'headersDistinct', 'get').mockReturnValue({
      host: ['cabinet.invalid:18482'],
      'sec-fetch-site': ['same-origin'],
      'sec-fetch-mode': ['cors'],
      'sec-fetch-dest': ['empty'],
    });

    expect(() => {
      browser.requireCurrent(request);
    }).not.toThrow();
  });

  it('enforces crypto, tenant authority, replay, renewal, revoke, rollback and durable credentials', async () => {
    const script = new URL(
      '../../../../.cache/messagebox-v4/mb4-082/continuation-owner-extra/http-db.mjs',
      import.meta.url,
    );
    await promisify(execFile)(process.execPath, [script.pathname], { timeout: 110000 });
    const file = new URL(
      '../../../../.cache/messagebox-v4/mb4-082/continuation-owner-extra/http-db-result-latest.json',
      import.meta.url,
    );
    const result = receipt.parse(JSON.parse(await readFile(file, 'utf8')));
    expect(new Set(result.cases.map((entry) => entry.id)).size).toBe(result.cases.length);
  }, 115000);
});
