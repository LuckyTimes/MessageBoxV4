import { describe, expect, it, vi } from 'vitest';
import { storyPostgresFixture } from '../fixtures/rich-content-postgres.js';

describe.runIf(process.env['MB4_STORY_PG'] === 'admitted')('Media avatar authority', () => {
  const f = storyPostgresFixture();
  const { authorize, local, localRead } = f;

  it('authorizes WA/MAX direct avatars and denies group, Telegram and unsupported or unknown facts', async () => {
    const avatar = { ...localRead, operation: 'avatar' } as const;
    for (const provider of ['whatsapp', 'max', 'telegram'] as const) {
      f.source.current = authorize({ ...local, provider });
      const proof = await f.runtime.avatars.prepare(avatar);
      expect(Boolean(proof)).toBe(provider !== 'telegram');
    }
    for (const capability of ['unsupported', 'unknown', 'partial'] as const) {
      f.source.current = { ...authorize(), capability };
      expect(await f.runtime.avatars.prepare(avatar)).toBeNull();
    }
    f.source.current = { ...authorize(), chatKind: 'group' };
    expect(await f.runtime.avatars.prepare(avatar)).toBeNull();
  });

  it('publishes no avatar bytes if PostgreSQL loses the final readback commit acknowledgement', async () => {
    const avatar = { ...localRead, operation: 'avatar' } as const;
    const pass = await f.runtime.avatars.prepare(avatar);
    if (!pass) throw new Error('Expected avatar admission');

    const read = f.source.read.bind(f.source);
    let inject = false;
    let lost = false;
    const readSpy = vi.spyOn(f.source, 'read').mockImplementation(async (scope, request) => {
      const current = await read(scope, request);
      inject = true;
      return current;
    });
    const pool = f.runtime.db.pool;
    const checkout = pool.checkout.bind(pool);
    const checkoutSpy = vi.spyOn(pool, 'checkout').mockImplementation(async (signal) => {
      const connection = await checkout(signal);
      connection.client.query = new Proxy(connection.client.query, {
        apply(target, receiver, args): unknown {
          const result: unknown = Reflect.apply(target, receiver, args);
          if (!inject || args[0] !== 'COMMIT') return result;
          inject = false;
          lost = true;
          if (!(result instanceof Promise)) throw new Error('Expected promise query');
          return result.then(() => {
            throw Object.assign(new Error('Synthetic acknowledgement loss'), {
              code: 'ECONNRESET',
            });
          });
        },
      });
      return connection;
    });
    try {
      const write = vi.fn();
      await expect(f.runtime.avatars.publish(pass, write)).rejects.toThrow(
        /Database is unavailable|Command outcome is unknown/u,
      );
      expect(lost).toBe(true);
      expect(write).not.toHaveBeenCalled();
      expect(await f.runtime.avatars.publish(pass, write)).toBe(false);
    } finally {
      checkoutSpy.mockRestore();
      readSpy.mockRestore();
    }
  });

  it('denies late avatar publication after ACL, account or dialog changes and consumes the exact pass once', async () => {
    const avatar = { ...localRead, operation: 'avatar' } as const;
    const write = vi.fn();
    for (const revised of [
      null,
      { ...authorize(), authorizationRevision: 'revoked' },
      { ...authorize(), dialogGeneration: 56 },
      authorize({ ...local, accountGeneration: 8 }),
    ]) {
      f.source.current = authorize();
      const proof = await f.runtime.avatars.prepare(avatar);
      if (!proof) throw new Error('Expected avatar admission');
      f.source.current = revised;
      expect(await f.runtime.avatars.publish(proof, write)).toBe(false);
    }
    expect(write).not.toHaveBeenCalled();
    f.source.current = authorize();
    const proof = await f.runtime.avatars.prepare(avatar);
    if (!proof) throw new Error('Expected avatar admission');
    expect(await f.runtime.avatars.publish({}, write)).toBe(false);
    expect(await f.runtime.avatars.publish(proof, write)).toBe(true);
    expect(await f.runtime.avatars.publish(proof, write)).toBe(false);
    expect(write).toHaveBeenCalledTimes(1);
  });
});
