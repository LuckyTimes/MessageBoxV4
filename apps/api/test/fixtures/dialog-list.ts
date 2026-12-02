import { PostgresHistoryAccounts } from '../../src/modules/connections/infrastructure/history-accounts.adapter.js';
import { randomUUID } from 'node:crypto';
import { AccessReadFacade } from '#modules/access';
import { AppConfig } from '../../src/platform/config/app-config.js';
import type {
  DialogListQuery,
  DialogListResult,
} from '../../src/modules/messaging/application/dialog-list.js';
import { ListDialogsUseCase } from '../../src/modules/messaging/application/list-dialogs.use-case.js';
import { AccessRecordIds } from '../../src/modules/access/application/groups-policy.js';
import { CurrentGroupsCatalogFacade } from '../../src/modules/access/application/current-groups-catalog.facade.js';
import { DrizzleGroupCatalogRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-groups.repository.js';
import { ListDialogsOperation } from '../../src/modules/messaging/application/list-dialogs.operation.js';
import { PostgresDialogListReader } from '../../src/modules/messaging/infrastructure/dialog-list-adapter.js';
import { EncryptedListCursor } from '../../src/modules/messaging/infrastructure/list-cursor.adapter.js';
import { ContactDetailsFixture } from './contact-details.js';
import { openContactFacadeFixture, type CardScenario } from './contact-facade.js';

class DialogRecordIds extends AccessRecordIds {
  next(): string {
    return randomUUID();
  }
}
type MessageSeed = Readonly<{
  direction?: 'inbound' | 'outbound';
  hidden?: boolean;
  text?: string;
  occurredAt?: string;
  sessionId?: string;
  conversation?: Readonly<{ id: string; accountId: string }>;
}>;
export class DialogListFixture extends ContactDetailsFixture {
  private readonly dialogTenants: string[] = [];
  private readonly cursors = new EncryptedListCursor(
    new AppConfig({
      DATABASE_URL: 'postgresql://synthetic:synthetic@db/synthetic',
      LIST_CURSOR_KEY: Buffer.alloc(32, 34).toString('base64url'),
    }),
  );
  override async seed(role: 'manager' | 'tenant_admin' = 'manager'): Promise<CardScenario> {
    const scenario = await super.seed(role);
    this.dialogTenants.push(scenario.tenantId);
    return scenario;
  }
  async seedRole(role: 'manager' | 'supervisor' | 'tenant_admin' | 'owner'): Promise<CardScenario> {
    const scenario = await this.seed(role === 'owner' ? 'tenant_admin' : 'manager');
    // Initial fixture setup before the first admission, not a production role-change workflow.
    await this.cards.access.database.admin.query(
      'UPDATE identity.memberships SET role=$3,has_owner_grant=$4 WHERE tenant_id=$1 AND user_id=$2',
      [
        scenario.tenantId,
        scenario.actorId,
        role === 'owner' ? 'tenant_admin' : role,
        role === 'owner',
      ],
    );
    return scenario;
  }
  dialogReader(
    reads: AccessReadFacade = this.cards.access.services.read,
  ): PostgresDialogListReader {
    const services = this.cards.access.services;
    return new PostgresDialogListReader(
      services.runner,
      services.database,
      reads,
      new PostgresHistoryAccounts(services.runner, services.database),
    );
  }
  dialogOperation(): ListDialogsOperation {
    const services = this.cards.access.services;
    return new ListDialogsOperation(
      services.facade,
      services.read,
      this.dialogReader(),
      new CurrentGroupsCatalogFacade(
        services.facade,
        new DrizzleGroupCatalogRepository(services.runner, services.database),
        new DialogRecordIds(),
      ),
    );
  }
  async list(
    scenario: CardScenario,
    input: Partial<DialogListQuery> = {},
  ): Promise<DialogListResult> {
    const services = this.cards.access.services;
    const useCase = new ListDialogsUseCase(
      services.authentication,
      services.runner,
      this.dialogOperation(),
      this.cursors,
    );
    const query: DialogListQuery = { mode: 'all', groupIds: [], accountId: null, q: '', ...input };
    const proof = await services.authentication.verifyCookie(scenario.cookie);
    return useCase.execute(proof, query);
  }
  async message(
    scenario: CardScenario,
    subjectId: string,
    options: MessageSeed = {},
  ): Promise<Readonly<{ id: string; conversation: Readonly<{ id: string; accountId: string }> }>> {
    const conversation =
      options.conversation ?? (await this.conversation(scenario, subjectId, { permitted: true }));
    await this.ensureAccount(scenario, conversation.accountId);
    const groupId = options.hidden ? await this.cards.group(scenario, false) : scenario.groupId;
    const id = randomUUID();
    await this.cards.access.database.admin.query(
      'INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,history_group_id,session_id,direction,source,author,text,occurred_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12)',
      [
        id,
        scenario.tenantId,
        subjectId,
        conversation.id,
        conversation.accountId,
        groupId,
        options.sessionId ?? null,
        options.direction ?? 'inbound',
        'history',
        '{}',
        options.text ?? 'Visible preview',
        options.occurredAt ?? '2020-01-01T00:00:00.900000Z',
      ],
    );
    return { id, conversation };
  }
  private async ensureAccount(scenario: CardScenario, accountId: string): Promise<void> {
    // Finite initial fixture metadata; includes the original negative-epoch list case.
    await this.cards.access.database.admin.query(
      `INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,
        config_version,account_generation,accept_messages_after)
       SELECT account_id,tenant_id,identity->>'messenger','List fixture',true,false,0,0,
        '1900-01-01T00:00:00Z'::timestamptz
       FROM messaging.conversations WHERE tenant_id=$1 AND account_id=$2
       LIMIT 1 ON CONFLICT(id) DO NOTHING`,
      [scenario.tenantId, accountId],
    );
  }
  async receipt(
    scenario: CardScenario,
    sessionId: string,
    messageId: string,
    readerId: string,
  ): Promise<void> {
    await this.cards.access.database.admin.query(
      'INSERT INTO messaging.message_reads(id,tenant_id,session_id,message_id,reader_id) VALUES($1,$2,$3,$4,$5)',
      [randomUUID(), scenario.tenantId, sessionId, messageId, readerId],
    );
  }
  async epochName(scenario: CardScenario, id: string, name: string): Promise<void> {
    await this.cards.access.database.admin.query(
      'UPDATE messaging.subjects SET display_name=$3 WHERE tenant_id=$1 AND id=$2',
      [scenario.tenantId, id, name],
    );
  }
  async receiptCount(scenario: CardScenario): Promise<number> {
    const result = await this.cards.access.database.admin.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM messaging.message_reads WHERE tenant_id=$1',
      [scenario.tenantId],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing receipt count');
    return row.count;
  }
  override async close(): Promise<void> {
    const admin = this.cards.access.database.admin;
    await admin.query('DELETE FROM messaging.message_reads WHERE tenant_id=ANY($1::uuid[])', [
      this.dialogTenants,
    ]);
    await admin.query('DELETE FROM messaging.messages WHERE tenant_id=ANY($1::uuid[])', [
      this.dialogTenants,
    ]);
    await admin.query('DELETE FROM connections.accounts WHERE tenant_id=ANY($1::uuid[])', [
      this.dialogTenants,
    ]);
    await super.close();
  }
}
export async function openDialogListFixture(): Promise<DialogListFixture> {
  return new DialogListFixture(await openContactFacadeFixture());
}
