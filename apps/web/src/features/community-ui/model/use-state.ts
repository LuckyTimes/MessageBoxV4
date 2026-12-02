import {
  MessageBoxCommunityMetadataResponse,
  MessageBoxStoryMetadataResponse,
  type MessageBoxStoryListResponse,
} from '@app/contracts';
import { HttpFailure, type AccessScope } from '#shared/api';
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type {
  CommunityBranch,
  CommunityReadback,
  CommunityTransition,
  StoriesInput,
} from '../index';

type Branch = Extract<MessageBoxCommunityMetadataResponse, { status: 'complete' }>;
type StoryList = Extract<MessageBoxStoryListResponse, { status: 'complete' }>;
type Story = StoryList['stories'][number];

type BranchState = MessageBoxCommunityMetadataResponse | 'idle' | 'loading' | 'failed';
type OpenState = 'idle' | 'opening' | 'checking' | 'unconfirmed' | 'denied' | 'committed';

function useFlight(scope: AccessScope) {
  const current = useRef<AbortController | null>(null);
  const cancel = useCallback(() => {
    current.current?.abort();
    current.current = null;
  }, []);
  useLayoutEffect(() => cancel, [cancel]);
  function run(work: (signal: AbortSignal) => Promise<void>) {
    if (current.current || scope.signal.aborted) return;
    const controller = new AbortController();
    current.current = controller;
    const signal = AbortSignal.any([controller.signal, scope.signal]);
    void work(signal).finally(() => {
      if (current.current === controller) current.current = null;
    });
  }
  return { cancel, run, pending: () => current.current !== null };
}

function denied(error: unknown): boolean {
  return error instanceof HttpFailure && [401, 403, 404].includes(error.status ?? 0);
}

function verifiedBranch(
  data: MessageBoxCommunityMetadataResponse,
  accountId: string,
  rootId: string,
): BranchState {
  const parsed = MessageBoxCommunityMetadataResponse.safeParse(data);
  if (!parsed.success) return 'failed';
  const result = parsed.data;
  if (result.status !== 'complete') return result;
  if (result.account_id !== accountId || result.root.id !== rootId) return 'failed';

  const unique = new Map<string, Branch['children'][number]>();
  for (const child of result.children) {
    if (child.id === rootId) return 'failed';
    const previous = unique.get(child.id);
    if (previous && !sameChild(previous, child)) return 'failed';
    unique.set(child.id, child);
  }
  return { ...result, children: [...unique.values()] };
}

function sameChild(a: Branch['children'][number], b: Branch['children'][number]) {
  return a.kind === b.kind && a.can_open === b.can_open && a.title === b.title;
}

function shouldRead(state: BranchState) {
  if (typeof state === 'string') return state === 'idle' || state === 'failed';
  return ['error', 'stale', 'unknown', 'partial'].includes(state.status);
}

function useBranchRead(scope: AccessScope, accountId: string, branch: CommunityBranch | undefined) {
  const [expanded, setExpanded] = useState(false);
  const [projection, setProjection] = useState<BranchState>('idle');
  const flight = useFlight(scope);
  function load(read: CommunityBranch['read']) {
    flight.run(async (signal) => {
      setProjection('loading');
      try {
        const data = await read(signal);
        if (!signal.aborted && branch)
          setProjection(verifiedBranch(data, accountId, branch.rootId));
      } catch (error) {
        if (!signal.aborted) setProjection(denied(error) ? { status: 'denied' } : 'failed');
      }
    });
  }
  function toggle() {
    setExpanded(!expanded);
    if (!expanded && branch && shouldRead(projection)) load(branch.read);
  }
  function reset() {
    flight.cancel();
    setProjection('idle');
    setExpanded(false);
  }
  return { expanded, projection, load, toggle, reset, pending: flight.pending };
}

interface CommunityModel {
  tree: ReturnType<typeof useBranchRead>;
  state: OpenState;
  open: (id: string) => void;
  verify: () => void;
}

export function useCommunity(
  scope: AccessScope,
  accountId: string,
  branch: CommunityBranch | undefined,
): CommunityModel {
  const tree = useBranchRead(scope, accountId, branch);
  const [state, setState] = useState<OpenState>('idle');
  const [target, setTarget] = useState<string | null>(null);
  const flight = useFlight(scope);
  const transition = branch?.transition;

  function finish(result: CommunityReadback, signal: AbortSignal) {
    if (signal.aborted) return;
    if (result.kind === 'committed') {
      tree.reset();
      setState('committed');
      result.apply();
    } else {
      setState(result.kind === 'unchanged' ? 'idle' : result.kind);
    }
  }

  async function readback(owner: CommunityTransition, id: string, signal: AbortSignal) {
    if (signal.aborted) return;
    tree.reset();
    setState('checking');
    finish(await attempt(() => owner.readback(id, signal)), signal);
  }

  function open(id: string) {
    if (!transition || state !== 'idle' || tree.pending()) return;
    if (typeof tree.projection === 'string') return;
    if (tree.projection.status !== 'complete') return;
    if (!tree.projection.children.some((child) => child.id === id && child.can_open)) return;
    flight.run(async (signal) => {
      setTarget(id);
      setState('opening');
      const result = await attempt(() => transition.open(id, signal));
      if (result.kind === 'unconfirmed') await readback(transition, id, signal);
      else finish(result, signal);
    });
  }

  function verify() {
    if (transition && target && state === 'unconfirmed') {
      flight.run((signal) => readback(transition, target, signal));
    }
  }
  function load(read: CommunityBranch['read']) {
    if (!flight.pending()) tree.load(read);
  }
  return { tree: { ...tree, load }, state, open, verify };
}

async function attempt<T extends CommunityReadback>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    return { kind: denied(error) ? 'denied' : 'unconfirmed' } as const;
  }
}

type Metadata = MessageBoxStoryMetadataResponse | 'loading' | 'failed';
type Selection = Readonly<{ list: StoryList; id: string; metadata: Metadata }>;

function active(story: Story, now: number) {
  return Date.parse(story.published_at) <= now && now < Date.parse(story.expires_at);
}

function useStoryClock(list: StoryList | undefined, metadataDeadline: number) {
  const [now, setNow] = useState(Date.now);
  useLayoutEffect(() => {
    let timer: number | undefined;
    const update = () => {
      window.clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      const deadlines = list?.stories.flatMap((story) => [
        Date.parse(story.published_at),
        Date.parse(story.expires_at),
      ]);
      const future = deadlines?.filter((deadline) => deadline > current) ?? [];
      if (Number.isFinite(metadataDeadline) && metadataDeadline > current)
        future.push(metadataDeadline);
      const next = Math.min(...future);
      if (Number.isFinite(next))
        timer = window.setTimeout(update, Math.min(next - current, 2_147_483_647));
    };
    update();
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pageshow', update);
    };
  }, [list, metadataDeadline]);
  return now;
}

interface StoryModel {
  available: readonly Story[];
  current: Selection | null;
  notice: 'denied' | 'expired' | null;
  close: () => void;
  select: (story: Story | undefined) => void;
  index: number;
}

function useActiveStories(list: StoryList | undefined, selected: Selection | null) {
  const current = selected?.list === list ? selected : null;
  const metadata = current?.metadata;
  const deadline =
    typeof metadata === 'object' && metadata.status === 'available'
      ? Date.parse(metadata.story.expires_at)
      : Infinity;
  const now = useStoryClock(list, deadline);
  const available = list?.stories.filter((story) => active(story, now)) ?? [];
  const index = available.findIndex((story) => story.id === current?.id);
  const elapsed = current !== null && (index === -1 || deadline <= now);
  return { available, index, current, elapsed };
}

function useSelection(list: StoryList | undefined, cancel: () => void) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [priorList, setPriorList] = useState(list);
  const [notice, setNotice] = useState<StoryModel['notice']>(null);
  const model = useActiveStories(list, selection);
  useLayoutEffect(() => cancel, [cancel, list]);
  useLayoutEffect(() => {
    if (notice === 'expired') cancel();
  }, [cancel, notice]);

  if (list !== priorList) {
    setPriorList(list);
    setSelection(null);
    setNotice(null);
  } else if (model.elapsed) {
    setSelection(null);
    setNotice('expired');
  }
  return { ...model, notice, setSelection, setNotice };
}

export function useStories(scope: AccessScope, input: StoriesInput): StoryModel {
  const { list } = input;
  const complete = typeof list === 'object' && list?.status === 'complete' ? list : undefined;
  const { run, cancel } = useFlight(scope);
  const { setSelection, setNotice, ...model } = useSelection(complete, cancel);

  function close() {
    cancel();
    setSelection(null);
  }

  function select(story: Story | undefined) {
    if (!complete || !story || !active(story, Date.now()) || scope.signal.aborted) return;
    cancel();
    setNotice(null);
    run(async (signal) => {
      setSelection({ list: complete, id: story.id, metadata: 'loading' });
      const result = await readMetadata(input, { list: complete, story, signal });
      if (signal.aborted) return;
      const notice = storyNotice(result, story);
      setNotice(notice);
      setSelection(notice ? null : { list: complete, id: story.id, metadata: result });
    });
  }

  return {
    ...model,
    available: model.notice === 'denied' ? [] : model.available,
    close,
    select,
  };
}

async function readMetadata(
  input: StoriesInput,
  { list, story, signal }: { list: StoryList; story: Story; signal: AbortSignal },
): Promise<Metadata> {
  try {
    const parsed = MessageBoxStoryMetadataResponse.safeParse(
      await input.readMetadata(story.id, signal),
    );
    if (!parsed.success) return 'failed';
    const result = parsed.data;
    if (result.status !== 'available') return result;
    if (result.author.id !== list.author?.id) return 'failed';
    if (result.story.id !== story.id || result.story.kind !== story.kind) return 'failed';
    return result;
  } catch (error) {
    return denied(error) ? { status: 'denied' } : 'failed';
  }
}

function storyNotice(data: Metadata, story: Story): StoryModel['notice'] {
  if (!active(story, Date.now())) return 'expired';
  if (typeof data === 'string') return null;
  if (data.status === 'available' && !active(data.story, Date.now())) return 'expired';
  return data.status === 'denied' ? 'denied' : null;
}

export function useStoryFocus(
  heading: RefObject<HTMLHeadingElement | null>,
): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current?.closest('dialog');
    const trigger = document.activeElement;
    const target = heading.current;
    return () => {
      if (!dialog?.contains(document.activeElement)) return;
      if (trigger instanceof HTMLElement && trigger.isConnected) return;
      dialog.close();
      target?.focus();
    };
  }, [heading]);
  return ref;
}
