import {
  MessageBoxStoryMetadataResponse,
  MessageBoxStoryPageResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { requestJson, requestPrivateBlob } from '#shared/api';
import type { StoriesInput } from '../index';
import {
  isDenied,
  richRequest,
  storyContentTypes,
  storyMaxBytes,
  type CabinetCommunityContext,
  type StoryMediaKind,
} from './requests';

export function cabinetStoryReaders(context: CabinetCommunityContext): Required<
  Pick<StoriesInput, 'readMetadata' | 'readContent'>
> & {
  readPage: (cursor: string | null, signal: AbortSignal) => Promise<MessageBoxStoryPageResponse>;
} {
  return {
    readPage: (cursor, signal) =>
      requestJson({
        ...richRequest(context, { suffix: '/stories', cursor }, signal),
        schema: MessageBoxStoryPageResponse,
      }),
    readMetadata: (storyId: string, signal: AbortSignal) =>
      requestJson({
        ...richRequest(context, { suffix: '/stories/' + MessageBoxUuid.parse(storyId) }, signal),
        schema: MessageBoxStoryMetadataResponse,
      }),
    async readContent(storyId: string, kind: StoryMediaKind, signal: AbortSignal) {
      const { blob } = await requestPrivateBlob({
        ...richRequest(
          context,
          { suffix: '/stories/' + MessageBoxUuid.parse(storyId) + '/content' },
          signal,
        ),
        contentTypes: storyContentTypes[kind],
        maxBytes: storyMaxBytes,
      });
      return blob;
    },
  };
}

export async function readStoryContent(
  read: NonNullable<StoriesInput['readContent']>,
  story: Readonly<{ id: string; kind: StoryMediaKind }>,
  signal: AbortSignal,
): Promise<Blob | 'failed' | 'denied'> {
  try {
    const blob = await read(story.id, story.kind, signal);
    const valid =
      blob.size > 0 &&
      blob.size <= storyMaxBytes &&
      storyContentTypes[story.kind].includes(blob.type);
    return valid ? blob : 'failed';
  } catch (error) {
    return isDenied(error) ? 'denied' : 'failed';
  }
}
