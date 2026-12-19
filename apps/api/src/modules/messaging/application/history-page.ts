import { Injectable } from '@nestjs/common';
import type {
  MessageBoxHistoryResponse,
  MessageBoxHistoryResponseWithCalls,
  MessageBoxHistoryEntryWithCalls,
} from '@app/contracts';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  type HistoryContinuation,
  type HistoryPageSelection,
  compareHistoryOrderKeys,
  historyEventWindow,
  selectHistoryPage,
  shouldReadHistoryMessages,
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
  type TimelineFact,
  type HistoryMessageFact,
  type HistoryServiceFact,
  type HistorySubjectSnapshot,
  type HistoryCutoffAccount,
  type HistoryMessageQuery,
  type HistoryServiceQuery,
} from './history-repository.js';
import type { CallHistoryTimelineReader } from './call-history.repository.js';
import { HistoryOwners, selectedCutoffs } from './history-owners.js';
import { serializeCallHistoryLine, serializeHistoryFact } from './history-serialization.js';

interface HistoryFactsInput {
  readonly plan: object;
  readonly calls: CallHistoryTimelineReader | null;
  readonly query: HistoryReadQuery;
  readonly selection: HistoryPageSelection;
  readonly accounts: readonly HistoryCutoffAccount[];
}
function continuation(selection: HistoryPageSelection): HistoryContinuation {
  return selection.continuation ?? { message: null, event: null, floor: null };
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

  execute(
    scope: TransactionScope,
    authorization: object,
    query: HistoryReadQuery,
  ): Promise<MessageBoxHistoryResponse> {
    return this.owners.withPage(scope, authorization, query.subjectId, (page) =>
      this.read(scope, page, query, null),
    );
  }

  executeWithCalls(
    scope: TransactionScope,
    authorization: object,
    query: HistoryReadQuery,
    calls: CallHistoryTimelineReader,
  ): Promise<MessageBoxHistoryResponseWithCalls> {
    return this.owners.withPage(scope, authorization, query.subjectId, (page) =>
      this.read(scope, page, query, calls),
    );
  }

  private read(
    scope: TransactionScope,
    authorization: object,
    query: HistoryReadQuery,
    calls: null,
  ): Promise<MessageBoxHistoryResponse>;
  private read(
    scope: TransactionScope,
    authorization: object,
    query: HistoryReadQuery,
    calls: CallHistoryTimelineReader,
  ): Promise<MessageBoxHistoryResponseWithCalls>;
  private async read(
    scope: TransactionScope,
    authorization: object,
    query: HistoryReadQuery,
    calls: CallHistoryTimelineReader | null,
  ): Promise<MessageBoxHistoryResponseWithCalls> {
    const authority = await this.owners.authority(scope, authorization);
    const accounts = await this.owners.accounts(
      scope,
      authorization,
      authority.subject.conversationAccountIds,
    );
    const context = this.cursorContext(authority, accounts, query);
    this.cursors.assertAvailable();
    const cursor = query.cursor === null ? null : this.cursors.decode(context, query.cursor);
    const selection: HistoryPageSelection = { continuation: cursor, direction: query.direction };
    if (query.includeCalls !== (calls !== null)) throw new HistoryCallHistoryUnavailableError();
    const facts = await this.facts(scope, authorization, {
      plan: authority.plan,
      calls,
      query,
      selection,
      accounts: selectedCutoffs(accounts, query.messenger),
    });
    const page = selectHistoryPage(facts, selection);
    const items = await this.present(scope, authorization, page.items, accounts);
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
  ): Promise<readonly TimelineFact[]> {
    const state = continuation(input.selection);
    const newer = input.selection.direction === 'newer';
    const base: HistoryMessageQuery = {
      subjectId: input.query.subjectId,
      accounts: input.accounts,
      direction: newer ? 'newer' : 'older',
      boundary: state.message,
    };
    const messages = shouldReadHistoryMessages(input.selection.direction, state)
      ? await this.repository.messages(scope, input.plan, base)
      : [];
    const window = historyEventWindow(messages, input.selection.direction, state);
    const events = await this.services(scope, authorization, input, {
      ...base,
      boundary: state.event,
      floor: window.eventFloor,
      limit: 51,
    });
    // Only the initial message floor can hide an older event from both lookaheads.
    const oldE =
      !newer && messages.length <= 50 && window.eventFloor !== null && events.length <= 50
        ? (events.at(-1)?.orderKey ?? window.eventFloor)
        : null;
    const probe =
      oldE === null
        ? []
        : await this.services(scope, authorization, input, {
            ...base,
            boundary: oldE,
            direction: 'older',
            floor: null,
            limit: 1,
          });
    const extra = probe.filter(
      (fact) =>
        !events.some((event) => compareHistoryOrderKeys(event.orderKey, fact.orderKey) === 0),
    );
    return Object.freeze([...messages, ...events, ...extra]);
  }

  private async services(
    scope: TransactionScope,
    authorization: object,
    input: HistoryFactsInput,
    query: HistoryServiceQuery,
  ): Promise<readonly Exclude<TimelineFact, HistoryMessageFact>[]> {
    const sessions = await this.repository.services(scope, input.plan, query);
    if (input.calls === null) return sessions;
    const entries = await input.calls.read(scope, authorization, {
      ...query,
      messenger: input.query.messenger,
    });
    const facts = entries.map((line) => ({
      kind: 'call' as const,
      line,
      orderKey: line.order_key,
    }));
    const direction = query.direction === 'newer' ? 1 : -1;
    return [...sessions, ...facts]
      .sort((a, b) => direction * compareHistoryOrderKeys(a.orderKey, b.orderKey))
      .slice(0, query.limit);
  }

  private async present(
    scope: TransactionScope,
    authorization: object,
    facts: readonly TimelineFact[],
    accounts: readonly HistoryAccountFacts[],
  ): Promise<MessageBoxHistoryEntryWithCalls[]> {
    const messages = facts.filter((fact): fact is HistoryMessageFact => fact.kind === 'message');
    const events = facts.filter(
      (fact): fact is HistoryServiceFact => fact.kind !== 'message' && fact.kind !== 'call',
    );
    const references = await this.owners.attachments(scope, authorization, messages);
    const actors = await this.owners.actors(scope, authorization, events);
    const presentation = {
      accounts: new Map(accounts.map((account) => [account.accountId, account])),
      attachments: new Map(references.map((reference) => [reference.messageId, reference])),
      actors,
    };
    return facts.map((fact) =>
      fact.kind === 'call'
        ? serializeCallHistoryLine(fact.line)
        : serializeHistoryFact(fact, presentation),
    );
  }
}
