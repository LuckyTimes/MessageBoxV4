import { describe, expect, it } from 'vitest';
import { createSessionFixture } from './session';

describe('session fixture isolation', () => {
  it('rejects an old response even when transport ignores abort', async () => {
    const fixture = createSessionFixture({ runId: 'A', seed: 'seed' });
    const deferred = Promise.withResolvers<string>();
    const response = fixture.response(() => deferred.promise);
    fixture.replace();
    deferred.resolve('old protected content');
    await expect(response).rejects.toThrow('Stale session response');
    fixture.dispose();
  });
  it('revokes only its own context and aborts outstanding work', async () => {
    const a = createSessionFixture({ runId: 'A', seed: 'seed' });
    const b = createSessionFixture({ runId: 'B', seed: 'seed' });
    const deferred = Promise.withResolvers<string>();
    let observed: AbortSignal | undefined;
    const response = a.response((signal) => {
      observed = signal;
      return deferred.promise;
    });
    a.dispose();
    expect(observed?.aborted).toBe(true);
    deferred.resolve('late');
    await expect(response).rejects.toThrow('Stale session response');
    await expect(a.response(() => Promise.resolve('denied'))).rejects.toThrow(
      'Session unavailable',
    );
    await expect(b.response(() => Promise.resolve('B'))).resolves.toBe('B');
    b.dispose();
  });
});
