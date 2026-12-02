import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { AccessReadFacade } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { AccessRecordIds } from '../../src/modules/access/application/groups-policy.js';
import { SendPolicy } from '../../src/modules/access/domain/groups-policy.js';
import { DrizzleGroupGrantsRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-group-grants.repository.js';
import { DrizzleGrantsStateRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-grants.repository.js';
import {
  canonicalContactDetailsId,
  type ContactDetailsSnapshot,
  type ContactResponsibility,
} from '../../src/modules/messaging/application/contact-details.js';
import { ReadContactDetailsOperation } from '../../src/modules/messaging/application/read-contact-details.operation.js';
import { PostgresContactDetailsReader } from '../../src/modules/messaging/infrastructure/persistence/contact-details.query.js';
import {
  openContactFacadeFixture,
  type ContactFacadeFixture,
  type CardScenario,
} from './contact-facade.js';

class DetailsRecordIds extends AccessRecordIds {
  next(): string {
    return randomUUID();
  }
}
type OptionalTable = 'messaging.dialog_commands' | 'messaging.change_intents';
type RelationObservation = Readonly<{ relation: string | null; count: number | null }>;
type DetailsCounts = Readonly<{
  subjects: number;
  contacts: number;
  conversations: number;
  responsibilities: number;
  commands: RelationObservation;
  intents: RelationObservation;
}>;
type ResponsibilitySeed = Readonly<{ groupId?: string; ownerUserId?: string; ended?: boolean }>;
type ConversationSeed = Readonly<{
  messenger?: 'telegram' | 'whatsapp' | 'max';
  kind?: 'direct' | 'group' | 'channel' | 'unknown';
  permitted?: boolean;
}>;
export class ContactDetailsFixture {
  private readonly tenants = new Set<string>();
  constructor(readonly cards: ContactFacadeFixture) {}
  reader(reads: AccessReadFacade = this.cards.access.services.read): PostgresContactDetailsReader {
    const services = this.cards.access.services;
    return new PostgresContactDetailsReader(services.runner, services.database, reads);
  }
  operation(): ReadContactDetailsOperation {
    const services = this.cards.access.services;
    return new ReadContactDetailsOperation(services.facade, services.read, this.reader());
  }
  async seed(role: 'manager' | 'tenant_admin' = 'manager'): Promise<CardScenario> {
    const scenario = await this.cards.seed(role);
    this.tenants.add(scenario.tenantId);
    return scenario;
  }
  read(scenario: CardScenario, target: string): Promise<ContactDetailsSnapshot | null> {
    const id = canonicalContactDetailsId(target);
    return this.cards.run(scenario, id, (scope, proof) =>
      this.operation().execute(scope, proof, id),
    );
  }
  async conversation(
    scenario: CardScenario,
    id: string,
    input: ConversationSeed = {},
  ): Promise<Readonly<{ id: string; accountId: string }>> {
    const conversationId = randomUUID();
    const accountId = randomUUID();
    await this.cards.access.database.admin.query(
      'INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7)',
      [
        conversationId,
        scenario.tenantId,
        id,
        accountId,
        'OpaquePeer-AbC',
        JSON.stringify({
          messenger: input.messenger ?? 'telegram',
          external_peer_id: 'SamePeer-AbC',
          username: null,
          phone: '+1',
          provider_secret: 'MUST_NOT_LEAK',
        }),
        input.kind ?? 'direct',
      ],
    );
    if (input.permitted) {
      await this.cards.access.database.admin.query(
        'INSERT INTO access.account_assignment_states(id,tenant_id,account_id) VALUES($1,$2,$3)',
        [randomUUID(), scenario.tenantId, accountId],
      );
      await this.cards.access.database.admin.query(
        'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) VALUES($1,$2,$3,$4)',
        [randomUUID(), scenario.tenantId, accountId, scenario.groupId],
      );
    }
    return { id: conversationId, accountId };
  }
  async responsibility(
    scenario: CardScenario,
    id: string,
    input: ResponsibilitySeed = {},
  ): Promise<Exclude<ContactResponsibility, null | Readonly<{ state: 'none' }>>> {
    const sessionId = randomUUID();
    const ownerUserId = input.ownerUserId ?? scenario.targetId;
    const groupId = input.groupId ?? scenario.groupId;
    await this.cards.access.database.admin.query(
      "INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id,started_at,ended_at,close_reason) VALUES($1,$2,$3,$4,$5,now(),CASE WHEN $6::boolean THEN now() ELSE NULL END,CASE WHEN $6::boolean THEN 'closed' ELSE NULL END)",
      [sessionId, scenario.tenantId, id, ownerUserId, groupId, input.ended ?? false],
    );
    return { state: 'active' as const, sessionId, ownerUserId, groupId };
  }
  async rawPhones(scenario: CardScenario, id: string): Promise<void> {
    await this.cards.access.database.admin.query(
      'UPDATE messaging.contacts SET phones=$1::jsonb WHERE tenant_id=$2 AND id=$3',
      ['[9223372036854775807,-9223372036854775808,{"empty":[]}]', scenario.tenantId, id],
    );
    await this.cards.access.database.admin.query(
      'UPDATE messaging.subjects SET version=9007199254740991,assignment_version=8,dialog_generation=9 WHERE tenant_id=$1 AND id=$2',
      [scenario.tenantId, id],
    );
  }
  async counts(scenario: CardScenario): Promise<DetailsCounts> {
    const result = await this.cards.access.database.admin.query<{
      subjects: number;
      contacts: number;
      conversations: number;
      responsibilities: number;
    }>(
      'SELECT (SELECT count(*)::int FROM messaging.subjects WHERE tenant_id=$1) AS subjects,(SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=$1) AS contacts,(SELECT count(*)::int FROM messaging.conversations WHERE tenant_id=$1) AS conversations,(SELECT count(*)::int FROM messaging.responsibilities WHERE tenant_id=$1) AS responsibilities',
      [scenario.tenantId],
    );
    const row = result.rows[0];
    if (!row) throw new DatabaseUnavailableError();
    return {
      ...row,
      commands: await this.observeRelation(scenario, 'messaging.dialog_commands'),
      intents: await this.observeRelation(scenario, 'messaging.change_intents'),
    };
  }
  private async observeRelation(
    scenario: CardScenario,
    table: OptionalTable,
  ): Promise<RelationObservation> {
    const admin = this.cards.access.database.admin;
    const result = await admin.query<{ relation: string | null }>(
      'SELECT to_regclass($1)::text AS relation',
      [table],
    );
    const row = result.rows[0];
    if (!row) throw new DatabaseUnavailableError();
    if (row.relation === null) return { relation: null, count: null };
    if (row.relation !== table) throw new DatabaseUnavailableError();
    const counted = await admin.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM ' + table + ' WHERE tenant_id=$1',
      [scenario.tenantId],
    );
    const count = counted.rows[0]?.count;
    if (count === undefined) throw new DatabaseUnavailableError();
    return { relation: row.relation, count };
  }
  private assertWriterScope(scope: TransactionScope, scenario: CardScenario, id: string): void {
    const runner = this.cards.access.services.runner;
    runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scenario.tenantId,
      resourceId: scenario.tenantId,
      mode: 'shared',
    });
    runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scenario.tenantId,
      resourceId: id,
      mode: 'exclusive',
    });
  }
  async writeSnapshot(scope: TransactionScope, scenario: CardScenario, id: string): Promise<void> {
    this.assertWriterScope(scope, scenario, id);
    const admin = this.cards.access.database.admin;
    await admin.query('BEGIN');
    try {
      this.assertWriterScope(scope, scenario, id);
      const subject = await admin.query(
        "UPDATE messaging.subjects SET display_name='New snapshot' WHERE tenant_id=$1 AND id=$2",
        [scenario.tenantId, id],
      );
      this.assertWriterScope(scope, scenario, id);
      const conversation = await admin.query(
        "UPDATE messaging.conversations SET kind='channel' WHERE tenant_id=$1 AND subject_id=$2",
        [scenario.tenantId, id],
      );
      this.assertWriterScope(scope, scenario, id);
      const responsibility = await admin.query(
        'UPDATE messaging.responsibilities SET owner_user_id=$3 WHERE tenant_id=$1 AND subject_id=$2 AND ended_at IS NULL',
        [scenario.tenantId, id, scenario.actorId],
      );
      this.assertWriterScope(scope, scenario, id);
      if (subject.rowCount !== 1 || conversation.rowCount !== 1 || responsibility.rowCount !== 1)
        throw new DatabaseUnavailableError();
      await admin.query('COMMIT');
      this.assertWriterScope(scope, scenario, id);
    } catch (error: unknown) {
      await admin.query('ROLLBACK');
      throw error;
    }
  }
  async revokeHistorical(scenario: CardScenario): Promise<void> {
    const services = this.cards.access.services;
    const ids = new DetailsRecordIds();
    const grants = new DrizzleGroupGrantsRepository(services.runner, services.database, ids);
    const state = new DrizzleGrantsStateRepository(services.runner, services.database, ids);
    await this.cards.access.run(scenario, 'exclusive', async (scope) => {
      const changed = await grants.stageUserGroups(scope, {
        userId: scenario.actorId,
        expectedVersion: 1,
        groupIds: [scenario.groupId],
        policy: SendPolicy.create({ mode: 'selected', accountIds: [] }, []),
      });
      if (!changed) throw new DatabaseUnavailableError();
      await state.finalizeAuthorityChange(scope, { expectedRevision: 1, eventId: randomUUID() });
    });
  }
  async waitForExclusiveAttempt(): Promise<void> {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const result = await this.cards.access.database.admin.query(
        "SELECT 1 FROM pg_stat_activity WHERE application_name=$1 AND query LIKE 'SELECT pg_try_advisory_xact_lock(%' LIMIT 1",
        [this.cards.access.applicationName],
      );
      if (result.rowCount === 1) return;
      await delay(5);
    }
    throw new DatabaseUnavailableError();
  }
  async close(): Promise<void> {
    await this.cards.access.database.admin.query(
      'DELETE FROM messaging.responsibilities WHERE tenant_id=ANY($1::uuid[])',
      [[...this.tenants]],
    );
    await this.cards.access.database.admin.query(
      'DELETE FROM access.change_intents WHERE tenant_id=ANY($1::uuid[])',
      [[...this.tenants]],
    );
    await this.cards.close();
  }
}
export async function openContactDetailsFixture(): Promise<ContactDetailsFixture> {
  return new ContactDetailsFixture(await openContactFacadeFixture());
}
