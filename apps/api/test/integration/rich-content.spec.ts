import { ApplyStoryEvent } from '../../src/modules/media/application/story-ingress.js';
import { expect, it, vi } from 'vitest';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ReadStoryMetadata,
  type StoryAuthority,
  type StoryIngress,
  type StoryMetadataStore,
  type StoryReadAccess,
} from '../../src/modules/media/application/rich-content.js';
import {
  isStoryActive,
  orderStories,
  sameStoryAudience,
  storyDisposition,
  type StoryAccount,
  type StoryEntry,
  type StoryEvent,
} from '../../src/modules/media/domain/rich-content.js';

const start = Date.UTC(2026, 10, 28, 9);
const hour = 3_600_000;
const published = {
  action: 'publish',
  privacy: 'plain',
  publishedAt: start,
  providerExpiresAt: start + 48 * hour,
  content: { kind: 'text', text: 'Синтетическая история' },
} as const;
const revoke = { action: 'revoke' } as const;
const externalId = '9223372036854775808';
const target = {
  accountId: '00000000-0000-4000-8000-000000000001',
  subjectId: '00000000-0000-4000-8000-000000000002',
  conversationId: '00000000-0000-4000-8000-000000000003',
  proof: Object.freeze({}),
};
const author = { id: '00000000-0000-4000-8000-000000000004', displayName: 'Синтетический автор' };
const account: StoryAccount = {
  tenantId: 'tenant-a',
  accountId: target.accountId,
  provider: 'whatsapp',
  accountGeneration: 7,
  configVersion: 2,
  resourceRevision: 3,
};
const access: StoryReadAccess = {
  account,
  actorId: 'employee',
  authorizationRevision: 'acl-and-scope-1',
  restrictedSubjectId: null,
  subjectId: target.subjectId,
  conversationId: target.conversationId,
  dialogGeneration: 9,
  chatKind: 'direct',
  author,
  direction: 'incoming',
  capability: 'supported',
};

function fixture(binding = account, entries = new Map<string, StoryEntry>()) {
  const { tenantId, accountId } = binding;
  const scope: TransactionScope = { tenantId, operationId: 'synthetic', locks: [] };
  const state: { access: StoryReadAccess | null; now: number; scopeClosesAt?: number } = {
    access: { ...access, account: binding },
    now: start + hour,
  };
  const issued = new Map<unknown, StoryIngress>();
  const authority: StoryAuthority = {
    withScope: async (_request, work) => {
      const result = await work(scope);
      state.now = state.scopeClosesAt ?? state.now;
      return result;
    },
    read: (_scope, request) =>
      Promise.resolve(request.proof === target.proof ? state.access : null),
    ingress: (_scope, request) => Promise.resolve(issued.get(request.proof) ?? null),
  };
  const store: StoryMetadataStore = {
    selectActive: (_scope, { audience, storyId, at, limit }) =>
      Promise.resolve(
        [...entries.values()]
          .flatMap((entry) => (entry.state === 'published' ? [entry.story] : []))
          .filter((story) => sameStoryAudience(audience, story.audience))
          .filter((story) => storyId === null || storyId === story.id)
          .filter((story) => isStoryActive(story, at))
          .sort(orderStories)
          .slice(0, limit),
      ),
    apply: (_scope, { tenantId, accountId, authorId, externalStoryId }, decide) => {
      const identity = JSON.stringify([tenantId, accountId, authorId, externalStoryId]);
      const current = entries.get(identity) ?? null;
      const result = decide(current);
      if (result.replacement) entries.set(identity, result.replacement);
      return Promise.resolve(storyDisposition(result, current));
    },
    findForReadback: (_scope, { tenantId, accountId, authorId, externalStoryId }) =>
      Promise.resolve(
        entries.get(JSON.stringify([tenantId, accountId, authorId, externalStoryId])) ?? null,
      ),
  };
  const clock = () => state.now;
  const ingest = new ApplyStoryEvent(authority, store, clock);
  const reader = new ReadStoryMetadata(authority, store, clock);
  const list = { ...target, accountId, operation: 'list' } as const;

  function send(event: StoryEvent = published, changes: Partial<StoryIngress> = {}) {
    const proof = {};
    issued.set(proof, {
      account: binding,
      authorId: author.id,
      externalStoryId: externalId,
      direction: 'incoming',
      capability: 'supported',
      event,
      ...changes,
    });
    return ingest.execute(proof);
  }

  return {
    state,
    store,
    entries,
    ingest,
    send,
    list: (participantId?: string) => reader.execute({ ...list, participantId }),
    open: (storyId: string) => reader.execute({ ...list, operation: 'open', storyId }),
  };
}

async function stories(f: ReturnType<typeof fixture>) {
  const result = await f.list();
  if (result.status !== 'complete') throw new Error('Missing fixture list');
  return result.stories;
}

async function first(f: ReturnType<typeof fixture>) {
  const [story] = await stories(f);
  if (!story) throw new Error('Missing fixture story');
  return story;
}

it('lists and opens the original text without writing on read', async () => {
  const f = fixture();
  const apply = vi.spyOn(f.store, 'apply');
  expect((await f.send()).status).toBe('created');
  const story = await first(f);

  expect(story).toMatchObject({ kind: 'text', text: published.content.text });
  expect(story.expires_at).toBe(new Date(start + 24 * hour).toISOString());
  const opened = await f.open(story.id);
  expect(opened).toMatchObject({ status: 'available', story });
  expect(apply).toHaveBeenCalledTimes(1);
});

it.each(['image', 'video'] as const)('projects only safe %s metadata', async (kind) => {
  const f = fixture();
  const providerUrl = 'https://private.invalid/';
  const content = { kind, caption: null, providerUrl, token: 'fixture-token' };
  await f.send({ ...published, content });
  f.state.access = { ...access, author: { ...author, displayName: providerUrl } };

  const story = await first(f);
  expect(story).toMatchObject({ kind, caption: null, media_status: 'metadata_only' });
  expect(await f.open(story.id)).toMatchObject({ author: { display_name: null } });
  expect(JSON.stringify([...f.entries.values()])).not.toMatch(/fixture-token|private\.invalid/u);
});

it.each([
  ['WA unsupported', 'whatsapp', ['incoming', 'unsupported'], 'unsupported'],
  ['WA partial', 'whatsapp', ['incoming', 'partial'], 'partial'],
  ['WA unknown', 'whatsapp', ['incoming', 'unknown'], 'unknown'],
  ['WA outgoing', 'whatsapp', ['outgoing', 'supported'], 'unsupported'],
  ['Telegram', 'telegram', ['incoming', 'supported'], 'unsupported'],
  ['MAX', 'max', ['incoming', 'supported'], 'unknown'],
] as const)(
  'applies provider truth for %s',
  async (_, provider, [direction, capability], status) => {
    const binding = { ...account, provider };
    const f = fixture(binding);
    f.state.access = { ...access, account: binding, capability, direction };
    const lookup = vi.spyOn(f.store, 'selectActive');

    expect(await f.list()).toEqual({ status });
    expect(await f.send(published, { capability, direction })).toEqual({ status });
    expect(lookup).not.toHaveBeenCalled();
    expect(f.entries.size).toBe(0);
  },
);

it('scopes personal and group selections to confirmed authors', async () => {
  const f = fixture();
  expect((await f.list(target.subjectId)).status).toBe('denied');
  f.state.access = { ...access, restrictedSubjectId: target.conversationId };
  expect((await f.list()).status).toBe('denied');
  f.state.access = { ...access, author: null };
  expect((await f.list()).status).toBe('denied');
  expect((await f.send(published, { authorId: null })).status).toBe('denied');

  f.state.access = { ...access, chatKind: 'group', author: null };
  expect(await f.list()).toEqual({ status: 'complete', author: null, stories: [] });
  expect((await f.list(author.id)).status).toBe('unsupported');
});

it('isolates the same external identifier across two tenants', async () => {
  const a = fixture();
  const b = fixture({ ...account, tenantId: 'tenant-b' }, a.entries);
  const other = fixture({ ...account, accountId: target.subjectId }, a.entries);
  await Promise.all([a.send(), b.send(), other.send()]);
  const story = await first(a);

  expect((await first(b)).id).not.toBe(story.id);
  expect((await first(other)).id).not.toBe(story.id);
  expect((await b.open(story.id)).status).toBe('denied');
  expect((await other.open(story.id)).status).toBe('denied');
  a.state.access = { ...access, author: { ...author, id: target.subjectId } };
  expect((await a.open(story.id)).status).toBe('denied');
});

it('selects at most 100 active stories in stable order', async () => {
  const f = fixture();
  const batch = Array.from({ length: 102 }, (_, i) =>
    f.send(published, { externalStoryId: String(i) }),
  );
  await Promise.all(batch);
  await f.send({ ...published, publishedAt: start + 1 }, { externalStoryId: 'newer' });
  await f.send({ ...published, publishedAt: start + 2 * hour }, { externalStoryId: 'future' });
  const result = await stories(f);

  expect(result).toHaveLength(100);
  expect(result[0]?.published_at).toBe(new Date(start + 1).toISOString());
  const ties = result.slice(1).map((story) => story.id);
  expect(ties).toEqual([...ties].sort().reverse());
});

it('keeps one publication under concurrent and conflicting replay', async () => {
  const f = fixture();
  const initial = await Promise.all([f.send(), f.send()]);
  expect(initial.map((outcome) => outcome.status)).toEqual(['created', 'replayed']);
  const original = await first(f);

  const replay = await f.send({ ...published, providerExpiresAt: start + 72 * hour });
  expect(replay.status).toBe('conflict');
  expect(await first(f)).toEqual(original);
  expect(f.entries.size).toBe(1);
});

it.each([2, 24])(
  'drops metadata when the read scope closes at the %s-hour expiry',
  async (hours) => {
    const f = fixture();
    const expiry = start + hours * hour;
    await f.send({ ...published, providerExpiresAt: hours === 24 ? start + 48 * hour : expiry });
    const story = await first(f);

    await f.send({ ...published, publishedAt: start + 1 }, { externalStoryId: 'sibling' });
    f.state.now = expiry - 1;
    expect((await f.open(story.id)).status).toBe('available');
    f.state.scopeClosesAt = expiry;
    const opened = await f.open(story.id);
    f.state.now = expiry - 1;
    expect({ opened, listed: await stories(f) }).toMatchObject({
      opened: { status: 'denied' },
      listed: [{ published_at: new Date(start + 1).toISOString() }],
    });
    expect((await f.send({ ...published, publishedAt: f.state.now })).status).toBe('expired');
  },
);

it('keeps a tombstone for first-seen expired data', async () => {
  const f = fixture();
  expect((await f.send({ ...published, providerExpiresAt: f.state.now })).status).toBe('expired');
  expect((await f.send()).status).toBe('expired');
  expect(JSON.stringify([...f.entries.values()])).not.toContain(published.content.text);
});

it('closes a story on revoke and suppresses delayed create', async () => {
  const f = fixture();
  await f.send();
  const story = await first(f);

  expect((await f.send(revoke, { capability: 'unknown' })).status).toBe('revoked');
  expect((await f.send()).status).toBe('revoked');
  expect((await f.open(story.id)).status).toBe('denied');
  const otherId = { externalStoryId: '9223372036854775809' };
  expect((await f.send(revoke, otherId)).status).toBe('revoked');
  expect((await f.send(published, otherId)).status).toBe('revoked');
  expect(f.entries.size).toBe(2);
});

const rebound = { ...account, accountGeneration: 8 };
it.each([
  ['revoke', null, start + hour],
  ['account rebind', { ...access, account: rebound }, start + hour],
  ['scope revision', { ...access, authorizationRevision: 'acl-and-scope-2' }, start + hour],
  ['expiry', access, start + 24 * hour],
] as const)('drops in-flight metadata after %s', async (_, current, now) => {
  const f = fixture();
  await f.send();
  const story = await first(f);
  const select = f.store.selectActive;
  vi.spyOn(f.store, 'selectActive').mockImplementationOnce(async (scope, query) => {
    const rows = await select(scope, query);
    f.state.access = current;
    f.state.now = now;
    return rows;
  });

  expect(await f.open(story.id)).toEqual({ status: 'denied' });
});

const unsafeText = ['<svg onload="demo()">', 'https://private.invalid/', 'a'.repeat(4097)];
it.each(unsafeText)('rejects unsafe text at index %#', async (text) => {
  const f = fixture();
  const event = { ...published, content: { kind: 'text', text } } as const;
  expect((await f.send(event)).status).toBe('unsupported');
});

it('suppresses protected data and denies an unproven legacy issuer', async () => {
  const f = fixture();
  const forged = { issuer: 'legacy', account, author, event: published };
  expect((await f.ingest.execute(forged)).status).toBe('denied');
  expect((await f.send({ ...published, privacy: 'unknown' })).status).toBe('unknown');
  expect((await f.send({ ...published, privacy: 'protected' })).status).toBe('protected');
  expect((await f.send()).status).toBe('protected');
  expect(await stories(f)).toEqual([]);
  expect([...f.entries.values()]).toEqual([{ state: 'protected' }]);
});
