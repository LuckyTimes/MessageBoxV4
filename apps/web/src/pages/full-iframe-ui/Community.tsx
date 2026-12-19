import type { MessageBoxStoryPageResponse } from '@app/contracts';
import { useQuery, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  CommunityView,
  cabinetBranch,
  cabinetStoryReaders,
  isDenied,
  readCabinetAvatar,
  readHierarchySupport,
  type CabinetCommunityContext,
  type StoriesInput,
} from '#features/community-ui';
import { HttpFailure } from '#shared/api';
import type { Channel, Selected } from './Workspace';

type Props = Selected & { channel: Channel };

function Panel({ channel, current, actions, filters, manual }: Props) {
  const { scope } = actions;
  const direct = channel.kind === 'direct';
  const subjectId = current.subject_id;
  const context = { scope, subjectId, generation: current.dialog_generation, channel };
  const key = [
    scope.identity,
    'cabinet-community',
    subjectId,
    channel.id,
    String(context.generation),
    String(manual),
  ];
  const caps = useQuery({
    queryKey: [...key, 'capabilities'],
    enabled: !direct,
    queryFn: ({ signal }) => readHierarchySupport(context, signal),
  });
  const avatar = useQuery({
    queryKey: [...key, 'avatar'],
    enabled: direct,
    queryFn: ({ signal }) => readCabinetAvatar(context, signal),
  });
  const stories = useCabinetStories(context, key, direct);
  function open(id: string) {
    if (!scope.signal.aborted) window.location.assign('#messages/' + id);
  }
  return (
    <CommunityView
      scope={scope}
      tenantId={scope.cabinet.principal.tenantId}
      subjectId={subjectId}
      accountId={channel.account_id}
      conversationId={channel.id}
      chatKind={direct ? 'direct' : 'group'}
      communityCapability={direct ? undefined : (caps.data ?? null)}
      branch={caps.data === true && !direct ? cabinetBranch({ context, filters }, open) : undefined}
      storyCapability={null}
      privateAvatar={avatar.data ?? undefined}
      stories={stories}
    />
  );
}

export function Community(props: Props): React.JSX.Element | null {
  const [visible, show] = useState(false);
  const { channel, projection } = props;
  const direct = channel.kind === 'direct';
  if (!direct) {
    if (channel.kind !== 'group' || channel.identity.messenger !== 'whatsapp') return null;
    if (projection.principal.role !== 'tenant_admin')
      return <p>Обновление состава сообщества доступно администратору организации.</p>;
  }
  return (
    <details
      onToggle={(event) => {
        show(event.currentTarget.open);
      }}
    >
      <summary>{direct ? 'Фото и истории' : 'Сообщество WhatsApp'}</summary>
      {visible && <Panel {...props} />}
    </details>
  );
}

function useCabinetStories(
  context: CabinetCommunityContext,
  key: readonly string[],
  enabled: boolean,
): StoriesInput | undefined {
  const { readPage, ...readers } = cabinetStoryReaders(context);
  const queryClient = useQueryClient();
  const queryKey = [...key, 'stories'];
  const pages = useInfiniteQuery({
    queryKey,
    enabled,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }): Promise<MessageBoxStoryPageResponse> => {
      try {
        return await readPage(pageParam, signal);
      } catch (error) {
        if (isDenied(error)) return { status: 'denied' };
        throw error;
      }
    },
    getNextPageParam: (last, _all, _param, params) =>
      'next_cursor' in last && !params.includes(last.next_cursor) ? last.next_cursor : null,
  });
  if (!enabled) return undefined;
  const reload = pages.error instanceof HttpFailure && pages.error.code === 'CURSOR_EXPIRED';
  const next = pages.hasNextPage && {
    busy: pages.isFetchingNextPage,
    failed: pages.isFetchNextPageError,
    load: () => {
      if (reload) void queryClient.resetQueries({ queryKey, exact: true });
      else void pages.fetchNextPage({ cancelRefetch: false });
    },
  };
  return {
    ...readers,
    list: pages.data ? joinStoryPages(pages.data.pages) : pages.isError ? 'failed' : 'loading',
    ...(next ? { nextPage: next } : {}),
  };
}

function joinStoryPages(pages: readonly MessageBoxStoryPageResponse[]): StoriesInput['list'] {
  const last = pages.at(-1);
  if (!last) return null;
  if (!('stories' in last)) return last;
  const records = new Map<string, (typeof last.stories)[number]>();
  for (const page of pages) {
    if (!('stories' in page) || !sameStoryAuthor(page, last.author?.id)) return 'failed';
    for (const story of page.stories) records.set(story.id, story);
  }
  const stories = [...records.values()];
  // The aggregate is a viewer model and can span more than one bounded HTTP page.
  if (last.author && pages.some((page) => page.status === 'partial'))
    return { status: 'partial', author: last.author, stories, next_cursor: last.next_cursor };
  return { ...last, stories };
}

function sameStoryAuthor(
  page: Extract<MessageBoxStoryPageResponse, { stories: readonly unknown[] }>,
  authorId?: string,
): boolean {
  return page.stories.length === 0 || page.author?.id === authorId;
}
