import 'reflect-metadata';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Controller, Get, Req, HttpException, Module, type INestApplication } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { MessageBoxApiError } from '@app/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DomainExceptionFilter, readHttpCorrelation } from '../../src/platform/http/errors.js';
import { DiagnosticMetrics } from '../../src/platform/logging/metrics.js';
import {
  DiagnosticSink,
  StructuredLogger,
  type SafeLogRecord,
} from '../../src/platform/logging/logger.js';

class SyntheticController {
  correlation(request: IncomingMessage): { correlationId: string | undefined } {
    return { correlationId: readHttpCorrelation(request) };
  }
  ok(): { status: string } {
    return { status: 'ok' };
  }
  unknown(): never {
    throw new Error('PRIVATE_PAYLOAD', { cause: { token: 'PRIVATE_PAYLOAD' } });
  }
  denied(): never {
    throw new HttpException({ message: 'PRIVATE_PAYLOAD', credentials: ['PRIVATE_PAYLOAD'] }, 403);
  }
}
Controller()(SyntheticController);
Req()(SyntheticController.prototype, 'correlation', 0);
function registerRoute(name: 'ok' | 'unknown' | 'denied' | 'correlation'): void {
  const descriptor = Object.getOwnPropertyDescriptor(SyntheticController.prototype, name);
  if (!descriptor) throw new Error('Missing fixture route');
  Get(name)(SyntheticController.prototype, name, descriptor);
}
registerRoute('ok');
registerRoute('correlation');
registerRoute('unknown');
registerRoute('denied');
let initialized = false;
class HttpFixtureModule {
  onModuleInit(): void {
    initialized = true;
  }
}
Module({
  controllers: [SyntheticController],
  providers: [
    {
      provide: DomainExceptionFilter,
      useFactory: (adapter: HttpAdapterHost): DomainExceptionFilter =>
        new DomainExceptionFilter(adapter),
      inject: [HttpAdapterHost],
    },
  ],
})(HttpFixtureModule);
class CapturingSink extends DiagnosticSink {
  readonly records: SafeLogRecord[] = [];
  fail = false;
  write(record: SafeLogRecord): void {
    if (this.fail) throw new Error('PRIVATE_SINK');
    this.records.push(record);
  }
}
const sink = new CapturingSink();
const metrics = new DiagnosticMetrics();
let app: INestApplication;
let origin: string;

beforeAll(async () => {
  app = await NestFactory.create(HttpFixtureModule, { logger: false, abortOnError: false });
  const filter = app.get(DomainExceptionFilter);
  const logger = new StructuredLogger(sink, metrics);
  app.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const correlationId = filter.assignCorrelation(request);
    expect(filter.assignCorrelation(request)).toBe(correlationId);
    logger.observeHttp(response, correlationId, () => filter.errorCode(request));
    next();
  });
  app.useGlobalFilters(filter);
  await app.listen(0, '127.0.0.1');
  origin = await app.getUrl();
  expect(initialized).toBe(true);
});
beforeEach(() => {
  sink.records.length = 0;
  sink.fail = false;
});
afterAll(async () => {
  await app.close();
});

describe('actual HTTP filter and completion diagnostics', () => {
  it('links one final error log to the safe envelope without payload or cause', async () => {
    const response = await fetch(origin + '/unknown');
    const body = MessageBoxApiError.parse(await response.json());

    expect(response.status).toBe(500);
    expect(sink.records).toHaveLength(1);
    expect(sink.records[0]).toMatchObject({
      correlationId: body.error.correlationId,
      errorCode: 'INTERNAL_ERROR',
      httpStatus: 500,
    });
    expect(JSON.stringify({ body, logs: sink.records })).not.toContain('PRIVATE_');
  });

  it('ignores client correlation headers and returns only the permitted denial code', async () => {
    const response = await fetch(origin + '/denied', {
      headers: { 'x-correlation-id': 'CLIENT_PRIVATE_ID', authorization: 'PRIVATE_PAYLOAD' },
    });
    const body = MessageBoxApiError.parse(await response.json());

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('ACCESS_DENIED');
    expect(sink.records).toHaveLength(1);
    expect(sink.records[0]).toMatchObject({
      correlationId: body.error.correlationId,
      errorCode: 'ACCESS_DENIED',
    });
    expect(JSON.stringify({ body, logs: sink.records })).not.toContain('PRIVATE');
  });

  it('keeps simultaneous request correlations isolated with exactly one completion each', async () => {
    const responses = await Promise.all([fetch(origin + '/unknown'), fetch(origin + '/denied')]);
    const first = MessageBoxApiError.parse(await responses[0].json());
    const second = MessageBoxApiError.parse(await responses[1].json());

    expect(first.error.correlationId).not.toBe(second.error.correlationId);
    expect(sink.records).toHaveLength(2);
    expect(sink.records.map((record) => record.correlationId).sort()).toEqual(
      [first.error.correlationId, second.error.correlationId].sort(),
    );
  });

  it('contains sink failure without changing the HTTP response or losing metrics', async () => {
    const failures = metrics.snapshot().sinkFailures;
    sink.fail = true;

    const response = await fetch(origin + '/unknown');
    const body = MessageBoxApiError.parse(await response.json());

    expect(response.status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(sink.records).toEqual([]);
    expect(metrics.snapshot().sinkFailures).toBe(failures + 1);
  });

  it('records successful completion once with an actual monotonic duration', async () => {
    const response = await fetch(origin + '/ok');
    await response.text();

    expect(response.status).toBe(200);
    expect(sink.records).toHaveLength(1);
    expect(sink.records[0]).toMatchObject({
      outcome: 'completed',
      reason: 'none',
      httpStatus: 200,
    });
    expect(metrics.snapshot().series).toContainEqual(
      expect.objectContaining({
        dimensions: { operation: 'http', surface: 'api', outcome: 'completed', reason: 'none' },
        durationCount: 1,
      }),
    );
  });
  it('exposes only the server correlation to the controller and keeps it identical in diagnostics', async () => {
    const response = await fetch(origin + '/correlation', {
      headers: { 'x-correlation-id': 'synthetic-private-id' },
    });
    const body: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(sink.records).toHaveLength(1);
    expect(body).toEqual({ correlationId: sink.records[0]?.correlationId });
    expect(JSON.stringify(body)).not.toContain('synthetic-private');
    expect(
      readHttpCorrelation({ headers: { 'x-correlation-id': 'synthetic-private-id' } }),
    ).toBeUndefined();
  });
});
