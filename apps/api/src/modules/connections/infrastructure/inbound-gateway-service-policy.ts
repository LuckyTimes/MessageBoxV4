import { Injectable } from '@nestjs/common';
import { NativeInboundServiceFacade, type NativeInboundServiceOperation } from '#modules/access';
import { NativeAccountServiceAdmission } from '#platform/database/native-account-service';
import type { TransactionScope } from '#platform/database/transaction-scope';
@Injectable()
export class InboundGatewayServicePolicy {
  constructor(
    private readonly admission: NativeAccountServiceAdmission,
    private readonly access: NativeInboundServiceFacade,
  ) {}
  async guard(
    scope: TransactionScope,
    proof: unknown,
    operation: NativeInboundServiceOperation,
  ): Promise<() => Promise<void>> {
    if (!this.admission.owns(proof)) return () => Promise.resolve();
    const request = { operation, target: this.admission.resolve(proof) };
    const permission = await this.access.authorize(scope, proof, request);
    return async () => {
      await this.access.revalidate(scope, permission, request);
    };
  }
}
