import { projectStory, type AuthorMetadata, type StoryMetadata } from './story-read-projection.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  eligibleRichContentAuthor,
  matchesRichContentRequest,
  matchesSelection,
  sameRichContentContext,
  type StoryAuthority,
  type StoryPosition,
  type StoryReadAccess,
  type StoryReadRequest,
  type StorySelection,
  type StorySelectionRecord,
} from './rich-content.js';
import { storyAudience, storyAuthorName, storySupport } from '../domain/rich-content.js';

export interface StoryPageCursor {
  read(access: StoryReadAccess): StoryPosition | undefined;
  write(access: StoryReadAccess, position: StoryPosition): string;
}
export type StoryPageResult =
  | { status: 'denied' | 'unknown' | 'unsupported' }
  | {
      status: 'complete' | 'partial';
      author: AuthorMetadata;
      stories: readonly StoryMetadata[];
      next_cursor: string | null;
    };
const storyPageSize = 20;

export abstract class StoryPageMetadataStore {
  abstract selectPage(
    scope: TransactionScope,
    selection: StorySelection,
  ): Promise<readonly StorySelectionRecord[]>;
}

const denied = { status: 'denied' } as const;
const unknown = { status: 'unknown' } as const;

export class ReadStoryPage {
  constructor(
    private readonly authority: StoryAuthority,
    private readonly store: StoryPageMetadataStore,
    private readonly now: () => number,
  ) {}

  async publish(
    target: Extract<StoryReadRequest, { operation: 'list' }>,
    cursor: StoryPageCursor,
    write: (result: StoryPageResult) => void,
  ): Promise<boolean> {
    if (!this.authority.publish) return false;
    const request = Object.freeze({ ...target });
    let result: StoryPageResult = denied;
    return this.authority.publish(
      request,
      async (scope) => {
        result = await this.readPage(scope, request, cursor);
        return true;
      },
      () => {
        if ('stories' in result) {
          const at = this.now();
          result = {
            ...result,
            stories: result.stories.filter((story) => at < Date.parse(story.expires_at)),
          };
        }
        write(result);
      },
    );
  }

  private async readPage(
    scope: TransactionScope,
    request: Extract<StoryReadRequest, { operation: 'list' }>,
    cursor: StoryPageCursor,
  ): Promise<StoryPageResult> {
    const access = await this.authority.read(scope, request);
    if (!access || !matchesRichContentRequest(scope, request, access)) return denied;
    const capability = storySupport(access.account.provider, access.direction, access.capability);
    if (capability !== 'supported')
      return capability === 'partial' ? unknown : { status: capability };
    const author = eligibleRichContentAuthor(access, request);
    if (!author || access.chatKind !== 'direct') return denied;
    const before = cursor.read(access);
    const selection = {
      audience: storyAudience(access.account, author.id),
      storyId: null,
      limit: storyPageSize + 1,
      at: this.now(),
      ...(before ? { before } : {}),
    };
    const records = await this.store.selectPage(scope, selection);
    const current = await this.authority.read(scope, request);
    if (!sameRead(scope, request, access, current)) return denied;
    return this.projectPage({ access: current, selection, cursor, records });
  }

  private projectPage({
    access,
    selection,
    cursor,
    records,
  }: {
    access: StoryReadAccess;
    selection: StorySelection;
    cursor: StoryPageCursor;
    records: readonly StorySelectionRecord[];
  }): StoryPageResult {
    const support = storySupport(access.account.provider, access.direction, access.capability);
    if (support !== 'supported' && support !== 'partial') return { status: support };
    if (records.length > selection.limit) return unknown;
    const at = this.now();
    const page = records.slice(0, storyPageSize);
    const boundary = page.at(-1);
    const next =
      support === 'supported' && records.length > storyPageSize && boundary
        ? cursor.write(access, { publishedAt: boundary.publishedKey, id: boundary.id })
        : null;
    return {
      status: support === 'partial' ? 'partial' : 'complete',
      author: {
        id: selection.audience.authorId,
        display_name: storyAuthorName(access.author?.displayName ?? null),
      },
      stories: page.filter((row) => matchesSelection(row, selection, at)).map(projectStory),
      next_cursor: next,
    };
  }
}

function sameRead(
  scope: TransactionScope,
  request: StoryReadRequest,
  access: StoryReadAccess,
  current: StoryReadAccess | null,
): current is StoryReadAccess {
  return (
    current !== null &&
    matchesRichContentRequest(scope, request, current) &&
    sameRichContentContext(access, current) &&
    eligibleRichContentAuthor(current, request)?.id === access.author?.id
  );
}
