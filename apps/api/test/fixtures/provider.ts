export type ProviderOutcome = 'accepted' | 'rejected' | 'unavailable' | 'unknown';
interface Attempt {
  readonly key: string;
  readonly payload: string;
  readonly outcome: ProviderOutcome;
}
interface Event { readonly id: string; readonly kind: string }

export class ProviderFixture {
  private readonly attempts: Attempt[] = [];
  private readonly events: Event[] = [];
  private readonly pending = new Map<
    number,
    { resolve: (event: Event) => void; reject: (error: Error) => void }
  >();
  private nextId = 0;
  private closed = false;

  request(key: string, payload: string, outcome: ProviderOutcome): ProviderOutcome {
    this.assertOpen();
    this.attempts.push(Object.freeze({ key, payload, outcome }));
    return outcome;
  }

  history(): readonly Attempt[] {
    return [...this.attempts];
  }
  delivered(): readonly Event[] {
    return [...this.events];
  }

  hold(): { readonly id: number; readonly response: Promise<Event> } {
    this.assertOpen();
    const id = ++this.nextId;
    const response = new Promise<Event>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
    return { id, response };
  }

  deliver(id: number, event: Event): void {
    this.assertOpen();
    const pending = this.pending.get(id);
    if (!pending) throw new Error('Unknown pending delivery');
    this.events.push(Object.freeze({ ...event }));
    this.pending.delete(id);
    pending.resolve(event);
  }

  reset(): void {
    this.assertOpen();
    if (this.pending.size) throw new Error('Pending deliveries must be settled');
    this.attempts.length = 0;
    this.events.length = 0;
  }

  dispose(): void {
    this.closed = true;
    for (const pending of this.pending.values())
      pending.reject(new Error('Provider fixture disposed'));
    this.pending.clear();
  }

  private assertOpen(): void {
    if (this.closed) throw new Error('Provider fixture disposed');
  }
}

export function createProviderFixture(): ProviderFixture {
  return new ProviderFixture();
}
