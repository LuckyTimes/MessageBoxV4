import { describe, expect, it } from 'vitest';
import { createProviderFixture } from './provider.js';

describe('provider fault fixture', () => {
  it('retains duplicate attempts and unknown response loss outcomes', () => {
    const provider = createProviderFixture();
    provider.request('same', 'first', 'unknown');
    provider.request('same', 'changed', 'accepted');
    expect(provider.history()).toEqual([
      { key: 'same', payload: 'first', outcome: 'unknown' },
      { key: 'same', payload: 'changed', outcome: 'accepted' },
    ]);
    provider.dispose();
  });
  it('allows explicit reordered duplicate delivery without deduplication', async () => {
    const provider = createProviderFixture();
    const first = provider.hold();
    const second = provider.hold();
    provider.deliver(second.id, { id: 'event', kind: 'ack' });
    provider.deliver(first.id, { id: 'event', kind: 'ack' });
    await expect(second.response).resolves.toEqual({ id: 'event', kind: 'ack' });
    await expect(first.response).resolves.toEqual({ id: 'event', kind: 'ack' });
    expect(provider.delivered()).toHaveLength(2);
    provider.dispose();
  });
  it('refuses to hide pending work and rejects it on teardown', async () => {
    const provider = createProviderFixture();
    const pending = provider.hold();
    expect(() => { provider.reset(); }).toThrow('Pending deliveries must be settled');
    const assertion = expect(pending.response).rejects.toThrow('Provider fixture disposed');
    provider.dispose();
    await assertion;
    expect(() => { provider.deliver(pending.id, { id: 'late', kind: 'ack' }); }).toThrow(
      'Provider fixture disposed',
    );
  });
});
