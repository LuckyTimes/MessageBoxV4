import { Injectable } from '@nestjs/common';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  IntegrationDeniedError,
  type IntegrationConfig,
  type IntegrationCommand,
  type IntegrationState,
  type IntegrationMapping,
} from '../domain/integration-admin.js';
export interface IntegrationAuthorityProducer {
  requireAdmin(scope: TransactionScope, proof: unknown): Promise<void>;
  requireUser(scope: TransactionScope, userId: string): Promise<void>;
}
export abstract class IntegrationAuthorityRegistration {
  abstract register(producer: IntegrationAuthorityProducer): void;
}
@Injectable()
export class IntegrationAuthority extends IntegrationAuthorityRegistration {
  private producer: IntegrationAuthorityProducer | undefined;
  register(producer: IntegrationAuthorityProducer): void {
    if (this.producer) throw new IntegrationDeniedError();
    this.producer = producer;
  }
  current(): IntegrationAuthorityProducer {
    if (!this.producer) throw new DatabaseUnavailableError();
    return this.producer;
  }
}
export type IntegrationPage = Readonly<{ limit: number; after?: string }>;
export abstract class IntegrationAdminRepository {
  abstract validate(config: IntegrationConfig): void;
  abstract secret(): Readonly<{ raw: string; hash: string }>;
  abstract matches(raw: string, hash: string): boolean;
  abstract find(scope: TransactionScope, id: string): Promise<IntegrationState | null>;
  abstract list(
    scope: TransactionScope,
    page: IntegrationPage,
  ): Promise<readonly IntegrationState[]>;
  abstract mappings(
    scope: TransactionScope,
    id: string,
    page: IntegrationPage,
  ): Promise<readonly IntegrationMapping[]>;
  abstract mapping(
    scope: TransactionScope,
    id: string,
    mappingId: string,
  ): Promise<IntegrationMapping | null>;
  abstract subject(
    scope: TransactionScope,
    id: string,
    subject: string,
  ): Promise<IntegrationMapping | null>;
  abstract save(
    scope: TransactionScope,
    state: IntegrationState,
    expected: number | null,
  ): Promise<void>;
  abstract saveMapping(
    scope: TransactionScope,
    state: IntegrationMapping,
    expected: number | null,
  ): Promise<void>;
}
export type IntegrationTrustRequest = Readonly<{
  id: string;
  secret: string;
  subject: string;
  origin: string;
  purpose: 'cabinet' | 'dialog';
}>;
export type IntegrationTrust = Readonly<{
  integrationId: string;
  revision: number;
  mappingId: string;
  mappingRevision: number;
  userId: string;
  config: IntegrationConfig;
}>;
export abstract class IntegrationAdminFacade {
  abstract execute(
    scope: TransactionScope,
    proof: unknown,
    command: IntegrationCommand,
  ): Promise<unknown>;
  /** Restricts an independently admitted operation; never creates a principal or permission. */
  abstract resolve(
    scope: TransactionScope,
    input: IntegrationTrustRequest,
  ): Promise<IntegrationTrust>;
}

export type IntegrationChangeIntent = Readonly<{
  id: string;
  tenantId: string;
  integrationId: string;
  actorId: string;
  revision: number;
  targetKind?: 'session' | 'lineage' | 'external' | null;
  targetKey?: string | null;
}>;
export abstract class IntegrationChangesFacade {
  abstract pending(
    scope: TransactionScope,
    limit: number,
  ): Promise<readonly IntegrationChangeIntent[]>;
  abstract acknowledge(scope: TransactionScope, eventId: string): Promise<void>;
}
