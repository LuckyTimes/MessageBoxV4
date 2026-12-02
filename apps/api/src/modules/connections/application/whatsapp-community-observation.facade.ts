import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  WhatsAppCommunityObservation,
  WhatsAppCommunityRoot,
} from '../domain/whatsapp-adapter.js';

export type WhatsAppCommunitySelection = Readonly<{
  authorization: unknown;
  accountId: string;
  rootId: string;
}>;

export type WhatsAppCommunityPairRequest = Readonly<{
  rootId: string;
  childId: string;
  signal: AbortSignal;
  stillAllowed: () => Promise<boolean>;
}>;

type JoinedPairProvenance = Extract<
  WhatsAppCommunityObservation,
  { status: 'partial' }
>['provenance'];

export type WhatsAppCommunityPairResult =
  | Readonly<{ status: 'joined'; provenance: JoinedPairProvenance }>
  | Readonly<{ status: 'denied' | 'unavailable' }>;

export type WhatsAppCommunityPairAccount = Readonly<{
  resource: WhatsAppCommunityRoot['account'];
  fingerprint: string;
  revision: string;
  read: (request: WhatsAppCommunityPairRequest) => Promise<JoinedPairProvenance | null>;
  readForOpen: (request: WhatsAppCommunityPairRequest) => Promise<WhatsAppCommunityPairResult>;
}>;

/** Internal observation only. Access and Messaging must authorize all dialog operations. */
export abstract class WhatsAppCommunityObservationFacade {
  abstract observe(
    selection: WhatsAppCommunitySelection,
    signal: AbortSignal,
  ): Promise<WhatsAppCommunityObservation>;

  /** Reads owned account facts in scope. Invoke the returned transport only after commit. */
  abstract captureJoinedPairAccount(
    scope: TransactionScope,
    accountId: string,
  ): Promise<WhatsAppCommunityPairAccount | null>;
}
