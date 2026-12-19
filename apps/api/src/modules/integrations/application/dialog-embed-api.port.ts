import { createHash } from 'node:crypto';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import type {
  MessageBoxDialogSdkConfirmAssertionV1,
  MessageBoxDialogSdkLaunchAssertionV1,
} from '@app/contracts';
import {
  DialogDenied,
  type DialogAssertionReplay,
  type DialogState,
} from '../domain/dialog-embed-api.js';
import type { IntegrationTrust } from './integration-admin.port.js';
export function hasExclusiveDialogAuthority(scope: TransactionScope): boolean {
  return scope.locks.some(
    (key) =>
      key.rank === 10 &&
      key.namespace === 'tenant-authority' &&
      key.tenantId === scope.tenantId &&
      key.resourceId === scope.tenantId &&
      key.mode === 'exclusive',
  );
}

interface DialogAccessProducer {
  dialogAccessVersion(scope: TransactionScope): Promise<number>;
}

export abstract class DialogAccessRegistration {
  abstract register(producer: DialogAccessProducer): void;
}

export class DialogAccessAuthority extends DialogAccessRegistration {
  private producer: DialogAccessProducer | undefined;

  register(producer: DialogAccessProducer): void {
    if (this.producer) throw new DialogDenied();
    this.producer = producer;
  }

  async current(scope: TransactionScope): Promise<number> {
    if (!this.producer) throw new DialogDenied();
    const version = await this.producer.dialogAccessVersion(scope);
    if (!Number.isSafeInteger(version) || version < 1) throw new DialogDenied();
    return version;
  }
}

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
export type DialogCallMediaSession = Readonly<{
  tenantId: string;
  actorId: string;
  dialogSessionId: string;
  subjectId: string;
  scopeRevision: number;
  loginSessionHash: string;
  expiresAt: number;
}>;

/** The Calls owner binds loginSessionHash at acquisition. A new D03 revision has a distinct binding. */
export function dialogCallMediaSession(s: DialogState): DialogCallMediaSession {
  const loginSessionHash = createHash('sha256')
    .update(
      JSON.stringify([
        'messagebox/dialog/call_media/v1',
        s.id,
        s.tokenHash,
        s.subjectId,
        s.scopeRevision,
      ]),
    )
    .digest('hex');
  return Object.freeze({
    tenantId: s.tenantId,
    actorId: s.userId,
    dialogSessionId: s.id,
    subjectId: s.subjectId,
    scopeRevision: s.scopeRevision,
    loginSessionHash,
    expiresAt: Math.min(Date.parse(s.expiresAt), Date.parse(s.assertionExpiresAt)),
  });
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
  abstract current(
    scope: TransactionScope,
    proof: unknown,
    use: 'call_media',
  ): Promise<DialogCallMediaSession>;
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
