import { afterAll, beforeAll, beforeEach } from 'vitest';
import type { TransactionRequest } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CurrentRichContentSource,
  ReadStoryMetadata,
  storyAuthorLock,
  type AvatarReadRequest,
  type RichContentRequest,
  type StoryIngress,
  type StoryIngressRequest,
  type StoryReadAccess,
  type StoryReadRequest,
  type StoryIngressResult,
  type StoryMetadataStore,
} from '../../src/modules/media/application/rich-content.js';
import { ApplyStoryEvent } from '../../src/modules/media/application/story-ingress.js';
import { decodeMaxAvatar } from '../../src/modules/media/infrastructure/max-avatar-decoder.js';
import { CheckAvatarAuthority } from '../../src/modules/media/application/avatar-authority.js';
import type { StoryAccount, StoryEvent } from '../../src/modules/media/domain/rich-content.js';
import { PostgresRichContentAuthority } from '../../src/modules/media/infrastructure/rich-content-adapter.js';
import { PostgresStoryMetadataStore } from '../../src/modules/media/infrastructure/persistence/drizzle-story-metadata.repository.js';
import {
  bindingA,
  bindingB,
  requestA,
  requestB,
  tenantA,
  tenantB,
  openDatabaseFixture,
  type DatabaseFixture,
} from './database.js';

export const start = Date.UTC(2026, 10, 28, 9);
export const hour = 3_600_000;
export const published = {
  action: 'publish',
  privacy: 'plain',
  publishedAt: start,
  providerExpiresAt: start + 48 * hour,
  content: { kind: 'text', text: 'Синтетическая история' },
} as const;
export const revoke = { action: 'revoke' } as const;
export const target = {
  accountId: '00000000-0000-4000-8000-000000000001',
  subjectId: '00000000-0000-4000-8000-000000000002',
  conversationId: '00000000-0000-4000-8000-000000000003',
  proof: Object.freeze({}),
};
export const author = {
  id: '00000000-0000-4000-8000-000000000004',
  displayName: 'Синтетический автор',
};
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

const local = { ...account, tenantId: tenantA };
const other = { ...account, tenantId: tenantB };
const readerProof = Object.freeze({});
const localRead = { ...target, proof: readerProof, operation: 'list' } as const;

function payload(id: string, event: StoryEvent = published, bound = local): StoryIngress {
  return {
    account: bound,
    authorId: author.id,
    externalStoryId: id,
    direction: 'incoming',
    capability: 'supported',
    event,
  };
}

function requestFor(bound: StoryAccount, mode: 'shared' | 'exclusive'): TransactionRequest {
  const { accountId, tenantId } = bound;
  const base = tenantId === tenantA ? requestA : requestB;
  return {
    ...base,
    locks: [
      ...base.locks,
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: accountId,
        mode: 'shared',
      },
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId,
        resourceId: target.subjectId,
        mode: 'shared',
      },
      storyAuthorLock({ tenantId, accountId, authorId: author.id }, mode),
    ],
  };
}

function authorize(bound = local): StoryReadAccess {
  return {
    ...access,
    account: bound,
    actorId: bound.tenantId === tenantA ? bindingA.actorId : bindingB.actorId,
  };
}

class FixtureRichContentSource extends CurrentRichContentSource {
  private readonly events = new WeakMap<object, StoryIngress>();
  current: StoryReadAccess | null = authorize();

  override transaction({
    operation,
    proof,
  }: RichContentRequest): Promise<TransactionRequest | null> {
    if (operation !== 'ingress')
      return Promise.resolve(proof === readerProof ? requestFor(local, 'shared') : null);
    const event = this.event(proof);
    return Promise.resolve(event ? requestFor(event.account, 'exclusive') : null);
  }

  override read(
    _scope: TransactionScope,
    request: StoryReadRequest | AvatarReadRequest,
  ): Promise<StoryReadAccess | null> {
    return Promise.resolve(request.proof === readerProof ? this.current : null);
  }

  override ingress(
    _scope: TransactionScope,
    request: StoryIngressRequest,
  ): Promise<StoryIngress | null> {
    return Promise.resolve(this.event(request.proof));
  }

  issue(event: StoryIngress): object {
    const proof = Object.freeze({});
    this.events.set(proof, event);
    return proof;
  }

  private event(proof: unknown): StoryIngress | null {
    return typeof proof === 'object' && proof !== null ? (this.events.get(proof) ?? null) : null;
  }
}

type Runtime = Readonly<{
  db: DatabaseFixture;
  store: StoryMetadataStore;
  writer: ApplyStoryEvent;
  reader: ReadStoryMetadata;
  avatars: CheckAvatarAuthority;
}>;

function configured(
  db: DatabaseFixture,
  source: FixtureRichContentSource,
  now: () => number,
): Runtime {
  const store = new PostgresStoryMetadataStore(db.database, db.runner);
  const authority = new PostgresRichContentAuthority(db.runner, source);
  return {
    db,
    store,
    writer: new ApplyStoryEvent(authority, store, now),
    reader: new ReadStoryMetadata(authority, store, now),
    avatars: new CheckAvatarAuthority(authority, decodeMaxAvatar),
  };
}

type StoryPostgresFixture = Readonly<{
  local: StoryAccount;
  other: StoryAccount;
  localRead: typeof localRead;
  payload: typeof payload;
  authorize: typeof authorize;
  requestFor: typeof requestFor;
  source: FixtureRichContentSource;
  clock: { now: number };
  runtime: Runtime;
  send: (input: StoryIngress) => Promise<StoryIngressResult>;
}>;

export function storyPostgresFixture(): StoryPostgresFixture {
  const source = new FixtureRichContentSource();
  const clock = { now: start + hour };
  let connected: Runtime | undefined;
  function runtime(): Runtime {
    if (!connected) throw new Error('Story fixture is not connected');
    return connected;
  }

  beforeAll(async () => {
    const db = await openDatabaseFixture('generated');
    connected = configured(db, source, () => clock.now);
  });
  afterAll(async () => {
    await connected?.db.close();
  });
  beforeEach(async () => {
    clock.now = start + hour;
    source.current = authorize();
    await runtime().db.admin.query('TRUNCATE TABLE media.story_metadata');
  });
  return {
    local,
    other,
    localRead,
    payload,
    authorize,
    requestFor,
    source,
    clock,
    get runtime() {
      return runtime();
    },
    send: (input) => runtime().writer.execute(source.issue(input)),
  };
}

type MessagingCounters = Readonly<{
  messages: string;
  conversations: string;
  contacts: string;
  sessions: string;
  inbox: string;
}>;

export async function storyMessagingCounters(
  db: DatabaseFixture,
): Promise<readonly MessagingCounters[]> {
  const { rows } = await db.admin.query<MessagingCounters>(
    'SELECT (SELECT count(*) FROM messaging.messages) AS messages, ' +
      '(SELECT count(*) FROM messaging.conversations) AS conversations, ' +
      '(SELECT count(*) FROM messaging.contacts) AS contacts, ' +
      '(SELECT count(*) FROM messaging.responsibilities) AS sessions, ' +
      '(SELECT count(*) FROM messaging.inbound_inbox) AS inbox',
  );
  return rows;
}
