import { createHash } from 'node:crypto';
import type { CheckedAccessReadPlan } from '#modules/access';
import type { RichContentPeer } from '#modules/messaging';
import type { StoryPageResult, StoryReadResult } from '#modules/media';
import { PrivateRichContentUnavailable, type PrivateContentPermit } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';

export type PrivateResource =
  | Readonly<{ surface: 'avatar' }>
  | Readonly<{ surface: 'stories'; cursor?: string }>
  | Readonly<{ surface: 'story' | 'story-content'; storyId: string }>;
export type PrivateResourceMethod = 'GET' | 'HEAD';
export type CurrentRichContentAdmission = Readonly<{
  tenantId: string;
  proof: object;
  kind: 'local_cookie' | 'full_iframe' | 'dialog_iframe';
  context: (scope: TransactionScope) => Promise<unknown>;
  authorize?: (scope: TransactionScope, context: unknown, plan: object) => Promise<string>;
}>;
export type PrivateResourceOutput =
  | Extract<StoryReadResult, { status: 'available' }>
  | Readonly<{ page: StoryPageResult }>
  | Readonly<{ mime: string; bytes: Uint8Array }>;

export function readStamp(
  facts: CheckedAccessReadPlan,
  peer: RichContentPeer,
  permit: PrivateContentPermit,
  authority: readonly unknown[],
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        authority,
        peer,
        permit.stamp,
        facts.lifecycleRevision,
        String(facts.membershipRevision),
        String(facts.credentialRevision),
        String(facts.authRevision),
        facts.accessRevision,
        facts.configVersion,
      ]),
    )
    .digest('hex');
}

export function unsupportedStoryOperation(resource: PrivateResource): null {
  if (resource.surface === 'stories') throw new PrivateRichContentUnavailable('unsupported');
  return null;
}
