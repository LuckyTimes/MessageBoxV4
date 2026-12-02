import type { ServerResponse } from 'node:http';
import type { MessageBoxErrorCode } from '@app/contracts';
import { Logger } from '@nestjs/common';
import { DiagnosticMetrics } from './metrics.js';
import {
  redactContext,
  redactDiagnostic,
  type SafeDiagnosticRecord,
  type SafeOperationContext,
} from './redaction.js';

export type DiagnosticWriteOutcome = 'written' | 'invalid_input' | 'failed_safe';
export type SafeLogRecord = SafeDiagnosticRecord & SafeOperationContext;
export abstract class DiagnosticSink {
  abstract write(record: SafeLogRecord): void;
}

export class NestDiagnosticSink extends DiagnosticSink {
  private readonly logger = new Logger('MessageBoxDiagnostic');

  write(record: SafeLogRecord): void {
    this.logger.log(record);
  }
}

export class StructuredLogger {
  constructor(
    private readonly sink: DiagnosticSink,
    private readonly metrics: DiagnosticMetrics,
  ) {}

  observeHttp(
    response: ServerResponse,
    correlationId: string,
    errorCode: () => MessageBoxErrorCode | undefined,
  ): void {
    const started = performance.now();
    let completed = false;
    const finish = (aborted: boolean): void => {
      if (completed) return;
      completed = true;
      response.off('finish', onFinish);
      response.off('close', onClose);
      const diagnostic = {
        operation: 'http',
        surface: 'api',
        outcome: aborted || response.statusCode >= 400 ? 'failed' : 'completed',
        reason: aborted
          ? 'dependency_unavailable'
          : response.statusCode >= 400
            ? 'internal_error'
            : 'none',
        httpStatus: response.statusCode,
      };
      const code = errorCode();
      this.metrics.recordOutcome(diagnostic);
      this.metrics.observeDuration(diagnostic, performance.now() - started);
      this.write({ correlationId }, code ? { ...diagnostic, errorCode: code } : diagnostic);
    };
    const onFinish = (): void => {
      finish(false);
    };
    const onClose = (): void => {
      finish(!response.writableFinished);
    };
    response.once('finish', onFinish);
    response.once('close', onClose);
  }

  write(context: unknown, input: unknown): DiagnosticWriteOutcome {
    const safeContext = redactContext(context);
    const safeDiagnostic = redactDiagnostic(input);
    if (safeContext.status !== 'safe' || safeDiagnostic.status !== 'safe') return 'invalid_input';
    try {
      this.sink.write(Object.freeze({ ...safeDiagnostic.value, ...safeContext.value }));
      return 'written';
    } catch {
      this.metrics.recordSinkFailure();
      return 'failed_safe';
    }
  }
}
