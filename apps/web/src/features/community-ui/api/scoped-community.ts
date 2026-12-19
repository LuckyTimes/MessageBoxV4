import {
  MessageBoxDialogCommunityTreeResponse,
  type MessageBoxDialogCommunityOpenRequest,
  type MessageBoxCommunityMetadataResponse,
} from '@app/contracts';
import { HttpFailure } from '#shared/api';
import type { CommunityBranch, CommunityTransition } from '../index';

type CompleteTree = Extract<MessageBoxDialogCommunityTreeResponse, { status: 'complete' }>;
export type ScopedCommunitySource = Readonly<{
  accountId: string;
  subjectId: string;
  scopeRevision: number;
  read: (signal: AbortSignal) => Promise<MessageBoxDialogCommunityTreeResponse>;
  open: (
    selectors: MessageBoxDialogCommunityOpenRequest,
    signal: AbortSignal,
  ) => ReturnType<CommunityTransition['open']>;
  readback: CommunityTransition['readback'];
}>;

function choices(tree: CompleteTree) {
  if (tree.currentChildId && tree.returnToRoot)
    return [{ childId: tree.currentChildId, title: 'Вернуться в сообщество', canOpen: true }];
  return tree.children;
}

function readFailure(
  tree: Exclude<MessageBoxDialogCommunityTreeResponse, CompleteTree>,
): MessageBoxCommunityMetadataResponse {
  if (tree.status === 'unknown')
    return { status: 'unknown', reason: tree.reason === 'parent' ? 'snapshot' : tree.reason };
  if (tree.status === 'error') return { status: 'error', reason: 'provider_unavailable' };
  return { status: tree.status };
}

export function scopedCommunityBranch(source: ScopedCommunitySource): CommunityBranch {
  let current: CompleteTree | null = null;
  const read = async (signal: AbortSignal): Promise<MessageBoxCommunityMetadataResponse> => {
    current = null;
    const tree = MessageBoxDialogCommunityTreeResponse.parse(await source.read(signal));
    signal.throwIfAborted();
    if (tree.subjectId !== source.subjectId || tree.scopeRevision !== source.scopeRevision)
      throw new HttpFailure('protocol');
    if (tree.status !== 'complete') return readFailure(tree);
    if (tree.accountId !== source.accountId) throw new HttpFailure('protocol');
    current = tree;
    return {
      status: 'complete',
      account_id: tree.accountId,
      root: { id: tree.rootId, title: tree.rootTitle },
      generation: tree.treeGeneration,
      children: choices(tree).map(({ childId, title, canOpen }) => ({
        id: childId,
        title,
        kind: 'group',
        can_open: canOpen,
      })),
    };
  };
  return {
    read,
    refresh: read,
    transition: {
      open: (childId, signal) => {
        if (
          !current ||
          signal.aborted ||
          !choices(current).some((child) => child.childId === childId && child.canOpen)
        )
          return Promise.resolve({ kind: 'denied' });
        return source.open(
          {
            accountId: current.accountId,
            rootId: current.rootId,
            rootRevision: current.rootRevision,
            childId,
          },
          signal,
        );
      },
      readback: source.readback,
    },
  };
}
