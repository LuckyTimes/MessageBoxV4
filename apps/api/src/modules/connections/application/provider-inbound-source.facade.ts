import type { TransactionScope } from '#platform/database/transaction-scope';
import type { InboundOrigin } from '../domain/provider-inbound.js';

export type InboundSourceSnapshot = Readonly<{
  purpose: 'native_account_inbound';
  origin: InboundOrigin;
  runtimeEpoch: string;
  expiresAt: string;
}>;
export type AssignedInboundRoute = Readonly<{
  purpose: 'assigned_telegram_journal';
  origin: Omit<InboundOrigin, 'effectiveCutoff'>;
  runtimeEpoch: string;
  workspaceRevision: number;
}>;
export type InboundServicePrincipal = InboundSourceSnapshot &
  Readonly<{
    kind: 'native_account_service';
    principalId: string;
    sourceId: string;
    workspaceRevision: number;
  }>;
/** Identity is private registry provenance, never the visible shape or an Identity membership. */
export abstract class InboundServiceProof {
  protected abstract readonly inboundServiceHandle: true;
}
export interface NativeInboundSourceIssuer {
  /** Only the privately registered native adapter holds this closure and opaque references. */
  issue(scope: TransactionScope, reference: object): Promise<InboundServiceProof>;
  revoke(proof: InboundServiceProof): void;
  /** Genuine source-bound T10/T20 bootstrap/renewal; returns only after successful COMMIT. */
  renew(reference: object): Promise<InboundServiceProof>;
}
export interface NativeInboundSource {
  bindIssuer(issuer: NativeInboundSourceIssuer): void;
  /** Routing only, from a privately held runtime reference; never admission authority. */
  resolve(reference: object): InboundSourceSnapshot | AssignedInboundRoute;
  /** Must reject invented/copied references and recheck actual runtime stop/revoke/epoch. */
  requireCurrent(scope: TransactionScope, reference: object): Promise<InboundSourceSnapshot>;
}
export abstract class ProviderInboundSourceRegistration {
  /** Trusted server composition only. sourceId is fixed configuration, never caller routing JSON. */
  abstract register(sourceId: string, source: NativeInboundSource): void;
}
/** 020 must install a distinct admission branch; 027/030 must adopt service policy explicitly. */
export abstract class ProviderInboundSourceFacade {
  abstract owns(proof: unknown): proof is InboundServiceProof;
  /** Routing principal only; resolve does not authenticate current account/workspace state. */
  abstract resolve(proof: unknown): InboundServicePrincipal;
  /** Required in every poll/owning transaction/fresh ACK readback under current T10/T20. */
  abstract revalidate(scope: TransactionScope, proof: unknown): Promise<InboundServicePrincipal>;
}
