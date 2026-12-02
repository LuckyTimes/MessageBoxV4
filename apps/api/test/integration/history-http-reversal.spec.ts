import { beforeAll, afterAll, expect, it } from 'vitest';
import { MessageBoxHistoryResponse } from '@app/contracts';
import { openHistoryHttpFixture, type HistoryHttpFixture } from '../fixtures/history-http.js';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';
import type { HistoryDataset } from '../fixtures/history-datasets.js';
let f: HistoryHttpFixture;
let s: PolicyScenario;
let dataset: HistoryDataset;
let bottom: MessageBoxHistoryResponse;
beforeAll(async () => {
  f = await openHistoryHttpFixture();
  s = await f.seed();
  dataset = await f.datasets.mixed(s);
  const older = await f.walk(s, await f.page(await f.get(s, dataset.subject.id)), 'older');
  bottom = MessageBoxHistoryResponse.parse(older.at(-1));
});
afterAll(async () => {
  await f.close();
});
it('reverses mixed history from only the bottom event-only page without losing a message boundary', async () => {
  expect(bottom.items.every((item) => item.kind !== 'message')).toBe(true);
  const firstNewer = await f.page(
    await f.get(s, dataset.subject.id, f.continuation(bottom, 'newer')),
  );
  await f.complete([bottom, ...(await f.walk(s, firstNewer, 'newer'))], dataset);
});
