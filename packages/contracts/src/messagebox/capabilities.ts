import { z } from 'zod';

export const MessageBoxProvider = z.enum(['telegram', 'whatsapp', 'max']);
export type MessageBoxProvider = z.infer<typeof MessageBoxProvider>;

export const MessageBoxCapabilitySupport = z.boolean().nullable();
export type MessageBoxCapabilitySupport = z.infer<typeof MessageBoxCapabilitySupport>;

export const MessageBoxCapabilityReadiness = z.enum(['ready', 'unavailable', 'unknown']);
export type MessageBoxCapabilityReadiness = z.infer<typeof MessageBoxCapabilityReadiness>;

export const MessageBoxCapabilityReadinessReason = z.enum([
  'account_disabled',
  'account_disconnected',
  'provider_unavailable',
  'invalid_observation',
  'not_observed',
]);
export type MessageBoxCapabilityReadinessReason = z.infer<
  typeof MessageBoxCapabilityReadinessReason
>;

export const MessageBoxCapabilityProvenance = z.enum([
  'advertised',
  'legacy_profile',
  'source_preservation',
  'unknown',
]);
export type MessageBoxCapabilityProvenance = z.infer<typeof MessageBoxCapabilityProvenance>;

export const MessageBoxCapabilityOperation = z.enum([
  'account.saved_session_recovery',
  'auth.credentials',
  'auth.qr',
  'avatar.read',
  'call.audio',
  'call.service_history',
  'call.video',
  'community.hierarchy',
  'content.privacy_control',
  'conversation.envelope',
  'conversation.start_direct',
  'diagnostics.account',
  'durability.event_ack',
  'durability.send_ledger',
  'history.archive_import',
  'history.bounded_recovery',
  'maintenance.metadata_media_repair',
  'media.durable_jobs',
  'message.audio',
  'message.contacts',
  'message.document',
  'message.image',
  'message.location_live',
  'message.location_static',
  'message.poll',
  'message.sticker',
  'message.text',
  'message.video',
  'message.voice',
  'poll.vote',
  'receipt.delivered',
  'receipt.recipient_read',
  'registry.account_binding',
  'resolve.phone',
  'resolve.username',
  'runtime.network_native',
  'story.audio',
  'story.image',
  'story.publish',
  'story.text',
  'story.video',
]);
export type MessageBoxCapabilityOperation = z.infer<typeof MessageBoxCapabilityOperation>;

export const MessageBoxCapabilityDirection = z.enum(['incoming', 'outgoing', 'not_applicable']);
export type MessageBoxCapabilityDirection = z.infer<typeof MessageBoxCapabilityDirection>;

export const MessageBoxCapabilityChatKind = z.enum([
  'direct',
  'group',
  'channel',
  'unknown',
  'not_applicable',
]);
export type MessageBoxCapabilityChatKind = z.infer<typeof MessageBoxCapabilityChatKind>;
