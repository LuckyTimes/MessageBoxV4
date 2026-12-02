import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  type InboundServiceProof,
  type InboundServicePrincipal,
  type InboundOrigin,
  type InboundSourceSnapshot,
  type NativeInboundSource,
  type NativeInboundSourceIssuer,
  ProviderInboundSourceRegistration,
  ProviderInboundSourceFacade,
} from '#modules/connections';
import { CurrentInboundAccounts } from '../../src/modules/connections/infrastructure/provider-inbound-accounts.js';
import type { GatewayFixture, GatewayScenario } from './provider-outbound-gateway.fixture.js';

export class ControlledNativeSource implements NativeInboundSource {
  private issuer: NativeInboundSourceIssuer | undefined;
  private readonly references = new WeakMap<object, InboundSourceSnapshot>();
  stopped = false;
  reads = 0;
  stopAtRead = Infinity;
  bindIssuer(issuer: NativeInboundSourceIssuer): void {
    if (this.issuer) throw new Error('Duplicate controlled source issuer');
    this.issuer = issuer;
  }
  privateIssuer(): NativeInboundSourceIssuer {
    if (!this.issuer) throw new Error('Controlled source not registered');
    return this.issuer;
  }
  reference(origin: InboundOrigin): object {
    const reference = Object.freeze({});
    this.references.set(
      reference,
      Object.freeze({
        purpose: 'native_account_inbound',
        origin,
        runtimeEpoch: 'controlled-epoch:1',
        expiresAt: '2099-01-01T00:00:00Z',
      }),
    );
    return reference;
  }
  change(reference: object, change: Partial<InboundSourceSnapshot>): void {
    const state = this.references.get(reference);
    if (!state) throw new Error('Unknown controlled reference');
    this.references.set(reference, Object.freeze({ ...state, ...change }));
  }
  resolve(reference: object): InboundSourceSnapshot {
    const state = this.references.get(reference);
    if (!state || this.stopped) throw new Error('Controlled reference unavailable');
    return state;
  }
  requireCurrent(_scope: TransactionScope, reference: object): Promise<InboundSourceSnapshot> {
    this.reads++;
    const state = this.references.get(reference);
    if (this.stopped || this.reads >= this.stopAtRead || !state)
      return Promise.reject(new Error('Controlled native source revoked/stopped/foreign'));
    return Promise.resolve(state);
  }
}
export class SourceHarness {
  readonly source = new ControlledNativeSource();
  readonly other = new ControlledNativeSource();
  readonly facade: ProviderInboundSourceFacade;
  constructor(readonly gateway: GatewayFixture) {
    this.facade = gateway.app.get(ProviderInboundSourceFacade);
    const registration = gateway.app.get(ProviderInboundSourceRegistration);
    registration.register('controlled-native-source', this.source);
    registration.register('other-native-source', this.other);
  }
  async origin(scenario: GatewayScenario): Promise<InboundOrigin> {
    return this.gateway.runner.run(
      await this.gateway.request(scenario),
      async (scope) =>
        (
          await this.gateway.app
            .get(CurrentInboundAccounts)
            .capture(scope, scenario.record.accountId)
        ).origin,
    );
  }
  async issue(scenario: GatewayScenario, reference: object): Promise<InboundServiceProof> {
    return this.gateway.runner.run(await this.gateway.request(scenario), (scope) =>
      this.source.privateIssuer().issue(scope, reference),
    );
  }
  async current(scenario: GatewayScenario, proof: unknown): Promise<InboundServicePrincipal> {
    return this.gateway.runner.run(await this.gateway.request(scenario), (scope) =>
      this.facade.revalidate(scope, proof),
    );
  }
}
