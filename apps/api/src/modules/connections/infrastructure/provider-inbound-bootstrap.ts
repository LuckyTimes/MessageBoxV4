import type { NativeAccountBootstrapAttempt } from '#platform/database/native-account-service';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  InboundServiceProof,
  InboundSourceSnapshot,
  InboundServicePrincipal,
} from '../application/provider-inbound-source.facade.js';
import { ProviderInboundUnavailableError } from '../domain/provider-inbound.js';
import { fingerprint } from './provider-inbound-validation.js';

type Current = InboundSourceSnapshot & Readonly<{ workspaceRevision: number }>;
export function prepareInboundBootstrap(
  input: Readonly<{
    route: InboundSourceSnapshot;
    current: (scope: TransactionScope) => Promise<Current>;
    issue: (scope: TransactionScope) => Promise<InboundServiceProof>;
    resolve: (proof: unknown) => InboundServicePrincipal;
    revoke: (proof: unknown) => void;
  }>,
): NativeAccountBootstrapAttempt {
  const route = input.route;
  let workspaceRevision: number | undefined;
  const requireSame = (current: Current): void => {
    if (
      fingerprint(current.origin) !== fingerprint(route.origin) ||
      current.runtimeEpoch !== route.runtimeEpoch ||
      Date.parse(route.expiresAt) <= Date.now() ||
      (workspaceRevision !== undefined && current.workspaceRevision !== workspaceRevision)
    )
      throw new ProviderInboundUnavailableError();
    workspaceRevision = current.workspaceRevision;
  };
  return Object.freeze({
    tenantId: route.origin.tenantId,
    accountId: route.origin.accountId,
    revalidate: async (scope: TransactionScope): Promise<void> => {
      requireSame(await input.current(scope));
    },
    issue: async (scope: TransactionScope): Promise<InboundServiceProof> => {
      const proof = await input.issue(scope);
      try {
        requireSame(input.resolve(proof));
        return proof;
      } catch (error: unknown) {
        input.revoke(proof);
        throw error;
      }
    },
    revoke: input.revoke,
  });
}
