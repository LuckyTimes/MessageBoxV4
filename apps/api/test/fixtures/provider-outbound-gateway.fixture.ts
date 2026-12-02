import { Module, type INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { controlledBackend, controlledOutboundState } from './provider-outbound-backend.fixture.js';
import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import {
  ConnectionsModule,
  ProviderOutboundRegistration,
  ProviderDispatchOwnerRegistration,
  ProviderDispatchFacade,
  ConnectionFacade,
  type DispatchReadbackRecord,
  type DispatchResult,
  type MessagingDispatchIssuer,
} from '#modules/connections';
import { LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import { recordFor, gatewayLocks, controlledBinding } from './provider-outbound-record.fixture.js';
export { gatewayLocks } from './provider-outbound-record.fixture.js';
import {
  openLocalAuthFixture,
  type LocalAuthFixture,
  type LocalAuthScenario,
} from './local-auth.js';

@Module({ imports: [ConnectionsModule] })
class OutboundFixtureModule {}

const { profile, connector, company } = controlledBinding;
export const outboundCapabilities = {
  qr_auth: null,
  resolve_phone: null,
  resolve_username: null,
  start_conversation: null,
  history: null,
  documents: true,
  delivery_receipts: false,
  read_receipts: false,
  max_document_bytes: 1024,
  max_text_chars: 4096,
  allowed_mime_types: ['audio/ogg'],
  outgoing: { text: true, document: true, voice: true },
};
export interface GatewayScenario {
  readonly actor: LocalAuthScenario;
  readonly record: DispatchReadbackRecord;
}
function environment(runtimeUrl: string, origin: string): () => void {
  const saved = {
    DATABASE_URL: process.env['DATABASE_URL'],
    MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS:
      process.env['MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS'],
  };
  process.env['DATABASE_URL'] = runtimeUrl;
  process.env['MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS'] = JSON.stringify([
    {
      provider: 'telegram',
      connectorId: connector,
      companyId: company,
      credentialRef: 'controlled-ref',
      profile,
      origin,
      serviceCredential: 'controlled-service',
    },
  ]);
  return () => {
    if (saved.DATABASE_URL === undefined) delete process.env['DATABASE_URL'];
    else process.env['DATABASE_URL'] = saved.DATABASE_URL;
    if (saved.MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS === undefined)
      delete process.env['MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS'];
    else
      process.env['MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS'] =
        saved.MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS;
  };
}
export class GatewayFixture {
  readonly state = controlledOutboundState();
  private readonly tenants: string[] = [];
  readonly runner: TransactionRunner;
  readonly gateway: ProviderDispatchFacade;
  readonly issuer: MessagingDispatchIssuer;
  constructor(
    readonly auth: LocalAuthFixture,
    readonly app: INestApplicationContext,
    private readonly server: Server,
    private readonly restore: () => void,
  ) {
    this.runner = app.get(TransactionRunner);
    this.gateway = app.get(ProviderDispatchFacade);
    this.issuer = app.get(ProviderDispatchOwnerRegistration).registerMessaging047();
    app.get(ProviderOutboundRegistration).register(controlledBackend(this.state));
  }
  async seed(): Promise<GatewayScenario> {
    const actor = await this.auth.seed();
    this.tenants.push(actor.tenantId);
    const accountId = randomUUID();
    await this.auth.database.admin.query(
      "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,resource_revision,config_version,account_generation,native_binding,native_connected,accept_messages_after) VALUES($1,$2,'telegram','Controlled outbound',true,false,1,1,1,$3,true,now())",
      [
        accountId,
        actor.tenantId,
        {
          connectorId: connector,
          companyId: company,
          nativeAccountId: accountId,
          credentialRef: 'controlled-ref',
          profile,
        },
      ],
    );
    await this.auth.database.admin.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,config_version,mode) VALUES($1,$2,$3,1,'inherit')",
      [randomUUID(), actor.tenantId, actor.actorId],
    );
    await this.auth.database.admin.query(
      'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
      [randomUUID(), actor.tenantId],
    );
    return { actor, record: recordFor(actor, accountId) };
  }
  async request(scenario: GatewayScenario, write = false): Promise<TransactionRequest> {
    const proof = await this.app.get(LocalAuthenticationFacade).verifyCookie(scenario.actor.cookie);
    return {
      admission: proof,
      operationId: randomUUID(),
      locks: gatewayLocks(scenario.record, write),
    };
  }
  async send(scenario: GatewayScenario): Promise<DispatchResult> {
    const request = await this.request(scenario);
    return this.runner.withSessionLocks(request, (handle) =>
      this.gateway.dispatch(
        request,
        handle,
        this.issuer.seal(handle, scenario.record),
        new AbortController().signal,
      ),
    );
  }
  async disable(scenario: GatewayScenario): Promise<void> {
    const request = await this.request(scenario);
    const tenantId = scenario.actor.tenantId;
    await this.runner.run(
      {
        ...request,
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'exclusive',
          },
          {
            rank: 20,
            namespace: 'connections-account',
            tenantId,
            resourceId: scenario.record.accountId,
            mode: 'exclusive',
          },
        ],
      },
      async (scope) => {
        await this.app
          .get(ConnectionFacade)
          .change(scope, request.admission, scenario.record.accountId, {
            kind: 'set_enabled',
            expectedVersion: 1,
            enabled: false,
          });
      },
    );
  }
  async close(): Promise<void> {
    try {
      await this.app.close();
      await new Promise<void>((resolve, reject) =>
        this.server.close((error) => {
          if (error) reject(error);
          else resolve();
        }),
      );
      for (const table of [
        'connections.stop_intents',
        'connections.accounts',
        'access.user_send_policies',
        'access.authority_revisions',
      ])
        await this.auth.database.admin.query(
          'DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
          [this.tenants],
        );
      const remaining = await this.auth.database.admin.query<{ count: number }>(
        'SELECT count(*)::int AS count FROM connections.accounts WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
      if (remaining.rows[0]?.count !== 0) throw new Error('Controlled outbound rows remain');
    } finally {
      this.restore();
      await this.auth.close();
    }
  }
}
export async function openGatewayFixture(): Promise<GatewayFixture> {
  const auth = await openLocalAuthFixture();
  let current: GatewayFixture | undefined;
  const server = createServer((request, response) => {
    if (
      request.method !== 'GET' ||
      !request.url?.endsWith('/capabilities') ||
      request.headers.authorization !== 'Bearer controlled-service'
    ) {
      response.writeHead(404);
      response.end();
      return;
    }
    if (current) current.state.capabilityReads++;
    response.setHeader('Content-Type', 'application/json');
    response.end(
      JSON.stringify({
        ...outboundCapabilities,
        outgoing: { ...outboundCapabilities.outgoing, text: current?.state.support ?? false },
      }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('Missing controlled connector address');
  const restore = environment(auth.database.runtimeUrl, 'http://127.0.0.1:' + String(address.port));
  try {
    const app = await NestFactory.createApplicationContext(OutboundFixtureModule, {
      logger: false,
      abortOnError: false,
    });
    current = new GatewayFixture(auth, app, server, restore);
    return current;
  } catch (error: unknown) {
    restore();
    await new Promise<void>((resolve) =>
      server.close(() => {
        resolve();
      }),
    );
    await auth.close();
    throw error;
  }
}
