import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AccessFacade, AccessReadFacade, SessionResourceAuthorityFacade } from '#modules/access';
import { HistoryAccountsFacade, type HistoryAccount } from '#modules/connections';
import { DialogActionCredentials } from './private-delivery-credentials.js';
import type { LocalMutationHeaders } from '#modules/identity';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type {
  LockPlan,
  TransactionScope,
  TrustedTenantBinding,
} from '#platform/database/transaction-scope';
import { matchDialogCommand, type ArchiveCommandResult } from '../domain/dialog-command.js';
import {
  archiveFingerprint,
  compareDeletionChannels,
  deletionVersion,
  DeletionResourceUnavailableError,
  DeletionVersionConflictError,
  type ArchiveCommand,
  type ArchiveResponse,
  type DeletionChannelRevision,
  type DeletionPreviewSnapshot,
  type DeletionSubjectSnapshot,
} from '../domain/dialog-delete.js';
import {
  DialogSessionRepository,
  type LoadedSessionResource,
} from './dialog-session.repository.js';
import { DialogSessionsOperation } from './dialog-sessions.operation.js';
import { historyReadLocks } from './history-planning.js';

export abstract class DeletionPreviewRepository {
  abstract find(
    scope: TransactionScope,
    subjectId: string,
  ): Promise<DeletionPreviewSnapshot | null>;
  abstract discoverAccounts(scope: TransactionScope, subjectId: string): Promise<readonly string[]>;
  abstract prepareArchive(
    scope: TransactionScope,
    subject: DeletionSubjectSnapshot,
  ): Promise<boolean>;
}

export function archiveCommandLocks(
  { tenantId, actorId }: TrustedTenantBinding,
  subjectId: string,
  key: string,
  accounts: readonly string[],
): LockPlan {
  return [
    ...historyReadLocks(tenantId, subjectId, accounts).map((lock) =>
      lock.namespace === 'messaging-subject' ? { ...lock, mode: 'exclusive' as const } : lock,
    ),
    {
      rank: 50,
      namespace: 'messaging-command',
      tenantId,
      resourceId: actorId + ':' + key,
      mode: 'exclusive',
    },
  ];
}

export type DeletionAuthority = Readonly<{ context: object; plan: object }>;
type DeletionTarget = Readonly<{ proof: unknown; tenantId: string; subjectId: string }>;
type Preview = DeletionPreviewSnapshot<
  DeletionChannelRevision & { readonly platform: HistoryAccount['provider'] }
> & { readonly deletionVersion: string };
@Injectable()
export class DeletionPreviewAuthority {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly authentication: DialogActionCredentials,
    private readonly subjects: SessionResourceAuthorityFacade,
  ) {}

  resolve(proof: unknown): TrustedTenantBinding {
    return this.authentication.resolve(proof);
  }

  async authorize(
    scope: TransactionScope,
    proof: unknown,
    subjectId: string,
  ): Promise<DeletionAuthority> {
    const principal = await this.authentication.principal(scope, proof, subjectId);
    const context = await this.access.resolveCurrentContext(scope, principal);
    const plan = await this.reads.create(scope, context);
    await this.revalidate(scope, plan);
    return { context, plan };
  }

  async revalidate(scope: TransactionScope, plan: object): Promise<void> {
    const current = await this.reads.revalidate(scope, plan);
    if (!current.isTenantAdmin || current.tenantId !== scope.tenantId)
      throw new DeletionResourceUnavailableError();
  }

  async authorizeSubject(
    scope: TransactionScope,
    authority: DeletionAuthority,
    loaded: LoadedSessionResource,
  ): Promise<string> {
    await this.revalidate(scope, authority.plan);
    const permission = await this.subjects.authorizeReplay(scope, authority.context, loaded.proof, {
      expectedGeneration: loaded.subject.dialogGeneration,
    });
    const checked = await this.subjects.revalidateReplay(scope, permission);
    return checked.actorUserId;
  }
}

function accountIds(snapshot: DeletionPreviewSnapshot): string[] {
  return [...new Set(snapshot.channels.map((channel) => channel.accountId))].sort();
}

@Injectable()
export class DialogDeletionPreview {
  constructor(
    private readonly accounts: HistoryAccountsFacade,
    private readonly transactions: TransactionRunner,
    private readonly authority: DeletionPreviewAuthority,
    private readonly repository: DeletionPreviewRepository,
  ) {}

  binding(proof: object): TrustedTenantBinding {
    return this.authority.resolve(proof);
  }

  discover(target: DeletionTarget, lockWait?: 'nowait'): Promise<readonly string[]> {
    const { proof, tenantId, subjectId } = target;
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'dialog-deletion:discover',
        locks: historyReadLocks(tenantId, subjectId, []).filter(({ rank }) => rank === 10),
        ...(lockWait === undefined ? {} : { lockWait }),
      },
      async (scope) => {
        const { plan } = await this.authority.authorize(scope, proof, subjectId);
        const accounts = await this.repository.discoverAccounts(scope, subjectId);
        await this.authority.revalidate(scope, plan);
        return accounts;
      },
    );
  }

  async find(
    scope: TransactionScope,
    subjectId: string,
    discovered: readonly string[],
  ): Promise<DeletionPreviewSnapshot> {
    const snapshot = await this.repository.find(scope, subjectId);
    if (snapshot === null) throw new DeletionResourceUnavailableError();
    if (accountIds(snapshot).join(',') !== discovered.join(','))
      throw new DeletionVersionConflictError();
    return snapshot;
  }

  async channels(
    scope: TransactionScope,
    snapshot: DeletionPreviewSnapshot,
  ): Promise<Preview['channels']> {
    const accountFacts = await this.accounts.read(scope, { accountIds: accountIds(snapshot) });
    const byId = new Map(accountFacts.map((account) => [account.accountId, account]));
    return [...snapshot.channels].sort(compareDeletionChannels).map((channel) => {
      const account = byId.get(channel.accountId);
      if (account === undefined) throw new DatabaseUnavailableError();
      return {
        ...channel,
        platform: account.provider,
        accountGeneration: account.accountGeneration,
        accountConfigVersion: account.configVersion,
      };
    });
  }

  async confirmArchive(
    scope: TransactionScope,
    snapshot: DeletionPreviewSnapshot,
    confirmedVersion: string,
  ): Promise<boolean> {
    const channels = await this.channels(scope, snapshot);
    if (deletionVersion(scope.tenantId, snapshot.subject, channels) !== confirmedVersion)
      throw new DeletionVersionConflictError();
    return this.repository.prepareArchive(scope, snapshot.subject);
  }

  async execute(proof: unknown, subjectId: string): Promise<Preview> {
    const id = subjectId.toLowerCase();
    const { tenantId } = this.authority.resolve(proof);
    const discovered = await this.discover({ proof, tenantId, subjectId: id });
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'dialog-deletion:preview',
        locks: historyReadLocks(tenantId, id, discovered),
      },
      async (scope) => {
        const { plan } = await this.authority.authorize(scope, proof, id);
        const snapshot = await this.find(scope, id, discovered);
        const { subject } = snapshot;
        const channels = await this.channels(scope, snapshot);
        await this.authority.revalidate(scope, plan);
        return { subject, channels, deletionVersion: deletionVersion(tenantId, subject, channels) };
      },
    );
  }
}

@Injectable()
export class DialogArchiveOperation {
  constructor(
    private readonly authority: DeletionPreviewAuthority,
    private readonly snapshots: DialogDeletionPreview,
    private readonly sessions: DialogSessionRepository,
    private readonly lifecycle: DialogSessionsOperation,
  ) {}

  async execute(
    scope: TransactionScope,
    proof: unknown,
    command: ArchiveCommand,
    discovered: readonly string[],
  ): Promise<ArchiveResponse> {
    const { subjectId, idempotencyKey } = command;
    const authority = await this.authority.authorize(scope, proof, subjectId);
    const loaded = await this.load(scope, subjectId);
    const actorUserId = await this.authority.authorizeSubject(scope, authority, loaded);
    const snapshot = await this.snapshots.find(scope, subjectId, discovered);
    const wanted = {
      tenantId: scope.tenantId,
      actorUserId,
      clientKey: idempotencyKey,
      subjectId,
      resultId: subjectId,
      operation: 'archive',
      requestHash: archiveFingerprint(subjectId, command.deletionVersion),
    };
    const saved = await this.sessions.find(scope, wanted);
    let result: ArchiveCommandResult;
    if (saved === null) {
      result = await this.archive(scope, authority.context, snapshot, command.deletionVersion);
      await this.sessions.insert(scope, { ...wanted, result });
    } else {
      matchDialogCommand(saved, { ...saved, ...wanted });
      if (
        saved.result.kind !== 'archive' ||
        saved.result.subjectId !== subjectId ||
        saved.resultId !== subjectId
      )
        throw new DatabaseUnavailableError();
      result = saved.result;
    }
    const current = saved === null ? await this.load(scope, subjectId) : loaded;
    await this.authority.authorizeSubject(scope, authority, current);
    const { archivedAt, version, dialogGeneration } = current.subject;
    return { outcome: result, current: { archivedAt, version, dialogGeneration } };
  }

  private async archive(
    scope: TransactionScope,
    context: object,
    snapshot: DeletionPreviewSnapshot,
    confirmedVersion: string,
  ): Promise<ArchiveCommandResult> {
    const sendReconciliationRequired = await this.snapshots.confirmArchive(
      scope,
      snapshot,
      confirmedVersion,
    );
    const { subject } = await this.lifecycle.archive(scope, context, {
      subjectId: snapshot.subject.id,
      expectedVersion: snapshot.subject.version,
      expectedAssignmentVersion: snapshot.subject.assignmentVersion,
      expectedGeneration: snapshot.subject.dialogGeneration,
      intentId: randomUUID(),
    });
    return {
      kind: 'archive',
      subjectId: subject.id,
      subjectVersion: subject.version,
      dialogGeneration: subject.dialogGeneration,
      sendReconciliationRequired,
      cleanup: 'not_required',
    };
  }

  private async load(scope: TransactionScope, subjectId: string): Promise<LoadedSessionResource> {
    const loaded = await this.sessions.load(scope, subjectId);
    if (loaded === null) throw new DeletionResourceUnavailableError();
    return loaded;
  }
}

export abstract class DialogArchive {
  abstract execute(
    headers: LocalMutationHeaders,
    command: ArchiveCommand,
  ): Promise<ArchiveResponse>;
}
