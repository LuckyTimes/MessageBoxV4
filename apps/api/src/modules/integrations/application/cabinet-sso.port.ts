import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import type { IntegrationTrust } from './integration-admin.port.js';
import type {
  CabinetState,
  CabinetLocalAuthority,
  CabinetCandidate,
} from '../domain/cabinet-sso.js';
export abstract class CabinetSsoRepository {
  abstract lookupReference(reference: string): Promise<CabinetState>;
  abstract candidate(
    credential: string,
    subject: string,
  ): Promise<Readonly<{ candidate: CabinetCandidate; trust: IntegrationTrust }>>;
  abstract lookup(credential: string, kind: 'code' | 'bearer'): Promise<CabinetState>;
  abstract find(scope: TransactionScope, id: string): Promise<CabinetState>;
  abstract create(scope: TransactionScope, state: CabinetState): Promise<void>;
  abstract consume(
    scope: TransactionScope,
    id: string,
    tokenHash: string,
    expiresAt: string,
  ): Promise<void>;
  abstract revoke(
    scope: TransactionScope,
    integrationId: string,
    externalHash: string,
    revision: number,
  ): Promise<void>;
  abstract revokeLineage(scope: TransactionScope, lineageId: string): Promise<void>;
  abstract invalidate(
    scope: TransactionScope,
    state: CabinetState,
    target: Readonly<{ kind: 'session' | 'lineage' | 'external'; key: string }>,
  ): Promise<void>;
  abstract retire(scope: TransactionScope, id: string): Promise<void>;
  abstract isRevoked(scope: TransactionScope, state: CabinetState): Promise<boolean>;
}
export abstract class CabinetAssertionVerifier {
  abstract verify(
    jwt: string,
    trust: IntegrationTrust,
  ): Readonly<{
    sub: string;
    exp: number;
    jti: string;
    external_session: string;
  }>;
  abstract inspectSubject(jwt: string): string;
}
export interface CabinetLocalProducer {
  current(scope: TransactionScope, userId: string): Promise<CabinetLocalAuthority>;
}
export abstract class CabinetLocalRegistration {
  abstract register(producer: CabinetLocalProducer): void;
}
export abstract class CabinetSsoFacade {
  abstract bootstrap(reference: string): Promise<unknown>;
  abstract launch(
    credential: string,
    assertion: string,
    origin: string,
    predecessor?: string,
  ): Promise<object>;
  abstract externalRevokeProof(
    credential: string,
    assertion: string,
    origin: string,
  ): Promise<object>;
  abstract exchangeProof(code: string): Promise<object>;
  abstract bearerProof(bearer: string, logout?: boolean): Promise<object>;
  abstract owns(proof: unknown): boolean;
  abstract resolve(proof: unknown): TrustedTenantBinding;
  abstract revalidate(scope: TransactionScope, proof: unknown): Promise<CabinetState>;
  abstract issue(scope: TransactionScope, proof: unknown): Promise<unknown>;
  abstract exchange(
    scope: TransactionScope,
    proof: unknown,
    reference: string,
    predecessor?: unknown,
  ): Promise<unknown>;
  abstract requireSession(scope: TransactionScope, proof: unknown): Promise<CabinetState>;
  abstract currentLocal(scope: TransactionScope, userId: string): Promise<CabinetLocalAuthority>;
  abstract revoke(scope: TransactionScope, proof: unknown, externalSession?: string): Promise<void>;
}
