import { createHmac } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { CurrentCabinetSso } from './cabinet-sso.js';
import { CurrentDialogEmbed } from './dialog-embed-api.js';
import { CabinetDenied, type CabinetState } from '../domain/cabinet-sso.js';
import type { DialogState } from '../domain/dialog-embed-api.js';

const referenceSchema = z.strictObject({
  version: z.literal(1),
  purpose: z.enum(['original_cabinet_session', 'original_dialog_session']),
  tenantId: z.uuid(),
  userId: z.uuid(),
  sessionId: z.uuid(),
  subjectId: z.uuid().nullable(),
  expiresAt: z.iso.datetime(),
  stamp: z.string().regex(/^[a-f0-9]{64}$/u),
});

export type IntegrationDeliveryReference = Readonly<z.infer<typeof referenceSchema>>;

function seal(state: CabinetState | DialogState): IntegrationDeliveryReference {
  if (!state.consumed || !state.tokenHash) throw new CabinetDenied();
  const dialog = 'subjectId' in state;
  const purpose = dialog ? 'original_dialog_session' : 'original_cabinet_session';
  const subjectId = dialog ? state.subjectId : null;
  const expiresAt = new Date(
    Math.min(Date.parse(state.expiresAt), Date.parse(state.assertionExpiresAt)),
  ).toISOString();
  const stamp = createHmac('sha256', state.tokenHash)
    .update(
      JSON.stringify([
        purpose,
        state.id,
        state.tenantId,
        state.userId,
        state.integrationId,
        state.integrationRevision,
        state.mappingId,
        state.mappingRevision,
        state.parentOrigin,
        state.expiresAt,
        state.assertionExpiresAt,
        [
          state.local.membershipId,
          state.local.membershipRevision,
          state.local.credentialRevision,
          state.local.authRevision,
          state.local.lifecycleRevision,
          state.local.role,
        ],
        dialog
          ? [subjectId, state.scopeRevision, state.sdkGrant?.externalSessionHash]
          : [state.lineageId, state.lineageGeneration, state.predecessorId, state.externalHash],
      ]),
    )
    .digest('hex');
  return Object.freeze({
    version: 1,
    purpose,
    tenantId: state.tenantId,
    userId: state.userId,
    sessionId: state.id,
    subjectId,
    expiresAt,
    stamp,
  });
}

@Injectable()
export class IntegrationDeliveryOrigin {
  private readonly proofs = new WeakMap<object, IntegrationDeliveryReference>();

  constructor(
    private readonly cabinet: CurrentCabinetSso,
    private readonly dialog: CurrentDialogEmbed,
  ) {}

  async capture(scope: TransactionScope, proof: unknown): Promise<IntegrationDeliveryReference> {
    return seal(
      this.dialog.owns(proof)
        ? await this.dialog.current(scope, proof)
        : await this.cabinet.requireSession(scope, proof),
    );
  }

  ownsLive(proof: unknown): boolean {
    return this.cabinet.owns(proof) || this.dialog.owns(proof);
  }

  recover(value: unknown): object | undefined {
    const parsed = referenceSchema.safeParse(value);
    if (!parsed.success) return undefined;
    const proof = Object.freeze({});
    this.proofs.set(proof, Object.freeze(parsed.data));
    return proof;
  }

  owns(proof: unknown): boolean {
    return typeof proof === 'object' && proof !== null && this.proofs.has(proof);
  }

  resolve(proof: unknown): TrustedTenantBinding {
    const ref = this.reference(proof);
    return Object.freeze({ tenantId: ref.tenantId, actorId: ref.userId });
  }

  async revalidate(scope: TransactionScope, proof: unknown): Promise<void> {
    const ref = this.reference(proof);
    const state =
      ref.purpose === 'original_dialog_session'
        ? await this.dialog.requireOriginal(scope, ref.sessionId)
        : await this.cabinet.requireOriginal(scope, ref.sessionId);
    const actual = seal(state);
    if (
      actual.stamp !== ref.stamp ||
      actual.tenantId !== ref.tenantId ||
      actual.userId !== ref.userId ||
      actual.subjectId !== ref.subjectId ||
      actual.expiresAt !== ref.expiresAt
    )
      throw new CabinetDenied();
  }

  subject(proof: unknown): string | null {
    return this.reference(proof).subjectId;
  }

  private reference(proof: unknown): IntegrationDeliveryReference {
    const ref = typeof proof === 'object' && proof !== null ? this.proofs.get(proof) : undefined;
    if (!ref) throw new CabinetDenied();
    return ref;
  }
}
