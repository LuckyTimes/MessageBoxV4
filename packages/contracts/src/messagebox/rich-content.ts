import { z } from 'zod';
import { MessageBoxTimestamp, MessageBoxUuid } from './ids.js';

export const MessageBoxStoryListRequest = z.strictObject({
  account_id: MessageBoxUuid,
  subject_id: MessageBoxUuid,
  conversation_id: MessageBoxUuid,
  participant_id: MessageBoxUuid.optional(),
});
export type MessageBoxStoryListRequest = z.infer<typeof MessageBoxStoryListRequest>;

export const MessageBoxStoryMetadataRequest = MessageBoxStoryListRequest.extend({
  story_id: MessageBoxUuid,
});
export type MessageBoxStoryMetadataRequest = z.infer<typeof MessageBoxStoryMetadataRequest>;

const author = z.strictObject({
  id: MessageBoxUuid,
  display_name: z.string().min(1).max(128).nullable(),
});
const storyTimes = {
  id: MessageBoxUuid,
  published_at: MessageBoxTimestamp,
  expires_at: MessageBoxTimestamp,
};
const story = z.discriminatedUnion('kind', [
  z.strictObject({ ...storyTimes, kind: z.literal('text'), text: z.string().min(1).max(4096) }),
  z.strictObject({
    ...storyTimes,
    kind: z.enum(['image', 'video']),
    caption: z.string().min(1).max(4096).nullable(),
    media_status: z.literal('metadata_only'),
  }),
]);
const unavailable = [
  z.strictObject({ status: z.literal('denied') }),
  z.strictObject({ status: z.literal('unsupported') }),
  z.strictObject({ status: z.literal('partial') }),
  z.strictObject({ status: z.literal('unknown') }),
] as const;

export const MessageBoxStoryListResponse = z.discriminatedUnion('status', [
  z
    .strictObject({
      status: z.literal('complete'),
      author: author.nullable(),
      stories: z.array(story).max(100).readonly(),
    })
    .refine((result) => result.author !== null || result.stories.length === 0),
  ...unavailable,
]);
export type MessageBoxStoryListResponse = z.infer<typeof MessageBoxStoryListResponse>;

export const MessageBoxStoryMetadataResponse = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('available'), author, story }),
  ...unavailable,
]);
export type MessageBoxStoryMetadataResponse = z.infer<typeof MessageBoxStoryMetadataResponse>;

export const MessageBoxStoryCursor = z.string().regex(/^sc1\.[A-Za-z0-9_-]{1,384}$/u);

export const MessageBoxStoryPageResponse = z.discriminatedUnion('status', [
  z
    .strictObject({
      status: z.literal('complete'),
      author: author.nullable(),
      stories: z.array(story).max(100).readonly(),
      next_cursor: MessageBoxStoryCursor.nullable(),
    })
    .refine((result) => result.author !== null || result.stories.length === 0),
  z.strictObject({
    status: z.literal('partial'),
    author,
    stories: z.array(story).max(100).readonly(),
    next_cursor: MessageBoxStoryCursor.nullable(),
  }),
  z.strictObject({ status: z.literal('denied') }),
  z.strictObject({ status: z.literal('unsupported') }),
  z.strictObject({ status: z.literal('unknown') }),
]);
export type MessageBoxStoryPageResponse = z.infer<typeof MessageBoxStoryPageResponse>;

export const messageBoxAvatarMaxBytes = 2 * 1024 * 1024;
