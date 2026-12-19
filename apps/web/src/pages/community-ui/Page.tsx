import type { MessageBoxSessionStateResponse, MessageBoxStoryPageResponse } from '@app/contracts';
import {
  CommunityView,
  cabinetBranch,
  cabinetStoryReaders,
  isDenied,
  readCabinetAvatar,
  readCabinetChannel,
  readHierarchySupport,
  type CabinetCommunityContext,
  type CommunityViewProps,
  type StoriesInput,
} from '#features/community-ui';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { HttpFailure } from '#shared/api';
import type { TimelineViewProps } from '#features/timeline-ui';
import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';

type CommunityProjection = Readonly<{
  current: MessageBoxSessionStateResponse;
  view: CommunityViewProps;
}>;

type ModalChange = (open: boolean) => void;

type PageProps = Readonly<{
  access: TimelineViewProps['access'];
  current: MessageBoxSessionStateResponse | null;
  accountId: string;
  community?: CommunityProjection;
  cabinet?: Readonly<{
    filters: Parameters<typeof readCabinetChannel>[2];
    csrf: string;
    onOpenChild: (subjectId: string) => void;
  }>;
  refreshVersion?: number;
  onModalChange: ModalChange;
  renderSession: (onModalChange: ModalChange) => ReactNode;
}>;

function currentProjection({ access, current, accountId, community }: PageProps) {
  if (!current || community?.current !== current) return null;
  const { view } = community;
  const isCurrent =
    view.scope === access.scope &&
    !access.scope.signal.aborted &&
    view.tenantId === access.principal.tenantId &&
    view.subjectId === current.subject_id &&
    (!accountId || view.accountId === accountId.toLowerCase());
  return isCurrent ? community : null;
}

function CommunityPanel({
  children,
  epoch,
  setStoryModal,
}: {
  children: ReactNode;
  epoch: number;
  setStoryModal: (epoch: number | null) => void;
}): ReactElement {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = panel.current;
    if (!node) return;
    const notify = () => {
      setStoryModal(node.querySelector('dialog[open]') ? epoch : null);
    };
    // The shared Dialog owns showModal and can also close when the viewer unmounts.
    const observer = new MutationObserver(notify);
    observer.observe(node, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    notify();
    return () => {
      observer.disconnect();
    };
  }, [epoch, setStoryModal]);
  return <div ref={panel}>{children}</div>;
}

const queryOptions = {
  gcTime: 0,
  retry: (count: number, error: Error) =>
    count < 1 && error instanceof HttpFailure && error.code === 'TRANSACTION_BUSY',
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

type Cabinet = NonNullable<PageProps['cabinet']>;
type SelectedContext = Readonly<{
  access: PageProps['access'];
  current: MessageBoxSessionStateResponse;
  cabinet: Cabinet;
  visit: string;
}>;

function useChannel({ access, current, cabinet, visit }: SelectedContext) {
  const { scope } = access;
  const subjectId = current.subject_id;
  const selection = useQuery({
    ...queryOptions,
    queryKey: [scope.identity, 'community-channel', visit],
    queryFn: ({ signal }) => readCabinetChannel(scope, subjectId, cabinet.filters, signal),
  });
  const channel = !selection.isFetching && selection.isSuccess ? selection.data : null;
  if (!channel || scope.signal.aborted) return null;
  return { scope, subjectId, generation: current.dialog_generation, channel };
}

function selectCabinetPanel({ access }: SelectedContext, context: CabinetCommunityContext | null) {
  const kind = context?.channel.kind;
  if (kind === 'direct') return 'direct';
  return kind === 'group' &&
    access.principal.role === 'tenant_admin' &&
    context?.channel.identity.messenger === 'whatsapp'
    ? 'group'
    : null;
}

function CabinetCommunity(props: SelectedContext): ReactElement | null {
  const context = useChannel(props);
  const kind = selectCabinetPanel(props, context);
  return context && kind ? <CabinetPanel {...props} context={context} kind={kind} /> : null;
}

function CabinetPanel({
  access,
  cabinet,
  visit,
  context,
  kind,
}: SelectedContext & { context: CabinetCommunityContext; kind: 'direct' | 'group' }) {
  const { scope, subjectId, channel } = context;
  const key = [scope.identity, 'community-panel', visit, channel.id];
  const caps = useQuery({
    ...queryOptions,
    queryKey: [...key, 'hierarchy'],
    enabled: kind === 'group',
    queryFn: ({ signal }) => readHierarchySupport(context, signal),
  });
  const avatar = useQuery({
    ...queryOptions,
    queryKey: [...key, 'avatar'],
    enabled: kind === 'direct',
    queryFn: ({ signal }) => readCabinetAvatar(context, signal),
  });
  const stories = useCabinetStories(context, key, kind === 'direct');
  const capability = kind === 'group' ? (caps.data ?? null) : undefined;
  const branch =
    capability === true && scope.canMutate?.() !== false
      ? cabinetBranch(
          { context, csrf: cabinet.csrf, filters: cabinet.filters },
          cabinet.onOpenChild,
        )
      : undefined;
  return (
    <CommunityView
      scope={scope}
      tenantId={access.principal.tenantId}
      subjectId={subjectId}
      accountId={channel.account_id}
      conversationId={channel.id}
      chatKind={kind}
      branch={branch}
      communityCapability={capability}
      privateAvatar={avatar.data ?? undefined}
      storyCapability={null}
      stories={stories}
    />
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
    ...queryOptions,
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

function cabinetVisit({ access, cabinet, current, refreshVersion }: PageProps) {
  if (!cabinet || !current || access.scope.signal.aborted) return null;
  return JSON.stringify([
    current.subject_id,
    current.subject_version,
    current.assignment_version,
    current.dialog_generation,
    refreshVersion,
    cabinet.filters,
  ]);
}

export function Page(props: PageProps): ReactElement {
  const { onModalChange, renderSession } = props;
  const projection = currentProjection(props);
  const visit = cabinetVisit(props);
  const { access } = props;
  const { scope } = access;
  const [lifetime, setLifetime] = useState({ projection, visit, scope, epoch: 0 });
  const [storyModal, setStoryModal] = useState<number | null>(null);
  const [sessionModal, setSessionModal] = useState(false);
  if (lifetime.projection !== projection || lifetime.visit !== visit || lifetime.scope !== scope)
    setLifetime({ projection, visit, scope, epoch: lifetime.epoch + 1 });
  const hasModal = sessionModal || storyModal === lifetime.epoch;
  useLayoutEffect(() => {
    onModalChange(hasModal);
  }, [hasModal, onModalChange]);
  const content = communityContent(props, projection, visit);
  return (
    <>
      {content && (
        <CommunityPanel key={lifetime.epoch} epoch={lifetime.epoch} setStoryModal={setStoryModal}>
          {content}
        </CommunityPanel>
      )}
      {renderSession(setSessionModal)}
    </>
  );
}

function communityContent(
  { access, cabinet, current }: PageProps,
  projection: CommunityProjection | null,
  visit: string | null,
) {
  if (projection) return <CommunityView {...projection.view} />;
  if (visit && current && cabinet)
    return <CabinetCommunity {...{ access, current, cabinet, visit }} />;
  return null;
}
