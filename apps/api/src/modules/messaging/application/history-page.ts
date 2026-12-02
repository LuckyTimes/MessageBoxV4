import { Injectable } from '@nestjs/common';
import type { MessageBoxHistoryResponse, MessageBoxHistoryEntry } from '@app/contracts';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import {
  selectHistoryPage,
  type HistoryContinuation,
  type HistoryPageSelection,
  type HistoryOrderKey,
} from '../domain/history.js';
import {
  HistoryCursorCodec,
  HistoryContextFactory,
  HistoryResourceUnavailableError,
  HistoryCallHistoryUnavailableError,
  type HistoryAccountFacts,
  type HistoryCursorContext,
  type HistoryReadQuery,
  type HistoryReadCheckpointFacts,
} from './history.js';
import {
  HistoryRepository,
  type HistoryMessageFact,
  type HistoryServiceFact,
  type HistorySubjectSnapshot,
  type HistoryCutoffAccount,
  type HistoryMessageQuery,
} from './history-repository.js';
import { HistoryOwners } from './history-owners.js';
import { serializeHistoryFact } from './history-serialization.js';

type HistoryFact = HistoryMessageFact | HistoryServiceFact;
interface HistoryFactsInput {
  readonly plan: object;
  readonly query: HistoryReadQuery;
  readonly selection: HistoryPageSelection;
  readonly accounts: readonly HistoryCutoffAccount[];
}
function continuation(selection: HistoryPageSelection): HistoryContinuation {
  return selection.continuation ?? { message: null, event: null, floor: null };
}
function selectedCutoffs(
  accounts: readonly HistoryAccountFacts[],
  messenger: HistoryReadQuery['messenger'],
): readonly HistoryCutoffAccount[] {
  return accounts
    .filter((account) => messenger === null || account.provider === messenger)
    .map((account) => {
      if (account.effectiveCutoff === null) throw new DatabaseUnavailableError();
      return Object.freeze({
        accountId: account.accountId,
        effectiveCutoff: account.effectiveCutoff,
      });
    });
}
function eventWindow(
  messages: readonly HistoryMessageFact[],
  selection: HistoryPageSelection,
): Readonly<{ floor: HistoryOrderKey | null; eventFloor: HistoryOrderKey | null }> {
  const state = continuation(selection);
  const newer = selection.direction === 'newer';
  const displayed = messages.slice(0, 50);
  const oldest = newer ? displayed[0] : displayed[displayed.length - 1];
  const floor = newer ? state.floor : (oldest?.orderKey ?? state.floor);
  const eventFloor = selection.direction === 'older' && messages.length <= 50 ? null : floor;
  return { floor, eventFloor };
}
function oldestServiceBoundary(
  events: readonly HistoryServiceFact[],
  selection: HistoryPageSelection,
  floor: HistoryOrderKey | null,
): HistoryOrderKey | null {
  const displayed = events.slice(0, 50);
  const oldest = selection.direction === 'newer' ? displayed[0] : displayed[displayed.length - 1];
  return oldest?.orderKey ?? continuation(selection).event ?? floor;
}

@Injectable()
export class HistoryPage {
  constructor(
    private readonly repository: HistoryRepository,
    private readonly owners: HistoryOwners,
    private readonly cursors: HistoryCursorCodec,
    private readonly contexts: HistoryContextFactory,
  ) {}

  async subject(
    scope: TransactionScope,
    plan: unknown,
    subjectId: string,
  ): Promise<HistorySubjectSnapshot> {
    const subject = await this.repository.subject(scope, plan, subjectId);
    if (subject === null) throw new HistoryResourceUnavailableError();
    return subject;
  }

  async execute(
    scope: TransactionScope,
    authorization: object,
    query: HistoryReadQuery,
  ): Promise<MessageBoxHistoryResponse> {
    const authority = await this.owners.authority(scope, authorization);
    const accounts = await this.owners.accounts(
      scope,
      authorization,
      authority.subject.conversationAccountIds,
    );
    const context = this.cursorContext(authority, accounts, query);
    this.cursors.assertAvailable();
    const selection: HistoryPageSelection = {
      continuation: query.cursor === null ? null : this.cursors.decode(context, query.cursor),
      direction: query.direction,
    };
    if (query.includeCalls) throw new HistoryCallHistoryUnavailableError();
    const facts = await this.facts(scope, authorization, {
      plan: authority.plan,
      query,
      selection,
      accounts: selectedCutoffs(accounts, query.messenger),
    });
    const page = selectHistoryPage(facts, selection);
    const items = await this.present(scope, authorization, page.items, accounts);
    await this.owners.authority(scope, authorization);
    return {
      subject_id: authority.subject.subjectId,
      subject_version: authority.subject.subjectVersion,
      assignment_version: authority.subject.assignmentVersion,
      dialog_generation: authority.subject.dialogGeneration,
      access_revision: authority.current.accessRevision,
      items,
      older_cursor: page.older === null ? null : this.cursors.encode(context, page.older),
      newer_cursor: page.newer === null ? null : this.cursors.encode(context, page.newer),
      has_more: page.hasMore,
    };
  }

  private cursorContext(
    read: HistoryReadCheckpointFacts,
    accounts: readonly HistoryAccountFacts[],
    query: HistoryReadQuery,
  ): HistoryCursorContext & Readonly<{ authorityDigest: string }> {
    return this.contexts.create({
      context: {
        tenantId: read.current.tenantId,
        actorUserId: read.current.actorUserId,
        subjectId: read.subject.subjectId,
        authenticationPurpose: read.integration?.purpose ?? 'local_cookie',
        accessRevision: read.current.accessRevision,
        lifecycleRevision: read.current.lifecycleRevision,
        membershipRevision: read.current.membershipRevision.toString(),
        credentialRevision: read.current.credentialRevision.toString(),
        authRevision: read.current.authRevision.toString(),
        subjectVersion: read.subject.subjectVersion,
        dialogGeneration: read.subject.dialogGeneration,
        messenger: query.messenger,
        includeCalls: query.includeCalls,
      },
      authority: {
        role: read.role,
        configVersion: read.current.configVersion,
        assignmentVersion: read.subject.assignmentVersion,
        integration: read.integration,
        accounts: accounts.map((account) => ({
          accountId: account.accountId,
          provider: account.provider,
          configVersion: account.configVersion,
          accountGeneration: account.accountGeneration,
          effectiveCutoff: account.effectiveCutoff,
        })),
      },
    });
  }

  private async facts(
    scope: TransactionScope,
    authorization: object,
    input: HistoryFactsInput,
  ): Promise<readonly HistoryFact[]> {
    const state = continuation(input.selection);
    const newer = input.selection.direction === 'newer';
    const base: HistoryMessageQuery = {
      subjectId: input.query.subjectId,
      accounts: input.accounts,
      direction: newer ? 'newer' : 'older',
      boundary: state.message,
    };
    const messages =
      input.selection.continuation !== null && state.message === null && !newer
        ? []
        : await this.repository.messages(scope, input.plan, base);
    await this.owners.authority(scope, authorization);
    const window = eventWindow(messages, input.selection);
    const events = await this.repository.services(scope, input.plan, {
      ...base,
      boundary: state.event,
      floor: window.eventFloor,
      limit: 51,
    });
    await this.owners.authority(scope, authorization);
    const oldE = oldestServiceBoundary(events, input.selection, window.floor);
    const probe =
      messages.length > 50 || oldE === null
        ? []
        : await this.repository.services(scope, input.plan, {
            ...base,
            boundary: oldE,
            direction: 'older',
            floor: null,
            limit: 1,
          });
    await this.owners.authority(scope, authorization);
    const extra = probe.filter((fact) => !events.some((event) => event.id === fact.id));
    return Object.freeze([...messages, ...events, ...extra]);
  }

  private async present(
    scope: TransactionScope,
    authorization: object,
    facts: readonly HistoryFact[],
    accounts: readonly HistoryAccountFacts[],
  ): Promise<MessageBoxHistoryEntry[]> {
    const messages = facts.filter((fact): fact is HistoryMessageFact => fact.kind === 'message');
    const events = facts.filter((fact): fact is HistoryServiceFact => fact.kind !== 'message');
    const references = await this.owners.attachments(scope, authorization, messages);
    const actors = await this.owners.actors(scope, authorization, events);
    const presentation = {
      accounts: new Map(accounts.map((account) => [account.accountId, account])),
      attachments: new Map(references.map((reference) => [reference.messageId, reference])),
      actors,
    };
    return facts.map((fact) => serializeHistoryFact(fact, presentation));
  }
}
