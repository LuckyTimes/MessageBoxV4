export type HistoricalOutboxBatchIdentity = Readonly<{
  bindingSha256: string;
  batchSha256: string;
  reconciliationSha256: string;
  cursor: number;
  writerFence: number;
  attempt: number;
}>;

export type HistoricalOutboxState = 'queued' | 'sending' | 'unknown';

export type HistoricalOutboxAttempt = Readonly<{
  id: string;
  providerKey: string;
  status: HistoricalOutboxState | 'failed';
  createdAt: string;
}>;

export type HistoricalOutboxCommandReceipt = Readonly<{
  kind: 'historical_outbox';
  batch: HistoricalOutboxBatchIdentity;
  sourceSnapshot: string;
  projectionSha256: string;
  sourceSha256: string;
  tenantId: string;
  subjectId: string;
  sessionId: string;
  accountId: string;
  provider: 'telegram';
  conversationId: string;
  externalConversationId: string;
  messageId: string;
  outboxId: string;
  state: HistoricalOutboxState;
  assignmentVersion: number;
  sourceClaim: Readonly<{ claimedAt: string | null; attempts: number }>;
  sourceCommand: Readonly<{
    actorId: string;
    key: string;
    operation: 'send';
    requestHash: string;
    resultId: string;
    response: Readonly<{ id: string; status: 'queued' }>;
  }>;
  initialAttemptId: string;
  currentAttemptId: string;
  currentProviderKey: string;
  attempts: readonly HistoricalOutboxAttempt[];
  lookup: 'absent' | 'held_missing_dispatch_proof';
  dispatchAllowed: false;
  retryAllowed: false;
}>;

export type HistoricalOutboxImportReceipt = Readonly<{
  protocol: 'messaging-historical-outbox-fixture-v1';
  outcome: 'committed';
  tenantId: string;
  batch: HistoricalOutboxBatchIdentity;
  commands: readonly HistoricalOutboxCommandReceipt[];
}>;
