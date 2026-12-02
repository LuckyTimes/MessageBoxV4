import { Injectable, type OnModuleInit } from '@nestjs/common';
import { CabinetSsoFacade, DialogEmbedFacade } from '#modules/integrations';
import {
  IntegrationRevocationRegistration,
  type IntegrationRevocationProducer,
  type IntegrationRevocationState,
} from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
@Injectable()
export class CabinetRevocationProducer implements IntegrationRevocationProducer, OnModuleInit {
  constructor(
    private readonly sso: CabinetSsoFacade,
    private readonly registration: IntegrationRevocationRegistration,
    private readonly dialog: DialogEmbedFacade,
  ) {}
  onModuleInit(): void {
    this.registration.registerProducer(this);
  }
  async requireCurrent(
    scope: TransactionScope,
    proof: unknown,
  ): Promise<IntegrationRevocationState> {
    if (this.dialog.owns(proof)) {
      const d = await this.dialog.current(scope, proof);
      return {
        tenantId: d.tenantId,
        actorUserId: d.userId,
        authKind: 'dialog_iframe',
        integrationId: d.integrationId,
        mappingId: d.mappingId,
        sessionId: d.id,
        integrationRevision: d.integrationRevision,
        keyRevision: d.integrationRevision,
        mappingRevision: d.mappingRevision,
        sessionRevision: 1,
        scopeRevision: d.scopeRevision,
        lineageId: d.id,
        lineageGeneration: 1,
        scopeSubjectId: d.subjectId,
        enabled: !d.revoked,
      };
    }
    const s = await this.sso.requireSession(scope, proof);
    return {
      tenantId: s.tenantId,
      actorUserId: s.userId,
      authKind: 'full_iframe',
      integrationId: s.integrationId,
      mappingId: s.mappingId,
      sessionId: s.id,
      integrationRevision: s.integrationRevision,
      keyRevision: s.integrationRevision,
      mappingRevision: s.mappingRevision,
      sessionRevision: 1,
      scopeRevision: 1,
      lineageId: s.lineageId,
      lineageGeneration: s.lineageGeneration,
      scopeSubjectId: null,
      enabled: !s.revoked,
    };
  }
}
