import { createHash } from 'node:crypto';
import { test as base, expect } from '@playwright/test';
import { z } from 'zod';

const inputSchema = z
  .object({
    runId: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/),
    seed: z.literal('MB4-D10-1'),
    clockOrigin: z.literal('2026-01-01T00:00:00.000Z'),
  })
  .strict();
type FixtureInput = z.infer<typeof inputSchema>;
type Invalidation = Readonly<{ tenant: 'A' | 'B'; key: string }>;
type Handle = Readonly<{ id: number; generation: number }>;

export function validateFixtureInput(input: unknown): Readonly<FixtureInput> {
  return Object.freeze(inputSchema.parse(input));
}

export class ErrorCollector {
  private consoleCount = 0;
  private pageCount = 0;
  recordConsole(type: string): void {
    if (type === 'error') this.consoleCount += 1;
  }
  recordPage(): void {
    this.pageCount += 1;
  }
  summary(): Readonly<{ consoleErrors: number; pageErrors: number }> {
    return Object.freeze({ consoleErrors: this.consoleCount, pageErrors: this.pageCount });
  }
  assertClean(): void {
    if (this.consoleCount || this.pageCount)
      throw new Error(`Browser errors: console=${this.consoleCount}, page=${this.pageCount}`);
  }
}

export class TransportFixture {
  private readonly input: Readonly<FixtureInput>;
  private readonly pending = new Map<Handle, Invalidation>();
  private generation = 0;
  private ordinal = 0;
  private instantMs: number;
  private closed = false;
  constructor(input: unknown) {
    this.input = validateFixtureInput(input);
    this.instantMs = Date.parse(this.input.clockOrigin);
  }
  snapshot(): Readonly<FixtureInput & { generation: number; instantMs: number; closed: boolean }> {
    return Object.freeze({
      ...this.input,
      generation: this.generation,
      instantMs: this.instantMs,
      closed: this.closed,
    });
  }
  advance(milliseconds: number): void {
    this.assertOpen();
    if (
      !Number.isSafeInteger(milliseconds) ||
      milliseconds < 0 ||
      !Number.isSafeInteger(this.instantMs + milliseconds)
    )
      throw new Error('Invalid clock advance');
    this.instantMs += milliseconds;
  }
  holdInvalidation(input: Invalidation): Handle {
    this.assertOpen();
    if (!input.key || this.pending.size >= 32)
      throw new Error('Invalid or full fixture input queue');
    const handle = Object.freeze({ id: ++this.ordinal, generation: this.generation });
    this.pending.set(handle, Object.freeze({ ...input }));
    return handle;
  }
  releaseInvalidation(
    handle: Handle,
  ): Readonly<Invalidation & { generation: number; ordinal: number }> {
    this.assertOpen();
    const input = this.pending.get(handle);
    if (!input || handle.generation !== this.generation)
      throw new Error('Stale or foreign fixture handle');
    this.pending.delete(handle);
    return Object.freeze({ ...input, generation: this.generation, ordinal: handle.id });
  }
  reset(): void {
    this.assertOpen();
    this.pending.clear();
    this.generation += 1;
    this.ordinal = 0;
    this.instantMs = Date.parse(this.input.clockOrigin);
  }
  dispose(): void {
    if (this.closed) return;
    this.reset();
    this.closed = true;
  }
  media(): {
    bytes: Uint8Array;
    name: string;
    mimeType: string;
    sha256: string;
    identity: Readonly<{ seed: string; runId: string; tenant: 'A'; key: string }>;
  } {
    this.assertOpen();
    const bytes = Uint8Array.from({ length: 65536 }, (_, index) => index % 251);
    return {
      bytes,
      name: 'synthetic-64k.bin',
      mimeType: 'application/octet-stream',
      sha256: createHash('sha256').update(bytes).digest('hex'),
      identity: Object.freeze({
        seed: this.input.seed,
        runId: this.input.runId,
        tenant: 'A' as const,
        key: 'media-64k',
      }),
    };
  }
  private assertOpen(): void {
    if (this.closed) throw new Error('Fixture disposed');
  }
}
export function createTransportFixture(input: unknown): TransportFixture {
  return new TransportFixture(input);
}

export const test = base.extend({
  page: async ({ page, baseURL }, providePage) => {
    const errors = new ErrorCollector();
    const onConsole = (message: { type(): string }) => {
      errors.recordConsole(message.type());
    };
    const onPageError = () => {
      errors.recordPage();
    };
    page.on('console', onConsole);
    page.on('pageerror', onPageError);
    await page.route('**/*', async (route) => {
      if (new URL(route.request().url()).origin !== baseURL) {
        await route.abort('blockedbyclient');
        return;
      }
      await route.continue();
    });
    try {
      await providePage(page);
    } finally {
      page.off('console', onConsole);
      page.off('pageerror', onPageError);
      errors.assertClean();
    }
  },
});
export { expect };
