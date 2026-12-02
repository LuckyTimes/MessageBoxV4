import { expect, it, vi } from 'vitest';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CommunityMetadata,
  OpenExistingCommunityChild,
  type CommunityAuthority,
  type CommunityDialog,
  type CommunityDialogs,
  type CommunityMetadataAccess,
  type CommunityProvider,
  type CommunitySnapshots,
} from '../../src/modules/media/application/communities.js';
import {
  buildCommunitySnapshot,
  maxCommunityChildren,
  type CommunityObservation,
  type CommunityRootBinding,
  type CommunitySnapshot,
} from '../../src/modules/media/domain/communities.js';

const root: CommunityRootBinding = {
  account: {
    tenantId: 'tenant-a',
    accountId: 'account-a',
    provider: 'whatsapp',
    accountGeneration: 7,
    configVersion: 3,
    resourceRevision: 2,
  },
  rootId: 'fixture:community',
  rootRevision: 1,
};
const otherAccount = { ...root.account, accountId: 'account-b' };
const otherTenant = { ...root.account, tenantId: 'tenant-b' };
const proof = Object.freeze({});
const access: CommunityMetadataAccess = {
  actor: {
    userId: 'operator-a',
    role: 'tenant_admin',
    authorizationRevision: 'policy-1',
    scope: { kind: 'local_cookie', revision: null, subjectId: null },
  },
  dialogReadPlan: Object.freeze({}),
  root,
  capability: true,
  membership: 'joined',
};
const dialog: CommunityDialog = {
  account: root.account,
  childId: 'fixture:group',
  conversationId: 'conversation-a',
  subjectId: 'subject-a',
  dialogGeneration: 9,
  kind: 'group',
  archived: false,
};
const target = { accountId: root.account.accountId, proof };
const readRequest = { ...target, operation: 'read', rootId: root.rootId } as const;
const openRequest = { ...target, operation: 'open_existing', childId: dialog.childId } as const;

type CompleteObservation = Extract<CommunityObservation, { status: 'complete' }>;
type ObservedChild = CompleteObservation['children'][number];

const group = { title: 'Fixture child', kind: 'group' } as const;

function joinedChild(id: string, parent = root): ObservedChild {
  return { ...group, id, link: { root: parent, childId: id, membership: 'joined' } };
}

function withLink(parent: CommunityRootBinding) {
  return complete([joinedChild(dialog.childId, parent)]);
}

function complete(children: CompleteObservation['children'] = []): CompleteObservation {
  return { status: 'complete', root, title: 'Fixture community', membership: 'joined', children };
}

function fixture() {
  const state: { access: CommunityMetadataAccess | null; snapshot: CommunitySnapshot | null } = {
    access,
    snapshot: null,
  };
  const scope: TransactionScope = { tenantId: 'tenant-a', operationId: 'fixture', locks: [] };
  const authority: CommunityAuthority = {
    withScope: (_request, work) => work(scope),
    metadata: (_scope, request) => Promise.resolve(request.proof === proof ? state.access : null),
    child: (_scope, request) => {
      const current = request.proof === proof ? state.access : null;
      return Promise.resolve(current && { ...current, account: current.root.account });
    },
  };
  const latest = vi
    .fn<CommunitySnapshots['latest']>()
    .mockImplementation(() => Promise.resolve(state.snapshot));
  const publish = vi
    .fn<CommunitySnapshots['publish']>()
    .mockImplementation((_scope, publication) => {
      if ((state.snapshot?.generation ?? 0) !== publication.expectedGeneration)
        return Promise.resolve(false);
      state.snapshot = publication.snapshot;
      return Promise.resolve(true);
    });
  const observe = vi.fn<CommunityProvider['observe']>().mockResolvedValue(complete());
  const findAllowed = vi.fn<CommunityDialogs['findAllowed']>().mockResolvedValue([dialog]);
  const dialogs = { findAllowed };
  const snapshots = { latest, publish };
  const metadata = new CommunityMetadata(authority, snapshots, dialogs, { observe });
  const child = new OpenExistingCommunityChild(authority, dialogs);
  return { state, metadata, child, latest, publish, observe, findAllowed };
}

function refresh(metadata: CommunityMetadata, signal = new AbortController().signal) {
  return metadata.execute({ ...readRequest, operation: 'refresh', signal });
}

const childEvidence = joinedChild(dialog.childId);
const movedRoot = { ...root, rootRevision: 2 };
const foreignRoot = { ...root, account: otherAccount };
const otherRoot = { ...root, rootId: 'fixture:other-root' };
const foreignTenantRoot = { ...root, account: otherTenant };

const denied = { status: 'denied' };
const stale = { status: 'stale' };
const unknownMembership = { status: 'unknown', reason: 'membership' };
const unknownCapability = { status: 'unknown', reason: 'capability' };
const providerUnavailable = { status: 'error', reason: 'provider_unavailable' };
const invalidSnapshot = { status: 'error', reason: 'invalid_snapshot' };
const maxChildren = Array.from({ length: maxCommunityChildren }, (_, index) =>
  joinedChild('fixture:' + index.toString()),
);
function scoped(scope: CommunityMetadataAccess['actor']['scope']): CommunityMetadataAccess {
  return { ...access, actor: { ...access.actor, scope } };
}
const dialogScope = { kind: 'dialog_iframe', revision: 1, subjectId: dialog.subjectId } as const;
const embedScope = { kind: 'full_iframe', revision: 1, subjectId: null } as const;
const iframeAccess = scoped(dialogScope);
const fullIframeAccess = scoped(embedScope);

function delayObservation() {
  const started = Promise.withResolvers<undefined>();
  const reply = Promise.withResolvers<CommunityObservation>();
  return {
    started: started.promise,
    release: reply.resolve,
    observe: () => {
      started.resolve(undefined);
      return reply.promise;
    },
  };
}

it('distinguishes unknown metadata from a confirmed empty generation', async () => {
  const { metadata } = fixture();

  expect(await metadata.execute(readRequest)).toEqual({ status: 'unknown', reason: 'snapshot' });
  const result = await refresh(metadata);

  expect(result).toMatchObject({ status: 'complete', generation: 1, children: [] });
  expect(await metadata.execute(readRequest)).toEqual(result);
});

it('accepts 256 verified direct children in one generation', () => {
  const result = buildCommunitySnapshot(root, 1, complete(maxChildren));

  expect(result.status === 'complete' && result.snapshot.children).toHaveLength(256);
});

it('deduplicates links and hides archived, foreign and inaccessible children', async () => {
  const { metadata, observe, findAllowed, state } = fixture();
  const archived = joinedChild('archived');
  const foreign = joinedChild('foreign');
  observe.mockResolvedValue(
    complete([childEvidence, childEvidence, archived, foreign, joinedChild('no-acl')]),
  );
  findAllowed.mockResolvedValue([
    dialog,
    { ...dialog, childId: archived.id, archived: true },
    { ...dialog, childId: foreign.id, account: otherAccount },
  ]);

  const result = await refresh(metadata);

  expect(state.snapshot?.children).toHaveLength(4);
  expect(result).toMatchObject({
    status: 'complete',
    children: [{ ...group, id: dialog.childId, can_open: true }],
  });
});

it.each<[string, CommunityObservation, object]>([
  ['provider outage', { status: 'unavailable' }, providerUnavailable],
  ['partial tree', { status: 'partial', root }, { status: 'partial' }],
  ['unknown root membership', { ...complete(), membership: 'unknown' }, unknownMembership],
  ['unproved child', complete([{ ...childEvidence, link: null }]), unknownMembership],
  ['257 child entries', complete([...maxChildren, childEvidence]), invalidSnapshot],
  ['different account link', withLink(foreignRoot), invalidSnapshot],
  ['stale link', withLink(movedRoot), invalidSnapshot],
  ['different parent', withLink(otherRoot), invalidSnapshot],
  ['forged child ID', complete([{ ...childEvidence, id: 'fixture:fake' }]), invalidSnapshot],
  [
    'conflicting duplicate',
    complete([childEvidence, { ...childEvidence, title: 'Other' }]),
    invalidSnapshot,
  ],
])('preserves the prior complete generation on %s', async (_name, observation, outcome) => {
  const { metadata, observe, publish } = fixture();
  observe.mockResolvedValueOnce(complete([childEvidence])).mockResolvedValueOnce(observation);
  const prior = await refresh(metadata);

  expect(await refresh(metadata)).toEqual(outcome);
  expect(publish).toHaveBeenCalledTimes(1);
  expect(await metadata.execute(readRequest)).toEqual(prior);
});

it.each<[string, CommunityMetadataAccess | null, object]>([
  ['non-admin', { ...access, actor: { ...access.actor, role: 'manager' } }, denied],
  ['dialog scope', iframeAccess, denied],
  ['unknown capability', { ...access, capability: null }, unknownCapability],
  ['unsupported', { ...access, capability: false }, { status: 'unsupported' }],
  ['unknown membership', { ...access, membership: 'unknown' }, unknownMembership],
  ['not joined', { ...access, membership: 'not_joined' }, denied],
  ['wrong account', { ...access, root: foreignRoot }, denied],
  ['wrong tenant', { ...access, root: foreignTenantRoot }, denied],
])('stops %s before provider access', async (_name, current, outcome) => {
  const { metadata, state, observe, publish } = fixture();
  state.access = current;

  expect(await refresh(metadata)).toEqual(outcome);
  expect(observe).not.toHaveBeenCalled();
  expect(publish).not.toHaveBeenCalled();
});

it.each(['telegram', 'max'] as const)('keeps %s hierarchy unverified', async (provider) => {
  const { metadata, state, observe } = fixture();
  state.access = { ...access, root: { ...root, account: { ...root.account, provider } } };

  expect(await refresh(metadata)).toEqual(unknownCapability);
  expect(observe).not.toHaveBeenCalled();
});

it('rejects the late response of a refresh after another refresh publishes', async () => {
  const { metadata, observe, state } = fixture();
  const delayed = delayObservation();
  observe.mockImplementationOnce(delayed.observe);
  observe.mockResolvedValueOnce({ ...complete(), title: 'Newer tree' });

  const slow = refresh(metadata);
  await delayed.started;
  const newer = await refresh(metadata);
  delayed.release({ ...complete(), title: 'Older tree' });

  expect(newer).toMatchObject({ status: 'complete', generation: 1 });
  expect(await slow).toEqual(stale);
  expect(state.snapshot?.title).toBe('Newer tree');
  state.access = { ...access, root: movedRoot };
  expect(await metadata.execute(readRequest)).toEqual(stale);
});

it.each<[string, CommunityMetadataAccess | null, object]>([
  ['revoke or account disable', null, denied],
  ['root move', { ...fullIframeAccess, root: movedRoot }, stale],
  ['scope revision change', scoped({ ...embedScope, revision: 2 }), stale],
])('rechecks %s after the provider await', async (_name, current, outcome) => {
  const { metadata, state, observe, publish, findAllowed } = fixture();
  const delayed = delayObservation();
  state.access = fullIframeAccess;
  observe.mockImplementationOnce(delayed.observe);

  const pending = refresh(metadata);
  await delayed.started;
  state.access = current;
  delayed.release(complete([childEvidence]));

  expect(await pending).toEqual(outcome);
  expect(publish).not.toHaveBeenCalled();
  expect(findAllowed).not.toHaveBeenCalled();
});

it('rechecks authority after the owner reads ACL before publication', async () => {
  const { metadata, observe, state, findAllowed, publish } = fixture();
  observe.mockResolvedValue(complete([childEvidence]));
  findAllowed.mockImplementationOnce(() => {
    state.access = null;
    return Promise.resolve([dialog]);
  });

  expect(await refresh(metadata)).toEqual(denied);
  expect(publish).not.toHaveBeenCalled();
});

it('opens a child by identity without reading the hierarchy or list', async () => {
  const { child, state, latest, observe } = fixture();
  state.access = { ...access, capability: null, membership: 'unknown' };

  const result = await child.execute(openRequest);

  expect(result).toEqual({
    status: 'opened',
    subject_id: dialog.subjectId,
    conversation_id: dialog.conversationId,
    dialog_generation: dialog.dialogGeneration,
  });
  expect(latest).not.toHaveBeenCalled();
  expect(observe).not.toHaveBeenCalled();
});

it.each<[string, readonly CommunityDialog[]]>([
  ['unknown or inaccessible', []],
  ['archived', [{ ...dialog, archived: true }]],
  ['direct', [{ ...dialog, kind: 'direct' }]],
  ['foreign tenant', [{ ...dialog, account: otherTenant }]],
  ['foreign account', [{ ...dialog, account: otherAccount }]],
  ['forged ID', [{ ...dialog, childId: 'fixture:wrong' }]],
  ['ambiguous identity', [dialog, { ...dialog, subjectId: 'fixture:second-subject' }]],
])('keeps an %s child closed', async (_name, matches) => {
  const { child, findAllowed } = fixture();
  findAllowed.mockResolvedValue(matches);

  expect(await child.execute(openRequest)).toEqual(denied);
});

it('uses only the current iframe subject and scope revision', async () => {
  const { child, state, findAllowed } = fixture();
  state.access = iframeAccess;
  expect(await child.execute(openRequest)).toMatchObject({ status: 'opened' });
  findAllowed.mockResolvedValueOnce([{ ...dialog, subjectId: 'fixture:neighbor' }]);
  expect(await child.execute(openRequest)).toEqual(denied);
  findAllowed.mockImplementationOnce(() => {
    state.access = scoped({ ...dialogScope, revision: 2 });
    return Promise.resolve([dialog]);
  });

  expect(await child.execute(openRequest)).toEqual(denied);
});

it('rejects caller-supplied authority', async () => {
  const { child, metadata, findAllowed } = fixture();

  expect(await child.execute({ ...openRequest, proof: {} })).toEqual(denied);
  expect(await metadata.execute({ ...readRequest, proof: {} })).toEqual(denied);
  expect(findAllowed).not.toHaveBeenCalled();
});
