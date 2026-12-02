import { VersioningType, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NativeInboundPage, InboundOrigin } from '#modules/connections';
import { ProviderInboundRegistration } from '#modules/connections';
import { InboundRuntimeRegistrationFacade } from '#modules/messaging';
import { DomainExceptionFilter } from '#platform/http/errors';
import { AppModule } from '../../src/app.module.js';
import { CurrentInboundAccounts } from '../../src/modules/connections/infrastructure/provider-inbound-accounts.js';
import { ControlledNativeSource } from './provider-inbound-source.fixture.js';
import {
  openGatewayFixture,
  type GatewayFixture,
  type GatewayScenario,
} from './provider-outbound-gateway.fixture.js';
import { controlledPage } from './provider-inbound.fixture.js';
export class InboundHttpFixture {
  readonly source = new ControlledNativeSource();
  readonly state: {
    page: unknown;
    acks: number;
    polls: number;
    cursor: string | null;
    unknownAck: boolean;
    beforeAck: (() => Promise<void>) | null;
  } = { page: null, acks: 0, polls: 0, cursor: null, unknownAck: false, beforeAck: null };
  readonly tenants: string[] = [];
  private readonly credentials = new Map<string, object>();
  private url = '';
  constructor(
    readonly gateway: GatewayFixture,
    readonly app: INestApplication,
  ) {}
  async start(): Promise<void> {
    for (const provider of ['telegram', 'whatsapp', 'max'] as const)
      this.app.get(ProviderInboundRegistration).register({
        provider,
        poll: (_origin, cursor) => {
          this.state.polls++;
          this.state.cursor = cursor;
          return Promise.resolve(this.state.page);
        },
        acknowledge: async (_origin, cursor) => {
          await this.state.beforeAck?.();
          this.state.acks++;
          if (this.state.unknownAck) throw new Error('controlled lost ACK response');
          return { acknowledged_cursor: cursor };
        },
      });
    this.app.useGlobalFilters(this.app.get(DomainExceptionFilter));
    this.app.setGlobalPrefix('api');
    this.app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    await this.app.listen(0, '127.0.0.1');
    this.url = await this.app.getUrl();
  }
  async seed(
    cutoff?: string,
    provider: InboundOrigin['provider'] = 'telegram',
  ): Promise<
    Readonly<{
      scenario: GatewayScenario;
      origin: InboundOrigin;
      page: NativeInboundPage;
      credential: string;
    }>
  > {
    const scenario = await this.gateway.seed();
    this.tenants.push(scenario.actor.tenantId);
    if (provider !== 'telegram')
      await this.gateway.auth.database.admin.query(
        'UPDATE connections.accounts SET provider=$1 WHERE tenant_id=$2 AND id=$3',
        [provider, scenario.actor.tenantId, scenario.record.accountId],
      );
    if (cutoff)
      await this.gateway.auth.database.admin.query(
        'UPDATE connections.accounts SET accept_messages_after=$1 WHERE tenant_id=$2 AND id=$3',
        [cutoff, scenario.actor.tenantId, scenario.record.accountId],
      );
    const origin = await this.gateway.runner.run(
      await this.gateway.request(scenario),
      async (scope) =>
        (
          await this.gateway.app
            .get(CurrentInboundAccounts)
            .capture(scope, scenario.record.accountId)
        ).origin,
    );
    // One registered source routes all privately recorded controlled native references.
    this.remember(origin);
    const page = controlledPage(origin);
    const items = page.items.map((e) =>
      e.kind === 'message'
        ? {
            ...e,
            occurred_at: '2090-01-01T00:00:00Z',
            payload: {
              ...e.payload,
              identity: { ...e.payload.identity, messenger: origin.provider },
              occurred_at: '2090-01-01T00:00:00Z',
              conversation_kind: 'direct' as const,
            },
          }
        : e,
    );
    return { scenario, origin, page: { ...page, items }, credential: '' };
  }
  private remember(origin: InboundOrigin): void {
    this.credentials.set(origin.tenantId, this.source.reference(origin));
  }
  register(reference: object): string {
    return this.app
      .get(InboundRuntimeRegistrationFacade)
      .register({ sourceId: '048-controlled-source', source: this.source, reference });
  }
  reference(tenantId: string): object {
    const reference = this.credentials.get(tenantId);
    if (!reference) throw new Error('Missing controlled reference');
    return reference;
  }
  async http(
    credential: string,
    body: unknown = {},
  ): Promise<Readonly<{ status: number; body: unknown }>> {
    const response = await fetch(this.url + '/api/v1/service/inbound/poll', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + credential },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }
  async close(): Promise<void> {
    await this.app.close();
    for (const table of [
      'media.attachments',
      'messaging.provider_read_watermarks',
      'messaging.provider_read_boundaries',
      'messaging.inbound_inbox',
      'messaging.inbound_streams',
      'messaging.change_intents',
      'messaging.provider_read_change_intents',
      'messaging.messages',
      'messaging.responsibilities',
      'messaging.conversations',
      'messaging.contacts',
      'messaging.subjects',
    ]) {
      await this.gateway.auth.database.admin.query(
        'DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
    }
    await this.gateway.close();
  }
}
export async function openInboundHttpFixture(): Promise<InboundHttpFixture> {
  const gateway = await openGatewayFixture();
  try {
    const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
    const fixture = new InboundHttpFixture(gateway, app);
    await fixture.start();
    return fixture;
  } catch (error) {
    await gateway.close();
    throw error;
  }
}
