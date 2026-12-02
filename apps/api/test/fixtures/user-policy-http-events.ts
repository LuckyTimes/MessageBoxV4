import type { AttachmentKind } from '#modules/media';
import { z } from 'zod';
import type { AccessScenario } from './access.js';
import type { ReplyPolicyRequest } from '#modules/access';
export const eventSchema = z.object({
  type: z.enum([
    'ready',
    'armed',
    'released',
    'staged',
    'consumer',
    'paused',
    'prepared',
    'finished',
    'bulk',
    'discovered',
    'probe',
    'immutable',
    'fatal',
    'eligibility',
    'attachment',
    'channel_consent',
    'transfer_control',
    'binding_scope',
  ]),
  url: z.url().optional(),
  pid: z.number().int().positive().optional(),
  holderPid: z.number().int().positive().optional(),
  lockFirst: z.int().optional(),
  lockSecond: z.int().optional(),
  sequence: z.number().int().positive().optional(),
  closed: z.boolean().optional(),
  stage: z.string().optional(),
  count: z.number().int().nonnegative().optional(),
  ranks: z.array(z.number().int()).optional(),
  groupIds: z.array(z.uuid()).optional(),
  accountIds: z.array(z.uuid()).optional(),
  attachmentIds: z.array(z.uuid()).optional(),
  messageId: z.uuid().optional(),
  readAccountIds: z.array(z.uuid()).optional(),
  eligible: z.boolean().optional(),
  accessRevision: z.number().int().optional(),
  accessConfigVersion: z.number().int().optional(),
  errorCode: z.string().optional(),
  status: z.enum(['found', 'missing', 'rejected']).optional(),
});
export type PolicyEvent = z.infer<typeof eventSchema>;
export type PolicyMode =
  | 'session-binding-replan'
  | 'session-binding-contact'
  | 'session-binding-messages'
  | 'session-binding-media'
  | 'session-binding-ledger'
  | 'session-binding-intent'
  | 'session-binding-audit'
  | 'transfer-get-add'
  | 'transfer-get-remove'
  | 'transfer-get-churn'
  | 'session-close-sql'
  | 'session-revoke-pause'
  | 'session-pending-sql'
  | 'session-ledger-sql'
  | 'session-command-pause'
  | 'session-read-pause'
  | 'session-final-csrf'
  | 'session-lost-response'
  | 'session-call-guard'
  | 'session-unknown-commit'
  | 'groups'
  | 'finalize'
  | 'identity'
  | 'audit-fatal'
  | 'audit-savepoint'
  | 'final-csrf'
  | 'race'
  | 'delete-final-csrf'
  | 'delete-sql'
  | 'delete-references'
  | 'delete-new-reference'
  | 'account-observe'
  | 'account-groups'
  | 'account-race'
  | 'account-discovery'
  | 'account-final-csrf';
export type PolicyLogin = AccessScenario & Readonly<{ csrf: string }>;

export type EligibilityInput =
  | { operation: 'candidates' | 'immutable'; accountIds: string[] }
  | { operation: 'replyPolicy'; data: ReplyPolicyRequest }
  | {
      operation: 'guard';
      guard:
        | 'closed'
        | 'unregistered'
        | 'foreign-facts'
        | 'missing-lock'
        | 'full'
        | 'dialog'
        | 'database-error'
        | 'duplicate-registration'
        | 'fake-context';
      accountIds: string[];
    };

export type AttachmentInput = Readonly<{
  subjectId: string;
  messageId: string;
  kinds: readonly AttachmentKind[];
  mode?:
    | 'record'
    | 'forged-receipt'
    | 'wrong-binding'
    | 'wrong-tenant'
    | 'reused-receipt'
    | 'foreign-scope'
    | 'closed-scope'
    | 'sql-failure'
    | 'forbidden-message-write'
    | 'missing-subject-lock'
    | 'missing-message-lock';
}>;
