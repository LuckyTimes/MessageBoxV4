export type OutgoingPayloadControl = Readonly<{
  type: 'payload';
  subjectId: string;
  mode:
    | 'production'
    | 'unknown'
    | 'error'
    | 'unsupported'
    | 'known'
    | 'document'
    | 'voice'
    | 'final-error'
    | 'drift'
    | 'mismatch'
    | 'bind-error'
    | 'bind-noop'
    | 'bind-empty'
    | 'bind-mismatch'
    | 'bind-drift'
    | 'bind-missing'
    | 'bind-foreign'
    | 'bound-drift'
    | 'cancelled'
    | 'missing-hash'
    | 'replay-stale';
  maximum?: number;
  bytes?: number;
  seconds?: number;
  bindingMismatch?:
    | 'tenantId'
    | 'actorId'
    | 'subjectId'
    | 'accountId'
    | 'conversationId'
    | 'dialogGeneration'
    | 'accountGeneration'
    | 'provider'
    | 'attachmentId'
    | 'kind'
    | 'bytes'
    | 'durationSeconds'
    | 'sha256'
    | 'messageId'
    | 'messageAttachmentId';
  mismatch?:
    | 'tenantId'
    | 'actorId'
    | 'subjectId'
    | 'accountId'
    | 'conversationId'
    | 'dialogGeneration'
    | 'accountGeneration'
    | 'attachmentId';
}>;
export type OutgoingProofControl = Readonly<{
  type: 'proof';
  mode:
    | 'scope-copy'
    | 'proof-copy'
    | 'payload-closed'
    | 'payload-new-scope'
    | 'registration-duplicate'
    | 'omit-message-lock';
  cookie: string;
  csrf: string;
  tenantId: string;
  actorId: string;
  subjectId: string;
  accountId: string;
}>;
