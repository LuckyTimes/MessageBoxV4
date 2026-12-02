import type { NativeContactStoryCreate } from './provider-inbound-values-1.js';
import type { NativeIdentity } from './provider-inbound-values-1.js';
export type NativeContactStoryRevoke = Readonly<{
  action: 'revoke';
  external_story_id: string;
  author: NativeIdentity;
  occurred_at: string;
  author_aliases?: readonly string[];
}>;
export type NativeContactStory = NativeContactStoryCreate | NativeContactStoryRevoke;
export type NativeReadReceipt = Readonly<{
  external_conversation_id: string;
  max_message_id: number;
  receipt: 'read';
  scope: 'outgoing';
}>;
export type NativeCallHistoryEvent = Readonly<{
  call_id: string;
  generation: string;
  revision: number;
  external_conversation_id: string;
  direction: 'inbound' | 'outbound';
  state: 'prepared' | 'ringing' | 'connecting' | 'active' | 'ended' | 'failed';
  created_at: string;
  started_at: string | null;
  active_at: string | null;
  ended_at: string | null;
  duration_ms: number | null;
  outcome:
    | (
        | 'completed'
        | 'local_ended'
        | 'rejected'
        | 'error'
        | 'unknown'
        | 'preparation_only'
        | 'interrupted'
      )
    | null;
  evidence:
    | 'none'
    | 'confirmed_active'
    | 'local_hangup'
    | 'local_reject'
    | 'provider_error'
    | 'ambiguous_end'
    | 'never_started'
    | 'process_restart';
}>;
