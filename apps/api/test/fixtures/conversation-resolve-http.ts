import 'reflect-metadata';
import { VersioningType, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ProviderDirectResolve, type ProviderDirectResolveBackend } from '#modules/connections';
import { DomainExceptionFilter } from '#platform/http/errors';
import { AppModule } from '../../src/app.module.js';
import {
  nativeResult,
  resolveMutationHeaders,
  type NativeLookup,
  type ResolveScenario,
} from './conversation-resolve.js';
import { registerOutgoingCommandBodyParser } from '#modules/messaging';
import type { ProviderAccountsFixture } from './provider-accounts.js';

export const publicOrigin = 'https://resolve.example.invalid';
export const resolvePath = '/api/v1/conversations/resolve';
export const phone = { kind: 'phone', value: '+12025550101' } as const;
export const username = { kind: 'username', value: 'FixtureUser' } as const;
export const telegram = { provider: 'telegram', peerId: '900719925474099301' } as const;

export class SyntheticDirectResolve {
  epoch = 'synthetic-resolve-epoch';
  readiness: 'ready' | 'unknown' | 'unavailable' = 'ready';
  resolve: boolean | null = true;
  startConversation: boolean | null = true;
  readonly calls: NativeLookup[] = [];

  constructor(
    readonly lookup: (input: NativeLookup) => unknown = (input) => nativeResult(input, telegram),
  ) {}

  current(route: NativeLookup['route'], addressKind: NativeLookup['address']['kind']): unknown {
    return {
      route,
      addressKind,
      readiness: this.readiness,
      runtimeEpoch: this.epoch,
      resolve: this.resolve,
      startConversation: this.startConversation,
    };
  }
}

export class ResolveHttpFixture {
  readonly backends = new Map<string, SyntheticDirectResolve>();

  constructor(
    readonly app: INestApplication,
    readonly url: string,
  ) {
    const facade = app.get(ProviderDirectResolve);
    const current: ProviderDirectResolveBackend['current'] = (route, kind) =>
      this.backends.get(route.account.accountId)?.current(route, kind);
    const lookup: ProviderDirectResolveBackend['lookup'] = async (input) => {
      const fixture = this.backends.get(input.route.account.accountId);
      if (!fixture) throw new Error('Missing synthetic provider account');
      fixture.calls.push(input);
      return await Promise.resolve(fixture.lookup(input));
    };
    facade.register({ provider: 'telegram', current, lookup });
    facade.register({ provider: 'whatsapp', current, lookup });
    facade.register({ provider: 'max', current, lookup });
  }

  bind(s: ResolveScenario, lookup?: SyntheticDirectResolve['lookup']): SyntheticDirectResolve {
    const backend = new SyntheticDirectResolve(lookup);
    this.backends.set(s.accountId, backend);
    return backend;
  }

  async post(
    path: string,
    headers: Headers,
    data: unknown,
  ): Promise<
    Readonly<{
      status: number;
      noStore: string | null;
      body: unknown;
      text: string;
    }>
  > {
    const response = await fetch(this.url + path, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });
    const text = await response.text();
    const body: unknown = JSON.parse(text);
    return {
      status: response.status,
      noStore: response.headers.get('cache-control'),
      body,
      text,
    };
  }
}

export async function resolveHttpHeaders(
  fixture: ProviderAccountsFixture,
  scenario: ResolveScenario,
): Promise<Headers> {
  const { cookie, origin, csrfToken } = await resolveMutationHeaders(
    fixture,
    scenario,
    publicOrigin,
  );
  return new Headers({
    'content-type': 'application/json',
    cookie,
    origin,
    'x-csrf-token': csrfToken,
  });
}

export async function bootResolveHttp(): Promise<ResolveHttpFixture> {
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  try {
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalFilters(app.get(DomainExceptionFilter));
    registerOutgoingCommandBodyParser(app);
    await app.listen(0, '127.0.0.1');
    return new ResolveHttpFixture(app, await app.getUrl());
  } catch (error) {
    await app.close();
    throw error;
  }
}
