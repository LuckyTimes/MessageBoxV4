import { CallSessions } from '../../src/modules/calls/application/call-iframe-context.js';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { Module, VersioningType, type INestApplication } from '@nestjs/common';
import { NestFactory, HttpAdapterHost } from '@nestjs/core';
import { CallControl } from '../../src/modules/calls/application/call-control.js';
import { CallQuery } from '../../src/modules/calls/application/call-query.js';
import {
  CallAuthority,
  CallProvider,
  CallMediaReadiness,
  CallClock,
  type CallCommand,
  type CurrentCallAuthority,
  type CallProviderContext,
  type CallProviderObservation,
} from '../../src/modules/calls/application/call-control-ports.js';
import {
  CallDeniedError,
  type CallRecord,
  type CallOwner,
  type CallEvidence,
  type CallTransition,
} from '../../src/modules/calls/domain/call-control.js';
import { PostgresCallStore } from '../../src/modules/calls/infrastructure/call-control-adapter.js';
import { CallControlController } from '../../src/modules/calls/presentation/call-control.controller.js';
import { DomainExceptionFilter } from '../../src/platform/http/errors.js';
import {
  LocalMutationSessionFacade,
  type LocalMutationHeaders,
} from '../../src/modules/identity/index.js';
import type { TransactionScope } from '../../src/platform/database/transaction-scope.js';
import { openDatabaseFixture, mintTestAdmission, type DatabaseFixture } from './database.js';

class FixtureMutations extends LocalMutationSessionFacade {
  readonly binding = { tenantId: randomUUID(), actorId: randomUUID() };
  readonly admission = mintTestAdmission(this.binding);
  active = true;
  prepare(headers: LocalMutationHeaders): Promise<object> {
    if (headers.cookie !== 'call-fixture' || headers.authorization !== undefined || !this.active)
      throw new CallDeniedError();
    return Promise.resolve(this.admission);
  }
  resolve(): typeof this.binding {
    return this.binding;
  }
  proof(): object {
    return this.admission;
  }
  revalidate(): Promise<void> {
    if (!this.active) throw new CallDeniedError();
    return Promise.resolve();
  }
  finish(): void {
    return;
  }
}
class FixtureAuthority extends CallAuthority {
  constructor(private readonly mutations: FixtureMutations) {
    super();
  }
  revision = 'one';
  provider: CallRecord['provider'] = 'whatsapp';
  require(
    _scope: TransactionScope,
    _proof: unknown,
    input: Readonly<{
      command: CallCommand;
      loginSessionHash: string;
    }>,
  ): Promise<CurrentCallAuthority> {
    const command = input.command;
    return Promise.resolve({
      provider: this.provider,
      owner: {
        ...this.mutations.binding,
        authKind: 'local_cookie',
        loginSessionHash: input.loginSessionHash,
        clientInstanceId: command.client_instance_id,
        authorityStamp: this.revision,
        sessionId: command.session_id,
        assignmentVersion: command.expected_assignment_version,
        dialogGeneration: command.dialog_generation,
        accountGeneration: 1,
      },
    });
  }
}
class FixtureProvider extends CallProvider {
  effects: string[] = [];
  support: boolean | null = true;
  connected = true;
  chatKind: CallProviderObservation['chatKind'] = 'direct';
  timeout = false;
  incomingCall: { providerCallId: string; sequence: number } | undefined;
  completion: (() => void) | undefined;
  reconciles = 0;

  observe(context: CallProviderContext): Promise<CallProviderObservation> {
    return Promise.resolve({
      context,
      chatKind: this.chatKind,
      support: this.support,
      connected: this.connected,
      ...(this.incomingCall ? { incomingCall: this.incomingCall } : {}),
    });
  }
  control(
    input: Readonly<{
      record: CallRecord;
      effect: NonNullable<CallTransition['effect']>;
      effectId: string;
    }>,
  ): Promise<CallEvidence> {
    this.effects.push(input.effectId);
    this.completion?.();
    if (this.timeout) return Promise.reject(new Error('synthetic accepted-then-timeout'));
    return Promise.resolve({
      callId: input.record.id,
      effectId: input.effectId,
      leaseGeneration: input.record.leaseGeneration,
      accountGeneration: input.record.owner.accountGeneration,
      providerCallId: input.record.providerCallId ?? randomUUID(),
      sequence: input.record.lastEvidenceSequence + 1,
      state: input.effect === 'hangup' || input.effect === 'reject' ? 'ended' : 'active',
    });
  }
  reconcile(record: CallRecord): Promise<CallEvidence> {
    this.reconciles++;
    return Promise.resolve({
      callId: record.id,
      effectId: record.pendingEffectId ?? '',
      leaseGeneration: record.leaseGeneration,
      accountGeneration: record.owner.accountGeneration,
      providerCallId: record.providerCallId ?? randomUUID(),
      sequence: record.lastEvidenceSequence + 1,
      state: 'active',
    });
  }
}
class FixtureMedia extends CallMediaReadiness {
  ready = true;
  require(_record: CallRecord, _owner: CallOwner): Promise<boolean> {
    return Promise.resolve(this.ready);
  }
}
class FixtureClock extends CallClock {
  time = Date.now();
  now(): number {
    return this.time;
  }
}
export class CallHttpFixture {
  readonly mutations = new FixtureMutations();
  readonly authority = new FixtureAuthority(this.mutations);
  readonly provider = new FixtureProvider();
  readonly media = new FixtureMedia();
  readonly clock = new FixtureClock();
  private app: INestApplication | undefined;
  private base = '';
  constructor(readonly database: DatabaseFixture) {}
  async start(): Promise<void> {
    await writeFile(
      '.cache/messagebox-v4/mb4-063/runtime-tenant.json',
      JSON.stringify({ synthetic: true, ...this.mutations.binding }),
    );
    const dependencies = {
      ports: {
        authority: this.authority,
        provider: this.provider,
        media: this.media,
        store: new PostgresCallStore(this.database.runner, this.database.database),
        clock: this.clock,
      },
    };
    const sessions = new CallSessions(this.mutations);
    const control = new CallControl(sessions, this.database.runner, dependencies);
    const query = new CallQuery(sessions, this.database.runner, dependencies);
    @Module({
      controllers: [CallControlController],
      providers: [
        { provide: CallControl, useValue: control },
        { provide: CallQuery, useValue: query },
      ],
    })
    class FixtureModule {}
    this.app = await NestFactory.create(FixtureModule, { logger: false });
    this.app.setGlobalPrefix('api');
    this.app.enableVersioning({ type: VersioningType.URI });
    this.app.useGlobalFilters(new DomainExceptionFilter(this.app.get(HttpAdapterHost)));
    await this.app.listen(0, '127.0.0.1');
    this.base = await this.app.getUrl();
  }
  command(extra: Partial<CallCommand> = {}): CallCommand {
    return {
      action: 'prepare',
      direction: 'outgoing',
      subject_id: randomUUID(),
      account_id: randomUUID(),
      conversation_id: randomUUID(),
      session_id: randomUUID(),
      client_instance_id: randomUUID(),
      expected_assignment_version: 1,
      dialog_generation: 7,
      expected_revision: 0,
      idempotency_key: randomUUID(),
      muted: false,
      ...extra,
    };
  }
  post(body: unknown, suffix = '', cookie = 'call-fixture'): Promise<Response> {
    return fetch(this.base + '/api/v1/calls/control' + suffix, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  }
  async close(): Promise<void> {
    await this.app?.close();
    await this.database.admin.query('DELETE FROM calls.control_commands WHERE tenant_id=$1', [
      this.mutations.binding.tenantId,
    ]);
    await this.database.admin.query('DELETE FROM calls.live_calls WHERE tenant_id=$1', [
      this.mutations.binding.tenantId,
    ]);
    await this.database.close();
  }
}
export async function openCallHttpFixture(): Promise<CallHttpFixture> {
  const fixture = new CallHttpFixture(await openDatabaseFixture('generated'));
  try {
    await fixture.start();
    return fixture;
  } catch (error) {
    await fixture.close();
    throw error;
  }
}
