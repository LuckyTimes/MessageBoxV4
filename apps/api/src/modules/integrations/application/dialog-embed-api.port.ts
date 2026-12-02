import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import type {
  MessageBoxDialogSdkConfirmAssertionV1,
  MessageBoxDialogSdkLaunchAssertionV1,
} from '@app/contracts';
import type { DialogAssertionReplay, DialogState } from '../domain/dialog-embed-api.js';
import type { IntegrationTrust } from './integration-admin.port.js';
export abstract class DialogRepository {
  abstract lookup(
    credential: string,
    kind: 'code' | 'bearer',
    confirmation?: Readonly<{ tenantId: string; integrationId: string; reference: string }>,
  ): Promise<DialogState>;
  abstract find(scope: TransactionScope, id: string): Promise<DialogState>;
  abstract hasSdkReplay(scope: TransactionScope, state: DialogState): Promise<boolean>;
  abstract reserveAssertion(
    scope: TransactionScope,
    replay: DialogAssertionReplay,
  ): Promise<'fresh' | 'retry' | 'used'>;
  abstract save(scope: TransactionScope, state: DialogState, create?: boolean): Promise<void>;
}
export abstract class DialogAssertionVerifier {
  abstract subject(jwt: string, profile?: 'legacy' | 'sdk-launch' | 'sdk-confirm'): string;
  abstract verify(jwt: string, trust: IntegrationTrust): Readonly<{ sub: string; exp: number }>;
  abstract verifySdkLaunch(
    jwt: string,
    trust: IntegrationTrust,
  ): MessageBoxDialogSdkLaunchAssertionV1;
  abstract verifySdkConfirm(
    jwt: string,
    trust: IntegrationTrust,
  ): MessageBoxDialogSdkConfirmAssertionV1;
}
export abstract class DialogEmbedFacade {
  abstract launch(
    input: Readonly<{ credential: string; assertion: string; origin: string; subjectId: string }>,
    profile?: 'legacy' | 'sdk-launch',
  ): Promise<object>;
  abstract code(raw: string): Promise<object>;
  abstract bearer(raw: string, mode?: 'read'): Promise<object>;
  abstract owns(proof: unknown): boolean;
  abstract resolve(proof: unknown): TrustedTenantBinding;
  abstract revalidateAdmission(scope: TransactionScope, proof: unknown): Promise<void>;
  abstract current(scope: TransactionScope, proof: unknown): Promise<DialogState>;
  abstract issue(scope: TransactionScope, proof: unknown): Promise<unknown>;
  abstract exchange(scope: TransactionScope, proof: unknown, reference: string): Promise<unknown>;
  abstract transition(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{ revision: number; subjectId: string; revoked: boolean }>,
  ): Promise<DialogState>;
}

export abstract class DialogSdkConfirmationFacade {
  abstract confirmProof(
    input: Readonly<{ credential: string; assertion: string; code: string }>,
  ): Promise<Readonly<{ proof: object; subjectId: string }>>;
  abstract confirm(scope: TransactionScope, proof: unknown): Promise<void>;
}
