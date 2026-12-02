export class SessionFixture {
  private epoch = 0;
  private active = true;
  private readonly controllers = new Set<AbortController>();

  readonly runId: string;
  readonly seed: string;

  constructor(runId: string, seed: string) {
    this.runId = runId;
    this.seed = seed;
    if (!runId || !seed) throw new Error('Missing session fixture identity');
  }

  replace(): void {
    this.invalidate();
    this.active = true;
  }

  revoke(): void {
    this.invalidate();
    this.active = false;
  }

  async response<T>(transport: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (!this.active) throw new Error('Session unavailable');
    const epoch = this.epoch;
    const controller = new AbortController();
    this.controllers.add(controller);
    try {
      const value = await transport(controller.signal);
      if (!this.isCurrent(epoch)) throw new Error('Stale session response');
      return value;
    } finally {
      this.controllers.delete(controller);
    }
  }

  dispose(): void {
    this.revoke();
  }

  private isCurrent(epoch: number): boolean {
    return this.active && epoch === this.epoch;
  }

  private invalidate(): void {
    this.epoch += 1;
    for (const controller of this.controllers) controller.abort();
    this.controllers.clear();
  }
}

export function createSessionFixture(input: {
  readonly runId: string;
  readonly seed: string;
}): SessionFixture {
  return new SessionFixture(input.runId, input.seed);
}
