import { expect, it, vi } from 'vitest';
import { scopedCommunityBranch, type ScopedCommunitySource } from '../index';

const rootId = 'ct1.' + 'a'.repeat(43);
const childId = 'ct1.' + 'b'.repeat(43);
const accountId = '10000000-0000-4000-8000-000000000001';
const subjectId = '10000000-0000-4000-8000-000000000002';

function fixture(overrides?: Partial<ScopedCommunitySource>) {
  const open = vi.fn<ScopedCommunitySource['open']>().mockResolvedValue({ kind: 'unconfirmed' });
  const readback = vi
    .fn<ScopedCommunitySource['readback']>()
    .mockResolvedValue({ kind: 'unchanged' });
  return scopedCommunityBranch({
    accountId,
    subjectId,
    scopeRevision: 7,
    open,
    readback,
    read: () =>
      Promise.resolve({
        status: 'complete',
        accountId,
        subjectId,
        scopeRevision: 7,
        rootId,
        rootRevision: 3,
        treeGeneration: 4,
        rootTitle: null,
        currentChildId: childId,
        children: [],
        returnToRoot: true,
      }),
    ...overrides,
  });
}

it('uses the confirmed reverse selector from the active scoped branch', async () => {
  const signal = new AbortController().signal;
  const open = vi.fn<ScopedCommunitySource['open']>().mockResolvedValue({ kind: 'unconfirmed' });
  const branch = fixture({ open });
  await expect(branch.transition?.open(childId, signal)).resolves.toEqual({ kind: 'denied' });
  const projection = await branch.read(signal);
  expect(projection).toMatchObject({
    status: 'complete',
    children: [{ id: childId, title: 'Вернуться в сообщество', can_open: true }],
  });
  await expect(branch.transition?.open(childId, signal)).resolves.toEqual({ kind: 'unconfirmed' });
  expect(open).toHaveBeenCalledExactlyOnceWith(
    { accountId, rootId, rootRevision: 3, childId },
    signal,
  );
});

it('rejects tree data from an earlier scope revision before any open', async () => {
  const signal = new AbortController().signal;
  const branch = fixture({ scopeRevision: 8 });
  await expect(branch.read(signal)).rejects.toMatchObject({ kind: 'protocol' });
  await expect(branch.transition?.open(childId, signal)).resolves.toEqual({ kind: 'denied' });
});
