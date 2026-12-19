import {
  MessageBoxDialogExchangeRequest,
  MessageBoxDialogSdkFrameMetadataV1,
  MessageBoxStoryMetadataResponse,
  MessageBoxStoryPageResponse,
  MessageBoxUuid,
  messageBoxAvatarMaxBytes,
} from '@app/contracts';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type ComponentProps } from 'react';
import {
  scopedCommunityBranch,
  type CommunityBranch,
  type StoriesInput,
} from '#features/community-ui';
import {
  bindDialog,
  changeDialogScope,
  communityRequest,
  createDialogIframeSession,
  openDialogCommunity,
  readDialogBindTargets,
  readDialogCommunity,
  recheckScope,
  resourceRequest,
  retryBusyRead,
  type DialogChannel,
  type DialogIframeSession,
  type ScopedBind,
  type DialogScope,
} from '#features/dialog-iframe-ui';
import { HttpFailure, requestJson, requestPrivateBlob } from '#shared/api';
import type { MessageBoxDialogBindTargetsResponse } from '@app/contracts';
import type { DialogActionsProps } from './Page';
export { Page } from './Page';

const SdkFrame = MessageBoxDialogSdkFrameMetadataV1.omit({ reference: true });
type SdkFrame = Omit<MessageBoxDialogSdkFrameMetadataV1, 'reference'>;

export type DialogEntryState = Readonly<{ session: DialogIframeSession; frame: SdkFrame | null }>;

export function readLaunch(): DialogEntryState {
  const sdkLaunch: { frame?: unknown; pair?: unknown } = {};
  document.dispatchEvent(new CustomEvent('messagebox:dialog-sdk-frame', { detail: sdkLaunch }));
  if ('frame' in sdkLaunch || 'pair' in sdkLaunch) {
    const parsed = SdkFrame.safeParse(sdkLaunch.frame);
    const frame =
      parsed.success &&
      window.parent !== window &&
      new URL(parsed.data.parentOrigin).origin === parsed.data.parentOrigin
        ? parsed.data
        : null;
    const pair = MessageBoxDialogExchangeRequest.safeParse(sdkLaunch.pair);
    return {
      frame,
      session: createDialogIframeSession(frame && pair.success ? pair.data : null, 'scrubbed'),
    };
  }

  const launch: { pair?: unknown } = {};
  document.dispatchEvent(new CustomEvent('messagebox:dialog-launch', { detail: launch }));
  const parsed = MessageBoxDialogExchangeRequest.safeParse(launch.pair);
  return {
    frame: null,
    session: createDialogIframeSession(
      parsed.success ? parsed.data : null,
      parsed.success ? 'scrubbed' : 'url',
    ),
  };
}

const scopedQueries = { gcTime: 0, staleTime: Infinity, retry: false } as const;

async function scopedRead<T>(
  session: DialogIframeSession,
  scope: DialogScope,
  signal: AbortSignal,
  load: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const active = AbortSignal.any([scope.accessScope.signal, signal]);
  try {
    return await retryBusyRead(() => load(active), active);
  } catch (error) {
    if (!active.aborted && error instanceof HttpFailure) {
      if (error.status === 401 || error.status === 403) session.rejectRead('denied');
      if (error.status === 410) session.rejectRead('expired');
      if (error.status === 409 && error.code === 'VERSION_CONFLICT') {
        session.rejectRead('conflict');
        session.refresh();
      }
    }
    throw error;
  }
}

type Actions = DialogActionsProps & { channel: DialogChannel };
function useBindTargets({ projection, channel, session }: Actions, query: string | null) {
  const { scope } = projection;
  return useInfiniteQuery({
    ...scopedQueries,
    enabled: query !== null,
    queryKey: [
      'dialog-bind',
      scope.accessScope.identity,
      channel.conversationId,
      projection.data.current.subject_version,
      query,
    ],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      scopedRead(session, scope, signal, (active) =>
        readDialogBindTargets(
          projection,
          {
            conversationId: channel.conversationId,
            q: query ?? '',
            cursor: pageParam ?? undefined,
          },
          active,
        ),
      ),
    getNextPageParam: (last, _all, _param, params) =>
      params.includes(last.nextCursor) ? null : last.nextCursor,
  });
}

export function useBind(props: Actions): ComponentProps<typeof ScopedBind> {
  const [query, setQuery] = useState<string | null>(null);
  const [selected, select] = useState('');
  const [busy, setBusy] = useState(false);
  const pages = useBindTargets(props, query);
  const targets = pages.data?.pages.flatMap((page) => page.targets) ?? [];
  const status = pages.isFetching
    ? 'Ищем контакты…'
    : pages.isError
      ? 'Не удалось загрузить контакты.'
      : '';
  return {
    query,
    targets,
    selected,
    select,
    status,
    disabled: props.disabled || busy || pages.isFetching,
    search: (text) => {
      select('');
      if (query === text) void pages.refetch();
      else setQuery(text);
    },
    loadMore: pages.hasNextPage
      ? () => {
          void pages.fetchNextPage({ cancelRefetch: false });
        }
      : undefined,
    bind: () => {
      const target = targets.find(({ contactId }) => contactId === selected);
      if (target && !pages.isError && !busy) {
        setBusy(true);
        void runBind(props, target).finally(() => {
          if (!props.projection.scope.accessScope.signal.aborted) setBusy(false);
        });
      }
    },
  };
}

async function runBind(
  { projection: { scope }, session, channel }: Actions,
  target: MessageBoxDialogBindTargetsResponse['targets'][number],
) {
  const result = await changeDialogScope(session, scope, (current, signal) =>
    bindDialog(current, channel, target, signal),
  );
  if (result.kind === 'committed') result.apply();
}

function dialogRichContent(projection: DialogActionsProps['projection'], channel: DialogChannel) {
  function request(suffix: string, signal: AbortSignal, cursor?: string) {
    const query = new URLSearchParams({
      account_id: channel.accountId,
      conversation_id: channel.conversationId,
      dialog_generation: String(projection.data.current.dialog_generation),
    });
    if (cursor) query.set('cursor', cursor);
    return {
      ...resourceRequest(projection, signal),
      endpoint: '/v1/dialog-embed' + suffix + '?' + query.toString(),
    };
  }
  const avatarTypes = ['image/jpeg', 'image/png'];
  return {
    readPage: (cursor: string | null, signal: AbortSignal) =>
      requestJson({
        ...request('/stories', signal, cursor ?? undefined),
        schema: MessageBoxStoryPageResponse,
      }),
    readMetadata: (storyId: string, signal: AbortSignal) =>
      requestJson({
        ...request('/stories/' + MessageBoxUuid.parse(storyId), signal),
        schema: MessageBoxStoryMetadataResponse,
      }),
    async readContent(storyId: string, kind: 'image' | 'video', signal: AbortSignal) {
      return (
        await requestPrivateBlob({
          ...request('/stories/' + MessageBoxUuid.parse(storyId) + '/content', signal),
          contentTypes: kind === 'image' ? [...avatarTypes, 'image/webp'] : ['video/mp4'],
          maxBytes: 50 * 1024 * 1024,
        })
      ).blob;
    },
    async readAvatar(signal: AbortSignal) {
      return (
        await requestPrivateBlob({
          ...request('/avatar', signal),
          contentTypes: avatarTypes,
          maxBytes: messageBoxAvatarMaxBytes,
        })
      ).blob;
    },
  };
}

function combineStories(pages: readonly MessageBoxStoryPageResponse[]): StoriesInput['list'] {
  const last = pages.at(-1);
  if (!last || !('stories' in last)) return last ?? null;
  const author = last.author?.id;
  const stories = new Map<string, (typeof last.stories)[number]>();
  for (const page of pages) {
    if (!('stories' in page) || page.author?.id !== author) return 'failed';
    for (const story of page.stories) stories.set(story.id, story);
  }
  return { ...last, stories: [...stories.values()] };
}

export function useRichContent(
  { projection, session, channel }: Actions,
  enabled: boolean,
): { stories: StoriesInput; avatar?: Blob } {
  const { scope } = projection;
  const read = dialogRichContent(projection, channel);
  const key = ['dialog-rich', scope.accessScope.identity, channel.conversationId];
  const queryClient = useQueryClient();
  const avatar = useQuery({
    ...scopedQueries,
    enabled,
    queryKey: [...key, 'avatar'],
    queryFn: ({ signal }) =>
      scopedRead(session, scope, signal, (active) => read.readAvatar(active)),
  });
  const queryKey = [...key, 'stories'];
  const pages = useInfiniteQuery({
    ...scopedQueries,
    enabled,
    queryKey,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      scopedRead(session, scope, signal, (active) => read.readPage(pageParam, active)),
    getNextPageParam: (last, _all, _param, params) =>
      'next_cursor' in last && !params.includes(last.next_cursor) ? last.next_cursor : null,
  });
  function nextPage() {
    if (pages.error instanceof HttpFailure && pages.error.code === 'CURSOR_EXPIRED')
      void queryClient.resetQueries({ queryKey, exact: true });
    else void pages.fetchNextPage({ cancelRefetch: false });
  }
  const stories: StoriesInput = {
    list: pages.data ? combineStories(pages.data.pages) : pages.isError ? 'failed' : 'loading',
    readMetadata: (id, signal) =>
      scopedRead(session, scope, signal, (active) => read.readMetadata(id, active)),
    readContent: (id, kind, signal) =>
      scopedRead(session, scope, signal, (active) => read.readContent(id, kind, active)),
    nextPage: pages.hasNextPage
      ? {
          busy: pages.isFetchingNextPage,
          failed: pages.isFetchNextPageError,
          load: nextPage,
        }
      : undefined,
  };
  return { stories, avatar: avatar.data };
}

export function useDialogBranch({
  projection: { scope, credentials },
  session,
  channel: { accountId },
}: Actions): CommunityBranch {
  return useMemo(
    () =>
      scopedCommunityBranch({
        accountId,
        subjectId: scope.subjectId,
        scopeRevision: scope.scopeRevision,
        read: (signal) =>
          scopedRead(session, scope, signal, (active) =>
            communityRequest(session, active, () =>
              readDialogCommunity({ scope, credentials }, accountId, active),
            ),
          ),
        open: (selectors, signal) =>
          communityRequest(session, signal, () =>
            changeDialogScope(
              session,
              scope,
              (current, active) => openDialogCommunity(current, selectors, active),
              signal,
            ),
          ),
        readback: (_id, signal) => recheckScope(session, scope, signal),
      }),
    [accountId, credentials, scope, session],
  );
}
