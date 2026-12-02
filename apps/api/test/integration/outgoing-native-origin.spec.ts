import { it } from 'vitest';
import { outgoingSuite } from '../fixtures/outgoing-native-case.js';

const current = outgoingSuite();
it.each(['missing', 'null', 'https://foreign.example.invalid'])(
  'ORIGIN-001 native request origin %s rejects403 with no ledger mutation',
  async (origin) => {
    const c = current();
    const headers = c.f.client.headers(c.actor);
    if (origin === 'missing') delete headers['origin'];
    else headers['origin'] = origin;
    await c.denied(
      await c.track(c.f.client.raw('messages', JSON.stringify(c.request), headers)),
      403,
    );
    await c.unchanged();
  },
);
