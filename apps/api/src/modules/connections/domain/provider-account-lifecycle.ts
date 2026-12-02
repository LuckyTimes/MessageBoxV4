import type { ProviderAccount, AccountStopIntent } from './provider-accounts.js';

export type StopSnapshot = Readonly<{ account: ProviderAccount; intent: AccountStopIntent }>;
export type StopOutcome = 'unknown' | 'unsupported' | 'completed';
