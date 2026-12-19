import {
  MessageBoxCommunityMetadataRequest,
  MessageBoxCommunityMetadataResponse,
  MessageBoxDialogListQuery,
  MessageBoxDialogListResponse,
  MessageBoxPrivateRichContentQuery,
  MessageBoxStoryCursor,
  messageBoxAvatarMaxBytes,
  MessageBoxProviderCapabilitiesResponse,
  MessageBoxSessionStateResponse,
  MessageBoxUuid,
  type MessageBoxDialogResponse,
} from '@app/contracts';
import type { CommunityBranch, CommunityTransition } from '../index';
import {
  HttpFailure,
  requestJson,
  requestPrivateBlob,
  type AccessScope,
  type Credentials,
} from '#shared/api';

type Conversation = MessageBoxDialogResponse['conversations'][number];

type Branch = Extract<MessageBoxCommunityMetadataResponse, { status: 'complete' }>;

type Filters = Readonly<{
  mode: MessageBoxDialogListQuery['mode'];
  accountId: string;
  groupIds: readonly string[];
  searchMode: 'local' | 'server';
  search: string;
}>;

export type CabinetCommunityContext = Readonly<{
  scope: AccessScope;
  subjectId: string;
  generation: number;
  channel: Conversation;
}>;

function credentials(scope: AccessScope, csrf?: string): Credentials {
  return scope.cabinet?.credentials() ?? { mode: 'local', csrf };
}

const avatarMaxBytes = messageBoxAvatarMaxBytes;
const avatarTypes = ['image/jpeg', 'image/png'];
export function isAvatar(blob: Blob): boolean {
  return avatarTypes.includes(blob.type) && blob.size > 0 && blob.size <= avatarMaxBytes;
}
export const storyContentTypes = {
  image: [...avatarTypes, 'image/webp'],
  video: ['video/mp4'],
};
export const storyMaxBytes = 50 * 1024 * 1024;
export type StoryMediaKind = keyof typeof storyContentTypes;

export async function readCabinetChannel(
  scope: AccessScope,
  subjectId: string,
  filters: Filters,
  signal: AbortSignal,
): Promise<Conversation | null> {
  const row = await findCabinetDialog(scope, filters, ({ id }) => id === subjectId, signal);
  const account = filters.accountId.toLowerCase();
  const channels = row?.conversations.filter(({ account_id: id }) => !account || id === account);
  return channels?.length === 1 ? (channels[0] ?? null) : null;
}

async function findCabinetDialog(
  scope: AccessScope,
  filters: Filters,
  matches: (dialog: MessageBoxDialogResponse) => boolean,
  signal: AbortSignal,
): Promise<MessageBoxDialogResponse | null> {
  const input = MessageBoxDialogListQuery.parse({
    mode: filters.mode,
    account_id: filters.accountId || undefined,
    group_ids: filters.groupIds.join(','),
    q: filters.searchMode === 'server' ? filters.search : '',
  });
  const params = new URLSearchParams({ mode: input.mode, q: input.q });
  if (input.account_id) params.set('account_id', input.account_id);
  if (input.group_ids.length) params.set('group_ids', input.group_ids.join(','));

  const cursors = new Set<string>();
  for (;;) {
    const { items, next_cursor: next } = await requestJson({
      endpoint: '/v1/subjects?' + params.toString(),
      schema: MessageBoxDialogListResponse,
      credentials: credentials(scope),
      scope,
      signal,
    });
    const row = items.find(matches);
    if (row) return row;
    if (!next) return null;
    if (cursors.has(next)) throw new HttpFailure('protocol');
    cursors.add(next);
    params.set('cursor', next);
  }
}

async function readCabinetChild(
  { context, csrf, filters }: CabinetBranchInput,
  childId: string,
  signal: AbortSignal,
): Promise<string | null> {
  const { scope, channel, subjectId } = context;
  const row = await findCabinetDialog(
    scope,
    filters,
    (candidate) =>
      candidate.kind === 'conversation' &&
      candidate.id !== subjectId &&
      candidate.conversations.some(
        ({ account_id: accountId, external_conversation_id: externalId, kind }) =>
          accountId === channel.account_id &&
          externalId === childId &&
          (kind === 'group' || kind === 'channel'),
      ),
    signal,
  );
  if (!row) return null;

  const current = await requestJson({
    endpoint: '/v1/subjects/' + row.id + '/session',
    schema: MessageBoxSessionStateResponse,
    credentials: credentials(scope),
    scope,
    signal,
  });
  if (current.subject_id !== row.id) throw new HttpFailure('protocol');

  const projection = await readCabinetCommunity(context, csrf, 'refresh', signal);
  if (projection.status === 'denied') return null;
  if (projection.status !== 'complete') throw new HttpFailure('protocol');
  return projection.account_id === channel.account_id &&
    projection.root.id === channel.external_conversation_id &&
    projection.children.filter(({ id }) => id === childId).length === 1 &&
    projection.children.some(({ id, can_open: canOpen }) => id === childId && canOpen)
    ? current.subject_id
    : null;
}

function readCabinetCommunity(
  { scope, channel }: CabinetCommunityContext,
  csrf: string | undefined,
  action: 'discover' | 'refresh',
  signal: AbortSignal,
): Promise<MessageBoxCommunityMetadataResponse> {
  return requestJson({
    endpoint: '/v1/communities/' + action,
    method: 'POST',
    body: MessageBoxCommunityMetadataRequest.parse({
      account_id: channel.account_id,
      root_id: channel.external_conversation_id,
    }),
    schema: MessageBoxCommunityMetadataResponse,
    credentials: credentials(scope, csrf),
    scope,
    signal,
  });
}

export function richRequest(
  { scope, subjectId, generation, channel }: CabinetCommunityContext,
  resource: { suffix: string; cursor?: string | null },
  signal: AbortSignal,
): Pick<Parameters<typeof requestJson>[0], 'endpoint' | 'credentials' | 'scope' | 'signal'> {
  const selectors = MessageBoxPrivateRichContentQuery.parse({
    account_id: channel.account_id,
    conversation_id: channel.id,
    dialog_generation: String(generation),
  });
  const params = new URLSearchParams({
    ...selectors,
    dialog_generation: String(selectors.dialog_generation),
  });
  if (resource.cursor) params.set('cursor', MessageBoxStoryCursor.parse(resource.cursor));
  return {
    endpoint:
      '/v1/subjects/' + MessageBoxUuid.parse(subjectId) + resource.suffix + '?' + params.toString(),
    credentials: credentials(scope),
    scope,
    signal,
  };
}

export async function readCabinetAvatar(
  context: CabinetCommunityContext,
  signal: AbortSignal,
): Promise<Blob | null> {
  try {
    const { blob } = await requestPrivateBlob({
      ...richRequest(context, { suffix: '/avatar' }, signal),
      contentTypes: avatarTypes,
      maxBytes: avatarMaxBytes,
    });
    return blob;
  } catch (error) {
    if (error instanceof HttpFailure && [403, 404].includes(error.status ?? 0)) return null;
    throw error;
  }
}

export async function readHierarchySupport(
  context: CabinetCommunityContext,
  signal: AbortSignal,
): Promise<boolean | null> {
  const { scope, channel } = context;
  const caps = await requestJson({
    endpoint: '/v1/provider-accounts/' + channel.account_id + '/capabilities',
    schema: MessageBoxProviderCapabilitiesResponse,
    credentials: credentials(scope),
    scope,
    signal,
  });
  if (caps.accountId !== channel.account_id || caps.provider !== channel.identity.messenger)
    throw new HttpFailure('protocol');
  if (caps.availability !== 'observed') return null;
  const facts = caps.facts.filter(
    (fact) =>
      fact.operation === 'community.hierarchy' &&
      fact.chatKind === 'group' &&
      fact.direction === 'not_applicable' &&
      fact.presence === 'explicit',
  );
  const [fact] = facts;
  if (facts.length !== 1 || !fact) return null;
  return fact.support;
}

type CabinetBranchInput = Readonly<{
  context: CabinetCommunityContext;
  csrf?: string;
  filters: Filters;
}>;

export function cabinetBranch(
  input: CabinetBranchInput,
  onOpenChild: (id: string) => void,
): CommunityBranch {
  const { context, csrf } = input;
  const transition: CommunityTransition = {
    async open(childId, signal) {
      const child = await readCabinetChild(input, childId, signal);
      if (!child) return { kind: 'denied' };
      return {
        kind: 'committed',
        apply: () => {
          onOpenChild(child);
        },
      };
    },
    // The URL changes only after confirmation, so there is no server mutation to replay.
    readback: () => Promise.resolve({ kind: 'unchanged' }),
  };
  return {
    rootId: context.channel.external_conversation_id,
    read: (signal) => readCabinetCommunity(context, csrf, 'discover', signal),
    refresh: (signal) => readCabinetCommunity(context, csrf, 'refresh', signal),
    transition,
  };
}

export function isDenied(error: unknown): boolean {
  return error instanceof HttpFailure && [401, 403, 404].includes(error.status ?? 0);
}

export function verifiedBranch(
  data: MessageBoxCommunityMetadataResponse,
  accountId: string,
  rootId?: string,
): MessageBoxCommunityMetadataResponse | 'failed' {
  const parsed = MessageBoxCommunityMetadataResponse.safeParse(data);
  if (!parsed.success) return 'failed';
  const result = parsed.data;
  if (result.status !== 'complete') return result;
  if (result.account_id !== accountId || (rootId !== undefined && result.root.id !== rootId))
    return 'failed';

  const unique = new Map<string, Branch['children'][number]>();
  for (const child of result.children) {
    if (child.id === result.root.id) return 'failed';
    const previous = unique.get(child.id);
    if (previous && JSON.stringify(previous) !== JSON.stringify(child)) return 'failed';
    unique.set(child.id, child);
  }
  return { ...result, children: [...unique.values()] };
}
