import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CabinetDenied, type CabinetLocalAuthority } from '../domain/cabinet-sso.js';
import {
  CabinetLocalRegistration,
  CabinetAssertionVerifier,
  type CabinetLocalProducer,
} from './cabinet-sso.port.js';
@Injectable()
export class CabinetRuntime extends CabinetLocalRegistration {
  private producer: CabinetLocalProducer | undefined;
  constructor(readonly verifier: CabinetAssertionVerifier) {
    super();
  }
  register(producer: CabinetLocalProducer): void {
    if (this.producer) throw new CabinetDenied();
    this.producer = producer;
  }
  current(scope: TransactionScope, userId: string): Promise<CabinetLocalAuthority> {
    if (!this.producer) throw new CabinetDenied();
    return this.producer.current(scope, userId);
  }
}
