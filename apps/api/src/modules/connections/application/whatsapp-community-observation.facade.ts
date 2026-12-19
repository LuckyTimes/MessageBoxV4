import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  WhatsAppCommunityObservation,
  WhatsAppCommunityRoot,
  WhatsAppCommunityTarget,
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
  prepareRoot: (signal: AbortSignal) => Promise<WhatsAppCommunityTreePreparation>;
  read: (request: WhatsAppCommunityPairRequest) => Promise<JoinedPairProvenance | null>;
  readForOpen: (request: WhatsAppCommunityPairRequest) => Promise<WhatsAppCommunityPairResult>;
}>;

export type WhatsAppCommunityTreePreparation =
  | Extract<WhatsAppCommunityObservation, { status: 'unknown' | 'unavailable' }>
  | Readonly<{
      status: 'ready';
      runtimeEpoch: string;
      observe: (
        root: Omit<WhatsAppCommunityTarget, 'route'>,
        signal: AbortSignal,
      ) => Promise<WhatsAppCommunityObservation>;
      isCurrent: (signal: AbortSignal) => Promise<boolean>;
    }>;

export type WhatsAppCommunityTreeAccount =
  | Readonly<{ status: 'unsupported' | 'unavailable' }>
  | Readonly<{
      status: 'ready';
      resource: WhatsAppCommunityRoot['account'];
      revision: string;
      prepare: (signal: AbortSignal) => Promise<WhatsAppCommunityTreePreparation>;
    }>;

/** Internal observation only. Access and Messaging must authorize all dialog operations. */
export abstract class WhatsAppCommunityObservationFacade {
  abstract observe(
    selection: WhatsAppCommunitySelection,
    signal: AbortSignal,
  ): Promise<WhatsAppCommunityObservation>;

  /** Admin-authorized account capture. The native methods run outside the owning transaction. */
  abstract captureTreeAccount(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<WhatsAppCommunityTreeAccount | null>;

  /** Reads owned account facts in scope. Invoke the returned transport only after commit. */
  abstract captureJoinedPairAccount(
    scope: TransactionScope,
    accountId: string,
  ): Promise<WhatsAppCommunityPairAccount | null>;
}
