import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import {
  MessageBoxSessionStateResponse,
  MessageBoxSessionCommandResponse,
  MessageBoxOutgoingCommandResponse,
  MessageBoxUserGroupPolicyResponse,
  type MessageBoxOutgoingCommandRequest,
} from '@app/contracts';
import { openAccessFixture, type AccessFixture } from './access.js';
import type { PolicyScenario } from './user-group-policy.js';
import { outgoingNativePins as pins } from './outgoing-native-input-pins.js';
import { OutgoingNativeClient } from './outgoing-native-client.js';
import { OutgoingNativeSeed, type OutgoingPrincipals } from './outgoing-native-seed.js';
import { OutgoingNativeState } from './outgoing-native-state.js';
import { OutgoingNativeCleanup, type OutgoingOwnedIds } from './outgoing-native-cleanup.js';

export type OutgoingObservation = Readonly<{
  caseId: string;
  responseStatus: number;
  outcome?: MessageBoxOutgoingCommandResponse;
  counts?: Readonly<Record<string, string>>;
}>;
export class OutgoingNativeFixture {
  readonly client: OutgoingNativeClient;
  readonly seed: OutgoingNativeSeed;
  readonly state: OutgoingNativeState;
  readonly cleanup: OutgoingNativeCleanup;
  readonly observations: OutgoingObservation[] = [];
  private actors: OutgoingPrincipals | undefined;
  private foreign: Readonly<Record<string, unknown>> = {};
  private outputDirectory = new URL(
    '../../../../.cache/messagebox-v4/MB4-040/native/',
    import.meta.url,
  );
  useOutputDirectory(directory: URL): void {
    this.outputDirectory = directory;
  }
  constructor(
    readonly access: AccessFixture,
    private readonly before: Readonly<Record<string, string>>,
    entrypoint?: URL,
    private readonly collectPins = pins,
  ) {
    this.client = new OutgoingNativeClient(entrypoint);
    this.seed = new OutgoingNativeSeed(access, this.client);
    this.state = new OutgoingNativeState(access.database.admin);
    this.cleanup = new OutgoingNativeCleanup(access.database.admin);
  }
  get principals(): OutgoingPrincipals {
    if (!this.actors) throw new Error('Outgoing principals not initialized');
    return this.actors;
  }
  async initialize(): Promise<void> {
    this.foreign = await this.cleanup.snapshot(this.owned(), true);
    const runtimeUrl = this.access.database.runtimeUrl;
    if (!runtimeUrl) throw new Error('Outgoing runtime profile unavailable');
    await this.client.start(runtimeUrl);
    await this.seed.reserveBudget();
    this.actors = await this.seed.principals();
  }
  async current(actor: PolicyScenario, subjectId: string): Promise<MessageBoxSessionStateResponse> {
    const response = await this.client.get(actor, 'subjects/' + subjectId + '/session');
    if (response.status !== 200) throw new Error('Outgoing session state read denied');
    return MessageBoxSessionStateResponse.parse(await response.json());
  }
  async session(
    actor: PolicyScenario,
    subjectId: string,
    action: 'start' | 'takeover' | 'close',
    key = randomUUID(),
  ): Promise<Response> {
    const state = await this.current(actor, subjectId);
    return this.client.post(actor, 'subjects/' + subjectId + '/session-commands', {
      action,
      idempotency_key: key,
      expected_version: state.subject_version,
      expected_assignment_version: state.assignment_version,
      dialog_generation: state.dialog_generation,
      ...(state.responsibility?.state === 'active'
        ? { session_id: state.responsibility.session_id }
        : {}),
    });
  }
  async command(
    actor: PolicyScenario = this.principals.sender,
    accountIndex = 0,
  ): Promise<MessageBoxOutgoingCommandRequest> {
    const subject = await this.seed.subject(actor, accountIndex);
    const response = await this.session(actor, subject.id, 'start');
    if (response.status !== 200) throw new Error('Genuine outgoing session start failed');
    const state = MessageBoxSessionCommandResponse.parse(await response.json()).current;
    if (
      state.responsibility?.state !== 'active' ||
      state.responsibility.owner_user_id !== actor.actorId
    )
      throw new Error('Outgoing session does not belong to genuine actor');
    const route = this.seed.history.route(subject);
    return {
      subject_id: subject.id,
      account_id: route.accountId,
      conversation_id: route.id,
      session_id: state.responsibility.session_id,
      expected_version: state.subject_version,
      expected_assignment_version: state.assignment_version,
      dialog_generation: state.dialog_generation,
      idempotency_key: randomUUID(),
      text: 'Synthetic outgoing literal',
      attachment_ids: [],
    };
  }
  send(actor: PolicyScenario, command: MessageBoxOutgoingCommandRequest): Promise<Response> {
    return this.client.post(actor, 'messages', command);
  }
  async accept(
    actor: PolicyScenario,
    command: MessageBoxOutgoingCommandRequest,
  ): Promise<MessageBoxOutgoingCommandResponse> {
    const response = await this.send(actor, command);
    if (response.status !== 202)
      throw new Error('Outgoing command was not accepted: ' + String(response.status));
    return MessageBoxOutgoingCommandResponse.parse(await response.json());
  }
  async transfer(
    actor: PolicyScenario,
    command: MessageBoxOutgoingCommandRequest,
    targetGroupId: string,
    key = randomUUID(),
  ): Promise<Response> {
    const current = await this.current(actor, command.subject_id);
    return this.client.post(actor, 'subjects/' + command.subject_id + '/transfers', {
      idempotency_key: key,
      expected_version: current.subject_version,
      expected_assignment_version: current.assignment_version,
      dialog_generation: current.dialog_generation,
      target_group_id: targetGroupId,
    });
  }
  consent(
    actor: PolicyScenario,
    command: MessageBoxOutgoingCommandRequest,
    key = randomUUID(),
  ): Promise<Response> {
    return this.client.post(actor, 'subjects/' + command.subject_id + '/channel-consents', {
      idempotency_key: key,
      expected_assignment_version: command.expected_assignment_version,
      dialog_generation: command.dialog_generation,
      session_id: command.session_id,
      conversation_id: command.conversation_id,
      account_id: command.account_id,
    });
  }
  async groups(
    admin: PolicyScenario,
    userId: string,
    groupIds: readonly string[],
  ): Promise<Response> {
    return this.policy(admin, userId, 'groups', { groupIds });
  }
  async policy(
    admin: PolicyScenario,
    userId: string,
    kind: 'groups' | 'send-policy',
    value: unknown,
  ): Promise<Response> {
    const response = await this.client.get(admin, 'memberships/' + userId + '/group-policy');
    const current = MessageBoxUserGroupPolicyResponse.parse(await response.json());
    if (!value || typeof value !== 'object') throw new Error('Invalid fixture policy input');
    return fetch(this.client.base + '/api/v1/memberships/' + userId + '/' + kind, {
      method: 'PUT',
      headers: this.client.headers(admin),
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        ...value,
        expectedIdentityConfigVersion: current.identityConfigVersion,
        expectedAccessConfigVersion: current.accessConfigVersion,
      }),
    });
  }
  async restart(): Promise<void> {
    await this.client.close();
    const runtimeUrl = this.access.database.runtimeUrl;
    if (!runtimeUrl) throw new Error('Outgoing runtime profile unavailable');
    await this.client.start(runtimeUrl);
  }
  private owned(): OutgoingOwnedIds {
    return {
      tenants: this.access.trackedTenantIds,
      bootstraps: [...this.seed.hashes],
      loginBuckets: [
        ...new Set(
          this.client.events
            .filter((e) => e.type === 'login-bucket')
            .flatMap((e) => (e.digest ? [e.digest] : [])),
        ),
      ],
    };
  }
  async close(): Promise<void> {
    const failures: unknown[] = [];
    const attempt = async (work: () => Promise<unknown>): Promise<void> => {
      try {
        await work();
      } catch (error: unknown) {
        this.cleanup.record('cleanup', error);
        failures.push(error);
      }
    };
    await attempt(() => this.client.close());
    const ids = this.owned();
    let cleanup: unknown;
    await attempt(async () => {
      cleanup = await this.cleanup.remove(ids);
    });
    await attempt(() => this.cleanup.assertForeign(this.foreign, ids));
    await attempt(() => this.access.close());
    const after = await this.collectPins();
    const drift = Object.keys(this.before).filter((path) => this.before[path] !== after[path]);
    const directory = this.outputDirectory;
    await mkdir(directory, { recursive: true });
    await writeFile(
      new URL(randomUUID() + '.json', directory),
      JSON.stringify(
        {
          before: this.before,
          after,
          drift,
          observations: this.observations,
          events: this.client.events,
          cleanup,
          cleanupFailures: failures.length,
          diagnostics: this.cleanup.failures,
          foreignComparison: this.cleanup.foreignComparison,
          seedPhase: this.seed.phase,
          candidateUserIds: this.seed.candidateUserIds,
          exits: this.client.exits,
          bootstrapAllocations: this.seed.hashes.size,
          ownTenantIds: ids.tenants,
        },
        null,
        2,
      ) + '\n',
      { flag: 'wx' },
    );
    if (drift.length || failures.length)
      throw new AggregateError(failures, 'Outgoing fixture cleanup/closure failed');
  }
}
export async function openOutgoingNativeFixture(
  entrypoint?: URL,
  snapshot = pins,
  outputDirectory?: URL,
): Promise<OutgoingNativeFixture> {
  const before = await snapshot();
  const fixture = new OutgoingNativeFixture(
    await openAccessFixture(),
    before,
    entrypoint,
    snapshot,
  );
  if (outputDirectory) fixture.useOutputDirectory(outputDirectory);
  try {
    await fixture.initialize();
    return fixture;
  } catch (error: unknown) {
    fixture.cleanup.record('initialize:' + fixture.seed.phase, error);
    try {
      await fixture.close();
    } catch (cleanup: unknown) {
      throw fixture.cleanup.safeFailure(error, cleanup);
    }
    throw fixture.cleanup.safeFailure(error);
  }
}
