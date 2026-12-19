import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { describe, expect, it } from 'vitest';
import { DiagnosticMetrics } from './metrics.js';
import { DiagnosticSink, StructuredLogger, type SafeLogRecord } from './logger.js';
import {
  DiagnosticOperation,
  DiagnosticSurface,
  DiagnosticOutcome,
  DiagnosticReason,
  redactDiagnostic,
} from './redaction.js';

const diagnostic = {
  operation: 'http',
  surface: 'api',
  outcome: 'failed',
  reason: 'internal_error',
};
const context = { correlationId: '3db06793-2d17-459c-a30e-c2415d11be51' };

class CapturingSink extends DiagnosticSink {
  readonly records: SafeLogRecord[] = [];
  write(record: SafeLogRecord): void {
    this.records.push(record);
  }
}
class FailingSink extends DiagnosticSink {
  write(_record: SafeLogRecord): void {
    throw new Error('private sink payload');
  }
}

describe('safe diagnostics', () => {
  it.each([
    [401, 'SESSION_UNAVAILABLE', 'access_denied'],
    [403, 'ACCESS_DENIED', 'access_denied'],
    [409, 'TRANSACTION_BUSY', 'dependency_unavailable'],
    [409, 'VERSION_CONFLICT', 'none'],
    [422, 'VALIDATION_FAILED', 'invalid_input'],
    [429, 'RATE_LIMITED', 'access_denied'],
    [500, 'INTERNAL_ERROR', 'internal_error'],
    [503, 'DEPENDENCY_UNAVAILABLE', 'dependency_unavailable'],
  ] as const)('reports HTTP %i %s consistently in logs and metrics', (status, code, reason) => {
    const sink = new CapturingSink();
    const metrics = new DiagnosticMetrics();
    const logger = new StructuredLogger(sink, metrics);
    const response = new ServerResponse(new IncomingMessage(new Socket()));
    response.statusCode = status;

    logger.observeHttp(response, context.correlationId, () => code);
    response.emit('finish');
    response.emit('close');

    const expected = { outcome: 'failed', reason };
    expect(sink.records).toMatchObject([{ ...expected, httpStatus: status, errorCode: code }]);
    expect(metrics.snapshot().series).toMatchObject([
      { dimensions: expected, failures: 1, durationCount: 1 },
    ]);
  });

  it('projects permitted fields without nested payload or custom serialization', () => {
    const sink = new CapturingSink();
    const logger = new StructuredLogger(sink, new DiagnosticMetrics());
    const input = {
      ...diagnostic,
      payload: { token: 'private-token' },
      toJSON: () => {
        throw new Error('not called');
      },
    };

    expect(logger.write(context, input)).toBe('written');
    expect(sink.records).toEqual([{ ...diagnostic, ...context }]);
  });

  it('does not invoke accessors or accept inherited diagnostic values', () => {
    const input = Object.defineProperty({}, 'operation', {
      get: () => {
        throw new Error('not called');
      },
    });

    expect(redactDiagnostic(input)).toEqual({ status: 'invalid_input' });
    expect(redactDiagnostic(Object.create(diagnostic))).toEqual({ status: 'invalid_input' });
  });

  it('contains throwing proxy inspection without fallback serialization', () => {
    const input = new Proxy(
      {},
      {
        getOwnPropertyDescriptor: () => {
          throw new Error('private');
        },
      },
    );

    expect(redactDiagnostic(input)).toEqual({ status: 'invalid_input' });
  });

  it('records a sink failure without recursive logging', () => {
    const metrics = new DiagnosticMetrics();
    const logger = new StructuredLogger(new FailingSink(), metrics);

    expect(logger.write(context, diagnostic)).toBe('failed_safe');
    expect(metrics.snapshot().sinkFailures).toBe(1);
  });

  it('rejects identifier labels and does not invent unmeasured duration or backlog', () => {
    const metrics = new DiagnosticMetrics();

    expect(metrics.recordOutcome({ ...diagnostic, operation: 'private-user-id' })).toBe(
      'invalid_input',
    );
    expect(metrics.recordOutcome(diagnostic)).toBe('recorded');
    expect(metrics.snapshot().series).toEqual([
      {
        dimensions: diagnostic,
        count: 1,
        failures: 1,
        durationCount: 0,
        durationSum: 0,
        durationMax: 0,
        backlogDepth: null,
        backlogAgeMilliseconds: null,
      },
    ]);
  });

  it('rejects nonfinite measurements', () => {
    const metrics = new DiagnosticMetrics();

    expect(metrics.observeDuration(diagnostic, Number.NaN)).toBe('invalid_input');
    expect(metrics.observeBacklog(diagnostic, -1, 0)).toBe('invalid_input');
    expect(metrics.snapshot().series).toEqual([]);
  });
});

describe('diagnostics acceptance boundaries', () => {
  it('drops cyclic oversized nested payloads and rejects malformed permitted fields safely', () => {
    const sink = new CapturingSink();
    const logger = new StructuredLogger(sink, new DiagnosticMetrics());
    const payload: Record<string, unknown> = {
      credential: 'PRIVATE_CANARY',
      message: 'PRIVATE_CANARY',
      qr: 'PRIVATE_CANARY',
      addresses: ['PRIVATE_CANARY'],
      providerIds: ['PRIVATE_CANARY'],
      error: new Error('PRIVATE_CANARY', { cause: { ticket: 'PRIVATE_CANARY' } }),
      body: 'PRIVATE_CANARY'.repeat(100000),
    };
    payload['self'] = payload;
    const input = {
      ...diagnostic,
      payload,
      toJSON: () => {
        throw new Error('private');
      },
    };

    expect(logger.write(context, input)).toBe('written');
    expect(JSON.stringify(sink.records).includes('PRIVATE_CANARY')).toBe(false);
    expect(logger.write(context, { ...diagnostic, operation: 'http\r\nPRIVATE_CANARY' })).toBe(
      'invalid_input',
    );
    expect(logger.write(context, { ...diagnostic, reason: 'x'.repeat(1000000) })).toBe(
      'invalid_input',
    );
    expect(logger.write({ correlationId: 'PRIVATE_CANARY' }, diagnostic)).toBe('invalid_input');
    expect(sink.records).toHaveLength(1);
  });

  it('records actual latency and backlog with closed dimensions and bounds the full catalogue', () => {
    const metrics = new DiagnosticMetrics();
    const combinations = DiagnosticOperation.options.flatMap((operation) =>
      DiagnosticSurface.options.flatMap((surface) =>
        DiagnosticOutcome.options.flatMap((outcome) =>
          DiagnosticReason.options.map((reason) => ({ operation, surface, outcome, reason })),
        ),
      ),
    );
    for (const input of combinations) expect(metrics.recordOutcome(input)).toBe('recorded');

    expect(metrics.snapshot().series).toHaveLength(588);
    expect(metrics.snapshot().series.length + 2).toBeLessThanOrEqual(1024);
    expect(metrics.observeDuration(diagnostic, 12)).toBe('recorded');
    expect(metrics.observeDuration(diagnostic, 30)).toBe('recorded');
    expect(metrics.observeBacklog(diagnostic, 4, 125)).toBe('recorded');
    expect(
      metrics
        .snapshot()
        .series.find((value) => JSON.stringify(value.dimensions) === JSON.stringify(diagnostic)),
    ).toMatchObject({
      count: 1,
      failures: 1,
      durationCount: 2,
      durationSum: 42,
      durationMax: 30,
      backlogDepth: 4,
      backlogAgeMilliseconds: 125,
    });
    expect(metrics.recordOutcome({ ...diagnostic, operation: 'PRIVATE_CANARY' })).toBe(
      'invalid_input',
    );
    expect(metrics.snapshot().rejected).toBe(1);
    expect(JSON.stringify(metrics.snapshot()).includes('PRIVATE_CANARY')).toBe(false);
  });
});
