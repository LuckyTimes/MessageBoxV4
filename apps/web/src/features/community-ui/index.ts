import type {
  MessageBoxCommunityMetadataResponse,
  MessageBoxStoryListResponse,
  MessageBoxStoryPageResponse,
  MessageBoxStoryMetadataResponse,
} from '@app/contracts';
import type { AccessScope } from '#shared/api';
import { isAvatar, type StoryMediaKind } from './api/requests';
import { createElement, useCallback, useState, type ReactElement } from 'react';
import styles from './ui/View.module.css';

type TransitionResult =
  Readonly<{ kind: 'committed'; apply: () => void }> | Readonly<{ kind: 'denied' | 'unconfirmed' }>;
export type CommunityReadback = TransitionResult | Readonly<{ kind: 'unchanged' }>;
type BranchRead = (signal: AbortSignal) => Promise<MessageBoxCommunityMetadataResponse>;
export type CommunityTransition = Readonly<{
  open: (childId: string, signal: AbortSignal) => Promise<TransitionResult>;
  readback: (childId: string, signal: AbortSignal) => Promise<CommunityReadback>;
}>;
export type CommunityBranch = Readonly<{
  rootId?: string;
  read: BranchRead;
  refresh?: BranchRead;
  transition?: CommunityTransition;
}>;
export type StoriesInput = Readonly<{
  list: MessageBoxStoryListResponse | MessageBoxStoryPageResponse | 'loading' | 'failed' | null;
  nextPage?: Readonly<{ load: () => void; busy: boolean; failed: boolean }>;
  readMetadata: (storyId: string, signal: AbortSignal) => Promise<MessageBoxStoryMetadataResponse>;
  readContent?: (storyId: string, kind: StoryMediaKind, signal: AbortSignal) => Promise<Blob>;
}>;

export type CommunityViewProps = Readonly<{
  scope: AccessScope;
  tenantId: string;
  accountId: string;
  subjectId: string;
  conversationId: string;
  participantId?: string;
  chatKind: 'direct' | 'group' | 'channel';
  branch?: CommunityBranch;
  communityCapability?: boolean | null;
  stories?: StoriesInput;
  storyCapability: boolean | null;
  privateAvatar?: Blob;
}>;

export { CommunityView } from './ui/View';

export {
  cabinetBranch,
  isDenied,
  readCabinetAvatar,
  readCabinetChannel,
  readHierarchySupport,
  type CabinetCommunityContext,
} from './api/requests';

type VisualProps = Readonly<{ blob?: Blob; label: string; kind: StoryMediaKind; avatar?: boolean }>;

function useBlobSource(blob: Blob | undefined) {
  return useCallback(
    (element: HTMLImageElement | HTMLVideoElement | null) => {
      if (!element || !blob) return;
      const url = URL.createObjectURL(blob);
      element.src = url;
      return () => {
        element.removeAttribute('src');
        if (element instanceof HTMLVideoElement) {
          element.pause();
          element.load();
        }
        URL.revokeObjectURL(url);
      };
    },
    [blob],
  );
}

export function PrivateVisual({ blob, label, kind, avatar }: VisualProps): ReactElement {
  const [failed, setFailed] = useState<Blob>();
  const content = blob && (!avatar || isAvatar(blob)) && failed !== blob ? blob : undefined;
  const ref = useBlobSource(content);
  if (!content) {
    if (avatar)
      return createElement(
        'span',
        { role: 'img', 'aria-label': 'Фото контакта недоступно' },
        'Фото недоступно',
      );
    const cause = kind === 'image' ? 'Изображение недоступно.' : 'Видео недоступно.';
    return createElement('p', { role: 'status' }, cause + ' Доступны только сведения об истории.');
  }
  const onError = () => {
    setFailed(blob);
  };
  if (kind === 'image')
    return createElement('img', {
      ref,
      className: styles[avatar ? 'avatar' : 'storyMedia'],
      alt: label,
      onError,
    });
  return createElement('video', {
    ref,
    className: styles['storyMedia'],
    'aria-label': label,
    controls: true,
    playsInline: true,
    preload: 'metadata',
    onError,
  });
}
export { cabinetStoryReaders } from './api/story-requests';
export { scopedCommunityBranch, type ScopedCommunitySource } from './api/scoped-community';
