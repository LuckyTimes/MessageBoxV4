export const maxCommunityChildren = 256;

export type CommunityAccountBinding = Readonly<{
  tenantId: string;
  accountId: string;
  provider: 'whatsapp' | 'telegram' | 'max';
  accountGeneration: number;
  configVersion: number;
  resourceRevision: number;
}>;

export type CommunityRootBinding = Readonly<{
  account: CommunityAccountBinding;
  rootId: string;
  rootRevision: number;
}>;

export type CommunityMembership = 'joined' | 'not_joined' | 'unknown';
export type CommunityChild = Readonly<{
  id: string;
  title: string | null;
  kind: 'group' | 'channel';
}>;

export type CommunityJoinedLink = Readonly<{
  root: CommunityRootBinding;
  childId: string;
  membership: CommunityMembership;
}>;

export type CommunityObservation =
  | Readonly<{ status: 'unavailable' }>
  | Readonly<{ status: 'partial'; root: CommunityRootBinding }>
  | Readonly<{
      status: 'complete';
      root: CommunityRootBinding;
      membership: CommunityMembership;
      title: string | null;
      children: readonly (CommunityChild & { readonly link: CommunityJoinedLink | null })[];
    }>;

export type CommunitySnapshot = Readonly<{
  root: CommunityRootBinding;
  generation: number;
  title: string | null;
  children: readonly CommunityChild[];
}>;

export type CommunityMetadataUnavailable =
  | Readonly<{ status: 'unknown'; reason: 'capability' | 'membership' | 'snapshot' }>
  | Readonly<{ status: 'error'; reason: 'provider_unavailable' | 'invalid_snapshot' }>
  | Readonly<{ status: 'denied' | 'unsupported' | 'partial' | 'stale' }>;

type SnapshotResult =
  Readonly<{ status: 'complete'; snapshot: CommunitySnapshot }> | CommunityMetadataUnavailable;

export function sameCommunityAccount(
  left: CommunityAccountBinding,
  right: CommunityAccountBinding,
): boolean {
  return (
    left.tenantId === right.tenantId &&
    left.accountId === right.accountId &&
    left.provider === right.provider &&
    left.accountGeneration === right.accountGeneration &&
    left.configVersion === right.configVersion &&
    left.resourceRevision === right.resourceRevision
  );
}

export function sameCommunityRoot(
  left: CommunityRootBinding,
  right: CommunityRootBinding,
): boolean {
  return (
    sameCommunityAccount(left.account, right.account) &&
    left.rootId === right.rootId &&
    left.rootRevision === right.rootRevision
  );
}

const invalidSnapshot = { status: 'error', reason: 'invalid_snapshot' } as const;

function invalidLink(
  root: CommunityRootBinding,
  childId: string,
  link: CommunityJoinedLink | null,
): CommunityMetadataUnavailable | null {
  if (childId.length === 0 || childId === root.rootId) return invalidSnapshot;
  if (!link) return { status: 'unknown', reason: 'membership' };
  if (link.childId !== childId || !sameCommunityRoot(root, link.root)) return invalidSnapshot;
  if (link.membership === 'unknown') return { status: 'unknown', reason: 'membership' };
  return link.membership === 'joined' ? null : invalidSnapshot;
}

function collectChildren(
  observation: Extract<CommunityObservation, { status: 'complete' }>,
):
  | Readonly<{ status: 'complete'; children: readonly CommunityChild[] }>
  | CommunityMetadataUnavailable {
  const children = new Map<string, CommunityChild>();
  for (const { id, title, kind, link } of observation.children) {
    const invalid = invalidLink(observation.root, id, link);
    if (invalid) return invalid;

    const existing = children.get(id);
    if (existing && (existing.title !== title || existing.kind !== kind)) return invalidSnapshot;
    children.set(id, Object.freeze({ id, title, kind }));
  }
  return { status: 'complete', children: Object.freeze([...children.values()]) };
}

export function buildCommunitySnapshot(
  root: CommunityRootBinding,
  generation: number,
  observation: CommunityObservation,
): SnapshotResult {
  if (observation.status === 'unavailable')
    return { status: 'error', reason: 'provider_unavailable' };
  if (!sameCommunityRoot(root, observation.root)) return invalidSnapshot;
  if (observation.status === 'partial') return { status: 'partial' };
  if (observation.membership === 'unknown') return { status: 'unknown', reason: 'membership' };
  if (observation.membership !== 'joined') return { status: 'denied' };
  if (
    observation.children.length > maxCommunityChildren ||
    !Number.isSafeInteger(generation) ||
    generation < 1
  )
    return invalidSnapshot;

  const result = collectChildren(observation);
  if (result.status !== 'complete') return result;
  return {
    status: 'complete',
    snapshot: Object.freeze({
      root: Object.freeze({ ...root, account: Object.freeze({ ...root.account }) }),
      generation,
      title: observation.title,
      children: result.children,
    }),
  };
}
