import type {
  MessageBoxCommunityMetadataResponse,
  MessageBoxStoryListResponse,
  MessageBoxStoryMetadataResponse,
} from '@app/contracts';
import type { AccessScope } from '#shared/api';

type TransitionResult =
  Readonly<{ kind: 'committed'; apply: () => void }> | Readonly<{ kind: 'denied' | 'unconfirmed' }>;
export type CommunityReadback = TransitionResult | Readonly<{ kind: 'unchanged' }>;
type BranchRead = (signal: AbortSignal) => Promise<MessageBoxCommunityMetadataResponse>;
export type CommunityTransition = Readonly<{
  open: (childId: string, signal: AbortSignal) => Promise<TransitionResult>;
  readback: (childId: string, signal: AbortSignal) => Promise<CommunityReadback>;
}>;
export type CommunityBranch = Readonly<{
  rootId: string;
  read: BranchRead;
  refresh?: BranchRead;
  transition?: CommunityTransition;
}>;
export type StoriesInput = Readonly<{
  list: MessageBoxStoryListResponse | 'loading' | null;
  readMetadata: (storyId: string, signal: AbortSignal) => Promise<MessageBoxStoryMetadataResponse>;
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
  stories?: StoriesInput;
  storyCapability: boolean | null;
  privateAvatar?: Blob;
}>;

export { CommunityView } from './ui/View';
