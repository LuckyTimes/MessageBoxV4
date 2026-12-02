export type LockMode = 'shared' | 'exclusive';
export type LockRank = 0 | 5 | 10 | 20 | 30 | 40 | 50 | 60;
export type LockKey = Readonly<{
  rank: LockRank;
  namespace: string;
  tenantId: string;
  resourceId: string;
  mode: LockMode;
}>;
export type LockPlan = readonly LockKey[];
export type TrustedTenantBinding = Readonly<{ tenantId: string; actorId: string }>;

/** Identity is checked by the DI-owned registry, never by these visible fields. */
export type TransactionScope = Readonly<{
  tenantId: string;
  operationId: string;
  locks: LockPlan;
}>;
export type SessionLockHandle = Readonly<{
  tenantId: string;
  operationId: string;
  locks: LockPlan;
  signal: AbortSignal;
}>;
