import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { AuditAccountLogReadRow } from '#modules/audit';
import type { MaintenanceSession, MaintenanceContext } from './maintenance-main.js';
import {
  current,
  digest,
  hash,
  parseInput,
  requireProof,
  type CleanupGrant,
} from './maintenance-proof.js';
import { review, fileRevision } from './maintenance-review.js';
import { verifyBackup, verifyCopies } from './maintenance-restore.js';
import { stopped, verifyStorage } from './maintenance-storage.js';

const command = z.union([
  z.strictObject({ mode: z.literal('dry_run').default('dry_run') }),
  z.strictObject({ mode: z.enum(['apply', 'recover']), version: digest }),
]);
export function cleanupInput(raw: Buffer): z.infer<typeof command> {
  return command.parse(raw.length ? parseInput(raw) : {});
}

export function proveCreation(grant: CleanupGrant, rows: readonly AuditAccountLogReadRow[]): void {
  const events = rows.filter((v) => v.operation === 'account_create' && v.outcome === 'success');
  const event = events[0];
  requireProof(events.length === 1 && event?.id === grant.creationEventId);
  requireProof(event.accountId === grant.accountId && event.tenantId === grant.tenantId);
  requireProof(event.occurredAt === grant.cutoff && grant.firstConnectedAt >= grant.cutoff);
}

async function preflight(
  session: MaintenanceSession,
  context: MaintenanceContext,
  grant: CleanupGrant,
) {
  const { account, scope } = context;
  requireProof(account.cutoff === grant.cutoff);
  await stopped(grant.instance);
  const rows = await session.logs.read(scope, {
    accountId: grant.accountId,
    level: 'all',
    limit: 51,
  });
  proveCreation(grant, rows);
  return { ...grant, configVersion: account.configVersion };
}

async function preview(
  session: MaintenanceSession,
  context: MaintenanceContext,
  grant: CleanupGrant,
) {
  const key = await preflight(session, context, grant);
  const selected = await session.messages.select(context.scope, key);
  const files = await session.media.files(context.scope, key, selected.messages);
  requireProof(selected.messages.length === grant.old && selected.preserved === grant.preserved);
  requireProof(files.length === grant.files);
  await verifyStorage(grant.tenantId, files, 'before');
  const revision = fileRevision(files);
  const version = hash(
    JSON.stringify([key, context.account.revision, selected.revision, revision]),
  );
  return {
    key,
    selected,
    files,
    report: {
      status: 'dry_run',
      accountId: grant.accountId,
      version,
      old: grant.old,
      preserved: grant.preserved,
      files: grant.files,
      fileRevision: revision,
      survivors: selected.survivors,
    },
  };
}

async function record(
  session: MaintenanceSession,
  context: MaintenanceContext,
  grant: CleanupGrant,
  outcome: 'staged' | 'completed',
) {
  const staged = await session.audit.execute(context.scope, session.binding, {
    schemaVersion: 1,
    id: outcome === 'staged' ? grant.operationId : randomUUID(),
    tenantId: grant.tenantId,
    actorId: grant.actorId,
    entityId: grant.accountId,
    correlationId: grant.operationId,
    action: 'migration.stage',
    level: 'info',
    outcome,
    reason: 'none',
    occurredAt: new Date().toISOString(),
  });
  requireProof(staged === 'staged');
}

async function stage(
  session: MaintenanceSession,
  context: MaintenanceContext,
  grant: CleanupGrant,
  version: string,
) {
  const { scope } = context;
  const { key, selected, files, report } = await preview(session, context, grant);
  const approved = await review(grant, version);
  requireProof(report.version === version && approved.survivors === selected.survivors);
  await verifyCopies(approved, files);
  await current(grant);
  await stopped(grant.instance);
  await record(session, context, grant, 'staged');
  await session.media.invalidate(scope, key, files.length);
  await session.messages.stage(scope, key, selected.revision, version);
  const post = await session.messages.reconcile(scope, key, version);
  requireProof(post.removed === grant.old && post.survivors === selected.survivors);
  if (grant.files === 0) await record(session, context, grant, 'completed');
  await current(grant);
}

async function finish(
  session: MaintenanceSession,
  context: MaintenanceContext,
  grant: CleanupGrant,
  version: string,
) {
  const key = await preflight(session, context, grant);
  const approved = await review(grant, version);
  const { scope } = context;
  const state = await session.messages.reconcile(scope, key, version);
  requireProof(state.removed === grant.old && state.survivors === approved.survivors);
  const pending = await session.media.pending(scope, key);
  requireProof(pending.length === grant.files);
  await verifyCopies(approved, pending);
  await verifyStorage(grant.tenantId, pending, 'pending');
  await current(grant);
  await stopped(grant.instance);
  await session.media.recover(scope, key, pending.length);
  await verifyStorage(grant.tenantId, pending, 'after');
  requireProof((await session.media.pending(scope, key)).length === 0);
  await record(session, context, grant, 'completed');
  return {
    status: 'completed',
    accountId: grant.accountId,
    version,
    removed: state.removed,
    files: pending.length,
    preserved: grant.preserved,
  };
}

export async function cleanup(
  session: MaintenanceSession,
  grant: CleanupGrant,
  raw: Buffer,
): Promise<
  | Awaited<ReturnType<typeof preview>>['report']
  | Awaited<ReturnType<typeof finish>>
  | { status: 'incomplete'; version: string }
> {
  const input = cleanupInput(raw);
  if (input.mode === 'dry_run')
    return session.run(async (context) => (await preview(session, context, grant)).report);
  const { version } = input;
  requireProof(input.mode === 'apply' || grant.files > 0);
  const approval = await review(grant, version);
  await verifyBackup(approval);
  if (input.mode === 'apply')
    await session.run((context) => stage(session, context, grant, version));
  if (grant.files === 0)
    return {
      status: 'completed',
      accountId: grant.accountId,
      version,
      removed: grant.old,
      files: 0,
      preserved: grant.preserved,
    };
  try {
    return await session.run((context) => finish(session, context, grant, version));
  } catch {
    return { status: 'incomplete', version };
  }
}
