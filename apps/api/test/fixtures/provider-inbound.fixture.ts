import { randomUUID } from 'node:crypto';
import {
  ConnectionFacade,
  HistoryAccountsFacade,
  type InboundPolling,
  ProviderInboundFacade,
  ProviderInboundRegistration,
  type InboundBatch,
  type InboundAcknowledgement,
  type InboxCommittedReadback,
  type MessagingInboxIssuer,
  type InboundOrigin,
  type NativeInboundPage,
} from '#modules/connections';
import type { GatewayFixture, GatewayScenario } from './provider-outbound-gateway.fixture.js';
import { fingerprint } from '../../src/modules/connections/infrastructure/provider-inbound-validation.js';
export function controlledPage(origin: InboundOrigin): NativeInboundPage {
  return {
    next_cursor: 'opaque:90071992547409930001',
    has_more: false,
    items: [
      {
        schema_version: '1',
        event_id: 'native:event:0009007199254740993',
        account_id: origin.nativeAccountId,
        occurred_at: '2026-11-16T10:00:00Z',
        kind: 'message',
        payload: {
          external_conversation_id: '-90071992547409930001',
          external_message_id: '00090071992547409930002',
          identity: {
            messenger: 'telegram',
            external_peer_id: '00090071992547409930003',
            username: null,
            phone: null,
          },
          direction: 'inbound',
          source: 'live',
          occurred_at: '2026-11-16T10:00:00Z',
          text: 'literal text',
          unsupported_type: null,
          idempotency_key: null,
          documents: [
            {
              media_id: 'opaque-media',
              name: 'voice.ogg',
              size: 0,
              mime_type: 'audio/ogg',
              kind: 'voice',
              state: 'pending',
            },
          ],
        },
      },
    ],
  };
}
function emptyCursor(): string | null {
  return null;
}
export class InboundHarness {
  readonly facade: ProviderInboundFacade;
  readonly issuer: MessagingInboxIssuer;
  readonly state = {
    polls: 0,
    acks: 0,
    invalid: false,
    advancedAck: false,
    seenCursor: emptyCursor(),
  };
  constructor(readonly gateway: GatewayFixture) {
    this.facade = gateway.app.get(ProviderInboundFacade);
    const registration = gateway.app.get(ProviderInboundRegistration);
    this.issuer = registration.registerMessaging048();
    registration.register({
      provider: 'telegram',
      poll: (origin, cursor) => {
        this.state.polls++;
        this.state.seenCursor = cursor;
        const page = controlledPage(origin);
        return Promise.resolve(
          this.state.invalid ? { ...page, items: [{ schema_version: '2' }] } : page,
        );
      },
      acknowledge: (_origin, cursor) => {
        this.state.acks++;
        return Promise.resolve({
          acknowledged_cursor: this.state.advancedAck ? 'opaque:later' : cursor,
        });
      },
    });
  }
  async poll(
    scenario: GatewayScenario,
    signal = new AbortController().signal,
  ): Promise<InboundBatch> {
    return this.facade.poll(
      await this.gateway.request(scenario),
      await this.admit(scenario),
      null,
      signal,
    );
  }
  async admit(scenario: GatewayScenario): Promise<InboundPolling> {
    const request = await this.gateway.request(scenario);
    return this.gateway.runner.run(request, async (scope) => {
      const id = scenario.record.accountId;
      const account = await this.gateway.app.get(ConnectionFacade).findCurrent(scope, id);
      const history = (
        await this.gateway.app.get(HistoryAccountsFacade).read(scope, { accountIds: [id] })
      )[0];
      if (
        !account?.nativeBinding ||
        !history?.nativeIdentityFingerprint ||
        !history.effectiveCutoff
      )
        throw new Error('No controlled current origin');
      const native = account.nativeBinding;
      const origin: InboundOrigin = {
        tenantId: account.tenantId,
        accountId: id,
        provider: account.provider,
        connectorId: native.connectorId,
        companyId: native.companyId,
        nativeAccountId: native.nativeAccountId,
        profile: native.profile,
        nativeIdentityFingerprint: history.nativeIdentityFingerprint,
        accountGeneration: account.accountGeneration,
        configVersion: account.configVersion,
        resourceRevision: account.resourceRevision,
        effectiveCutoff: history.effectiveCutoff,
      };
      return this.issuer.authorizePoll(scope, {
        origin,
        claimId: randomUUID(),
        claimRevision: 1,
        leaseExpiresAt: '2099-01-01T00:00:00Z',
      });
    });
  }
  readback(batch: InboundBatch): InboxCommittedReadback {
    const view = this.facade.describe(batch);
    return {
      batchFingerprint: view.fingerprint,
      checkpointId: randomUUID(),
      checkpointCursor: view.page.next_cursor,
      claimId: view.claimId,
      claimRevision: view.claimRevision,
      leaseExpiresAt: '2099-01-01T00:00:00Z',
      rows: view.page.items.map((event) => ({
        eventId: event.event_id,
        envelopeFingerprint: fingerprint(event),
        inboxId: randomUUID(),
        disposition: 'persisted',
        media: [{ mediaId: 'opaque-media', durableJobId: randomUUID() }],
      })),
    };
  }
  async authorize(
    scenario: GatewayScenario,
    batch: InboundBatch,
    rows = this.readback(batch),
  ): Promise<InboundAcknowledgement> {
    const request = await this.gateway.request(scenario);
    return this.gateway.runner.run(request, (scope) =>
      Promise.resolve(this.issuer.authorizeAcknowledgement(scope, batch, rows)),
    );
  }
  async acknowledge(
    scenario: GatewayScenario,
    authorization: InboundAcknowledgement,
  ): Promise<import('#modules/connections').InboundAckResult> {
    return this.facade.acknowledge(
      await this.gateway.request(scenario),
      authorization,
      new AbortController().signal,
    );
  }
}
