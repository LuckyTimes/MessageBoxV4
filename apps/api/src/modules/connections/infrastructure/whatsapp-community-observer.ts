import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { WhatsAppCommunityObserver } from '../application/whatsapp-community-observation.js';
import {
  communityUnavailable,
  communityUnknown,
  isWhatsAppCommunityId,
  maxWhatsAppCommunityChildren,
  sameWhatsAppCommunityRoute,
  sameWhatsAppCommunityTarget,
  type WhatsAppCommunityJoinedChild,
  type WhatsAppCommunityObservation,
  type WhatsAppCommunityRoot,
  type WhatsAppCommunityTarget,
} from '../domain/whatsapp-adapter.js';

const counter = z.int().nonnegative();
const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const stamp = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/u);
const privateId = z
  .string()
  .min(1)
  .max(256)
  .refine((value) => value.isWellFormed() && !/\p{Cc}/u.test(value));
const groupId = z.string().refine((id) => isWhatsAppCommunityId(id));
const channelId = z.string().refine((id) => isWhatsAppCommunityId(id, 'channel'));
const title = z
  .string()
  .max(2048)
  .refine(
    (value) =>
      value.isWellFormed() &&
      !value.includes('\0') &&
      value.trim() !== '' &&
      Array.from(value).length <= 1024,
  )
  .nullable();

const routeSchema = z.strictObject({
  tenantId: z.uuid(),
  accountId: z.uuid(),
  provider: z.literal('whatsapp'),
  connectorId: privateId,
  companyId: privateId,
  nativeAccountId: privateId,
  profile: privateId,
  nativeIdentityFingerprint: digest,
  accountGeneration: counter,
  configVersion: counter,
  resourceRevision: counter,
});

const targetSchema = z.strictObject({
  route: routeSchema,
  authorizationRevision: digest,
  rootId: groupId,
  rootRevision: counter,
});
const epochSchema = z.strictObject({ route: routeSchema, observerId: stamp, runtimeEpoch: stamp });

const membershipSchema = z.union([
  z.strictObject({ state: z.literal('unknown') }),
  z.strictObject({
    state: z.enum(['joined', 'not_joined']),
    evidence: z.literal('exact_account_self'),
    id: z.union([groupId, channelId]),
  }),
]);
const childFields = { parentId: groupId, title, membership: membershipSchema };
const childSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...childFields, kind: z.literal('group'), id: groupId }),
  z.strictObject({ ...childFields, kind: z.literal('channel'), id: channelId }),
]);
const childrenSchema = z
  .unknown()
  .refine((value) => Array.isArray(value) && value.length <= maxWhatsAppCommunityChildren)
  .pipe(z.array(childSchema));
const reportSchema = z.strictObject({
  schemaVersion: z.literal(1),
  target: targetSchema,
  observerId: stamp,
  runtimeEpoch: stamp,
  observationId: z.uuid(),
  observationRevision: z.int().positive(),
  tree: z.discriminatedUnion('status', [
    z.strictObject({ status: z.literal('unavailable') }),
    z.strictObject({ status: z.literal('partial') }),
    z.strictObject({
      status: z.literal('complete'),
      listing: z.literal('exhausted'),
      listedCount: counter.max(maxWhatsAppCommunityChildren),
      root: z.strictObject({
        id: groupId,
        kind: z.literal('community'),
        title,
        membership: membershipSchema,
      }),
      children: childrenSchema,
    }),
  ]),
});

type RuntimeSelection = Readonly<{
  target: WhatsAppCommunityTarget;
  observerId: string;
  runtimeEpoch: string;
  observationId: string;
}>;

/** Fixed private composition supplies the authenticated, account-bound source.
 * Source reads must resolve their exact binding and check the selected runtime epoch at initiation.
 * A complete report requires an exhausted link enumeration and native self evidence for the root and each exact child.
 */
export interface WhatsAppCommunityRuntime {
  readonly observerId: string;
  current(route: WhatsAppCommunityTarget['route'], signal: AbortSignal): Promise<unknown>;
  observe(selection: RuntimeSelection, signal: AbortSignal): Promise<unknown>;
}

function publicRoot(target: WhatsAppCommunityTarget): WhatsAppCommunityRoot {
  const { tenantId, accountId, provider, accountGeneration, configVersion, resourceRevision } =
    target.route;
  return Object.freeze({
    account: Object.freeze({
      tenantId,
      accountId,
      provider,
      accountGeneration,
      configVersion,
      resourceRevision,
    }),
    rootId: target.rootId,
    rootRevision: target.rootRevision,
  });
}

function memberState(member: z.infer<typeof membershipSchema>, id: string) {
  if (member.state === 'unknown') return 'unknown';
  return member.id === id ? member.state : 'invalid';
}

function collectChildren(
  root: WhatsAppCommunityRoot,
  children: readonly z.infer<typeof childSchema>[],
) {
  const seen = new Set([root.rootId]);
  const joined: WhatsAppCommunityJoinedChild[] = [];
  let hasUnknown = false;
  for (const child of children) {
    const { id, parentId, kind, title, membership } = child;
    const state = memberState(membership, id);
    if (seen.has(id) || parentId !== root.rootId || state === 'invalid')
      return communityUnknown('invalid_observation');
    seen.add(id);
    if (state === 'unknown') hasUnknown = true;
    if (state === 'joined')
      joined.push(
        Object.freeze({
          id,
          kind,
          title,
          link: Object.freeze({ root, childId: id, membership: 'joined' }),
        }),
      );
  }
  return hasUnknown ? communityUnknown('membership') : { children: Object.freeze(joined) };
}

function projectReport(
  selection: RuntimeSelection,
  report: z.infer<typeof reportSchema>,
): WhatsAppCommunityObservation {
  const { tree, observationRevision } = report;
  if (tree.status === 'unavailable') return communityUnavailable('provider_unavailable');

  const root = publicRoot(selection.target);
  const evidence = {
    schemaVersion: 1 as const,
    root,
    authorizationRevision: selection.target.authorizationRevision,
    provenance: Object.freeze({
      observerId: selection.observerId,
      runtimeEpoch: selection.runtimeEpoch,
      observationId: selection.observationId,
      observationRevision,
    }),
  };
  if (tree.status === 'partial') return Object.freeze({ ...evidence, status: 'partial' });
  const membership = memberState(tree.root.membership, root.rootId);
  if (
    tree.root.id !== root.rootId ||
    tree.listedCount !== tree.children.length ||
    membership === 'invalid'
  )
    return communityUnknown('invalid_observation');
  if (membership === 'unknown') return communityUnknown('membership');
  if (membership === 'not_joined') return communityUnavailable('not_joined');

  const result = collectChildren(root, tree.children);
  if ('status' in result) return result;
  return Object.freeze({
    ...evidence,
    status: 'complete',
    membership,
    title: tree.root.title,
    children: result.children,
  });
}

function checkedReport(selection: RuntimeSelection, raw: unknown) {
  const parsed = reportSchema.safeParse(raw);
  if (
    parsed.success &&
    parsed.data.observerId === selection.observerId &&
    parsed.data.runtimeEpoch === selection.runtimeEpoch &&
    parsed.data.observationId === selection.observationId &&
    sameWhatsAppCommunityTarget(selection.target, parsed.data.target)
  )
    return parsed.data;
  return undefined;
}

export class VerifiedWhatsAppCommunityObserver extends WhatsAppCommunityObserver {
  private readonly observerId: string;

  constructor(private readonly runtime: WhatsAppCommunityRuntime) {
    super();
    this.observerId = stamp.parse(runtime.observerId);
  }

  async observe(
    target: WhatsAppCommunityTarget,
    signal: AbortSignal,
  ): Promise<WhatsAppCommunityObservation> {
    try {
      signal.throwIfAborted();
      if (!targetSchema.safeParse(target).success) return communityUnknown('invalid_observation');
      const before = await this.current(target.route, signal);
      if (before === null) return communityUnavailable('provider_unavailable');
      if (before === undefined) return communityUnknown('invalid_observation');
      const selection = Object.freeze({
        target,
        observerId: this.observerId,
        runtimeEpoch: before,
        observationId: randomUUID(),
      });
      const raw = await this.runtime.observe(selection, signal);
      signal.throwIfAborted();
      const report = checkedReport(selection, raw);
      if (!report) return communityUnknown('invalid_observation');
      const after = await this.current(target.route, signal);
      if (after === null) return communityUnavailable('provider_unavailable');
      if (after !== before) return communityUnknown('invalid_observation');
      return projectReport(selection, report);
    } catch {
      return communityUnavailable(signal.aborted ? 'cancelled' : 'provider_unavailable');
    }
  }

  private async current(route: WhatsAppCommunityTarget['route'], signal: AbortSignal) {
    const raw = await this.runtime.current(route, signal);
    signal.throwIfAborted();
    if (raw === null) return null;
    const parsed = epochSchema.safeParse(raw);
    if (
      parsed.success &&
      parsed.data.observerId === this.observerId &&
      sameWhatsAppCommunityRoute(route, parsed.data.route)
    )
      return parsed.data.runtimeEpoch;
    return undefined;
  }
}
