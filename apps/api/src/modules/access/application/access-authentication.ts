import { Inject, Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import { CabinetSsoFacade, DialogEmbedFacade } from '#modules/integrations';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { DeliverySessionOrigin } from './delivery-session-origin.js';
import { AccessDeniedError } from './access-policy.js';
@Injectable()
export class AccessAuthentication {
  constructor(
    private readonly local: LocalAuthenticationFacade,
    private readonly cabinet: CabinetSsoFacade,
    private readonly dialog: DialogEmbedFacade,
    @Inject(DeliverySessionOrigin)
    private readonly original: Pick<
      DeliverySessionOrigin,
      'owns' | 'resolve' | 'revalidate' | 'subject'
    >,
  ) {}
  resolve(proof: unknown): TrustedTenantBinding {
    if (this.original.owns(proof)) return this.original.resolve(proof);
    if (this.dialog.owns(proof)) return this.dialog.resolve(proof);
    return this.cabinet.owns(proof) ? this.cabinet.resolve(proof) : this.local.resolve(proof);
  }
  async revalidate(scope: TransactionScope, proof: unknown): Promise<void> {
    if (this.original.owns(proof)) await this.original.revalidate(scope, proof);
    else if (this.dialog.owns(proof)) await this.dialog.current(scope, proof);
    else if (this.cabinet.owns(proof)) await this.cabinet.requireSession(scope, proof);
    else await this.local.revalidate(scope, proof);
  }
  async requireSubject(scope: TransactionScope, proof: unknown, subjectId: string): Promise<void> {
    const subject = this.original.owns(proof)
      ? this.original.subject(proof)
      : this.dialog.owns(proof)
        ? (await this.dialog.current(scope, proof)).subjectId
        : null;
    if (subject !== null && subject !== subjectId) throw new AccessDeniedError();
  }
  accepts(kind: string, proof: unknown): boolean {
    if (this.original.owns(proof)) return kind === 'original_session_background';
    if (this.dialog.owns(proof)) return kind === 'dialog_iframe';
    return this.cabinet.owns(proof) ? kind === 'full_iframe' : kind === 'local_cookie';
  }
}
