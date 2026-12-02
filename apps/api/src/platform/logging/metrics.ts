import { redactDiagnostic, type SafeDiagnosticRecord } from './redaction.js';

interface Aggregate {
  readonly dimensions: Readonly<
    Pick<SafeDiagnosticRecord, 'operation' | 'surface' | 'outcome' | 'reason'>
  >;
  count: number;
  failures: number;
  durationCount: number;
  durationSum: number;
  durationMax: number;
  backlogDepth: number | null;
  backlogAgeMilliseconds: number | null;
}
export type MetricOutcome = 'recorded' | 'invalid_input' | 'series_limit';
export interface MetricSnapshot {
  readonly series: readonly Readonly<Aggregate>[];
  readonly rejected: number;
  readonly sinkFailures: number;
}
const seriesLimit = 1022;

export class DiagnosticMetrics {
  private readonly series = new Map<string, Aggregate>();
  private rejected = 0;
  private sinkFailures = 0;

  recordSinkFailure(): void {
    this.sinkFailures = Math.min(Number.MAX_SAFE_INTEGER, this.sinkFailures + 1);
  }

  recordOutcome(input: unknown): MetricOutcome {
    const dimensions = redactDiagnostic(input);
    if (dimensions.status !== 'safe') return this.reject('invalid_input');
    const aggregate = this.resolve(dimensions.value);
    if (!aggregate) return this.reject('series_limit');
    aggregate.count = Math.min(Number.MAX_SAFE_INTEGER, aggregate.count + 1);
    if (dimensions.value.outcome === 'failed')
      aggregate.failures = Math.min(Number.MAX_SAFE_INTEGER, aggregate.failures + 1);
    return 'recorded';
  }

  observeDuration(input: unknown, milliseconds: number): MetricOutcome {
    if (!Number.isFinite(milliseconds) || milliseconds < 0) return this.reject('invalid_input');
    const dimensions = redactDiagnostic(input);
    if (dimensions.status !== 'safe') return this.reject('invalid_input');
    const aggregate = this.resolve(dimensions.value);
    if (!aggregate) return this.reject('series_limit');
    aggregate.durationCount = Math.min(Number.MAX_SAFE_INTEGER, aggregate.durationCount + 1);
    aggregate.durationSum = Math.min(Number.MAX_SAFE_INTEGER, aggregate.durationSum + milliseconds);
    aggregate.durationMax = Math.max(aggregate.durationMax, milliseconds);
    return 'recorded';
  }

  observeBacklog(input: unknown, depth: number, ageMilliseconds: number): MetricOutcome {
    if (
      !Number.isSafeInteger(depth) ||
      depth < 0 ||
      !Number.isFinite(ageMilliseconds) ||
      ageMilliseconds < 0
    )
      return this.reject('invalid_input');
    const dimensions = redactDiagnostic(input);
    if (dimensions.status !== 'safe') return this.reject('invalid_input');
    const aggregate = this.resolve(dimensions.value);
    if (!aggregate) return this.reject('series_limit');
    aggregate.backlogDepth = depth;
    aggregate.backlogAgeMilliseconds = ageMilliseconds;
    return 'recorded';
  }

  snapshot(): MetricSnapshot {
    return {
      series: [...this.series.values()].map((value) => Object.freeze({ ...value })),
      rejected: this.rejected,
      sinkFailures: this.sinkFailures,
    };
  }

  private reject(outcome: 'invalid_input' | 'series_limit'): MetricOutcome {
    this.rejected = Math.min(Number.MAX_SAFE_INTEGER, this.rejected + 1);
    return outcome;
  }

  private resolve(dimensions: SafeDiagnosticRecord): Aggregate | undefined {
    const key = [
      dimensions.operation,
      dimensions.surface,
      dimensions.outcome,
      dimensions.reason,
    ].join(':');
    const existing = this.series.get(key);
    if (existing) return existing;
    if (this.series.size >= seriesLimit) return undefined;
    const aggregate = {
      dimensions: Object.freeze({
        operation: dimensions.operation,
        surface: dimensions.surface,
        outcome: dimensions.outcome,
        reason: dimensions.reason,
      }),
      count: 0,
      failures: 0,
      durationCount: 0,
      durationSum: 0,
      durationMax: 0,
      backlogDepth: null,
      backlogAgeMilliseconds: null,
    };
    this.series.set(key, aggregate);
    return aggregate;
  }
}
