import { vi, type Mock } from 'vitest';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ReadWhatsAppCommunity,
  type WhatsAppCommunityAccount,
  type WhatsAppCommunityAccounts,
  type WhatsAppCommunityAuthority,
  type WhatsAppCommunitySelection,
} from '../../src/modules/connections/application/whatsapp-community-observation.js';
import type {
  ProviderCapabilityTransport,
  ServerBoundAccount,
} from '../../src/modules/connections/domain/provider-contract.js';
import { ProviderContractAdapter } from '../../src/modules/connections/infrastructure/provider-contract-adapter.js';
import {
  VerifiedWhatsAppCommunityObserver,
  type WhatsAppCommunityRuntime,
} from '../../src/modules/connections/infrastructure/whatsapp-community-observer.js';

export const tenant = '92a6cb1f-a8b0-42e3-9c1b-36c45fa45b1f';
export const accountA = '89b84981-9b8d-40fc-a519-0b2ecaf0bf45';
export const accountB = '3f031a76-ed06-4ae4-9411-3c3acc7c4c28';
const actor = '7cacebd6-922b-4342-a1dc-abcc37286ddf';
export const rootId = '120363000000001021@g.us';
export const childId = '120363000000001022@g.us';
export const observerId = 'fixture-wa-communities';
export const runtimeEpoch = 'epoch-42';
export type RuntimeSelection = Parameters<WhatsAppCommunityRuntime['observe']>[0];

export function communityAccount(accountId: string): WhatsAppCommunityAccount {
  const capabilityRoute = {
    provider: 'whatsapp' as const,
    tenantId: tenant,
    accountId,
    connectorId: 'synthetic-wa',
    companyId: 'synthetic-tenant',
    nativeAccountId: accountId,
    profile: 'v3:c5148946340d06c9549ea3a539daab723c88fad5:whatsapp',
    accountGeneration: 4,
    configVersion: 6,
    resourceRevision: 8,
  };
  return {
    actorId: actor,
    route: { ...capabilityRoute, nativeIdentityFingerprint: 'a'.repeat(64) },
    binding: {
      ...capabilityRoute,
      enabled: true,
      connected: true,
      privateCredentialRef: 'synthetic-private-ref',
    },
  };
}

type MemberState = 'joined' | 'not_joined';
interface SelfMembership {
  id: string;
  state: MemberState;
  evidence: 'exact_account_self';
}
interface FixtureChild {
  id: string;
  parentId: string;
  kind: 'group';
  title: string;
  membership: SelfMembership;
}
interface FixtureTree {
  status: 'complete';
  listing: 'exhausted';
  listedCount: number;
  root: { id: string; kind: 'community'; title: string; membership: SelfMembership };
  children: FixtureChild[];
}

export const selfMembership = (id: string, state: MemberState = 'joined'): SelfMembership => ({
  id,
  state,
  evidence: 'exact_account_self',
});

export const child = (id: string = childId): FixtureChild => ({
  id,
  parentId: rootId,
  kind: 'group',
  title: 'Synthetic child',
  membership: selfMembership(id),
});

export function complete(
  selection: RuntimeSelection,
): RuntimeSelection & { schemaVersion: 1; observationRevision: number; tree: FixtureTree } {
  return {
    ...selection,
    schemaVersion: 1,
    observationRevision: 37,
    tree: {
      status: 'complete',
      listing: 'exhausted',
      listedCount: 1,
      root: {
        id: rootId,
        kind: 'community',
        title: 'Synthetic root',
        membership: selfMembership(rootId),
      },
      children: [child()],
    },
  };
}

export function reportWithTree(
  selection: RuntimeSelection,
  transform: (tree: FixtureTree) => unknown,
): Promise<unknown> {
  const report = complete(selection);
  return Promise.resolve({ ...report, tree: transform(report.tree) });
}

export const invalid = { schemaVersion: 1, status: 'unknown', reason: 'invalid_observation' };
export const unknownMembership = { schemaVersion: 1, status: 'unknown', reason: 'membership' };
export const denied = { schemaVersion: 1, status: 'unavailable', reason: 'authority_unavailable' };

const rawCapabilities = {
  qr_auth: null,
  resolve_phone: null,
  resolve_username: null,
  start_conversation: null,
  history: null,
  documents: null,
  delivery_receipts: null,
  read_receipts: null,
  max_document_bytes: null,
  max_text_chars: null,
  allowed_mime_types: null,
  group_metadata: true,
};

interface FixtureGrant {
  active: boolean;
  rootRevision: number;
  authorizationRevision: string;
  validUntilMs: number;
}
interface CommunityFixture {
  request: WhatsAppCommunitySelection;
  reader: ReadWhatsAppCommunity;
  load: Mock<WhatsAppCommunityAccounts['load']>;
  grant: FixtureGrant;
  assertGrant: Mock<(selection: WhatsAppCommunitySelection) => void>;
  current: Mock<WhatsAppCommunityRuntime['current']>;
  observe: Mock<WhatsAppCommunityRuntime['observe']>;
  readCapabilities: Mock<ProviderCapabilityTransport['readCapabilities']>;
  support: Map<string, boolean | null>;
}

function capabilityLookup(support: ReadonlyMap<string, boolean | null>) {
  return vi.fn<ProviderCapabilityTransport['readCapabilities']>((binding: ServerBoundAccount) =>
    Promise.resolve({
      status: 'observed' as const,
      envelope: {
        provider: binding.provider,
        accountId: binding.accountId,
        companyId: binding.companyId,
        profile: binding.profile,
        payload: {
          ...rawCapabilities,
          ...(support.has(binding.accountId) && {
            group_hierarchy: support.get(binding.accountId),
          }),
        },
      },
    }),
  );
}

function scopeAuthority(
  authorization: object,
  grant: FixtureGrant,
  assertGrant: (selection: WhatsAppCommunitySelection) => void,
): WhatsAppCommunityAuthority {
  return {
    withCurrent(selection, _signal, read) {
      assertGrant(selection);
      const scope: TransactionScope = Object.freeze({
        tenantId: tenant,
        operationId: 'synthetic-read',
        locks: [],
      });
      return read(scope, {
        admission: authorization,
        tenantId: tenant,
        actorId: actor,
        accountId: selection.accountId,
        rootId,
        rootRevision: grant.rootRevision,
        authorizationRevision: grant.authorizationRevision,
        validUntilMs: grant.validUntilMs,
      });
    },
  };
}

export function communityFixture(): CommunityFixture {
  const authorization = Object.freeze({});
  const request = Object.freeze({ authorization, accountId: accountA, rootId });
  const grant = {
    active: true,
    rootRevision: 9,
    authorizationRevision: 'b'.repeat(64),
    validUntilMs: Date.now() + 60_000,
  };
  const assertGrant = vi.fn((selection: WhatsAppCommunitySelection) => {
    if (selection.authorization !== authorization || !grant.active)
      throw new Error('Synthetic ACL denial');
  });
  const authority = scopeAuthority(authorization, grant, assertGrant);
  const load = vi.fn((_scope: TransactionScope, _admission: unknown, accountId: string) =>
    Promise.resolve(communityAccount(accountId)),
  );
  const accounts: WhatsAppCommunityAccounts = { load };
  const support = new Map<string, boolean | null>([
    [accountA, true],
    [accountB, false],
  ]);
  const readCapabilities = capabilityLookup(support);
  const capabilities = new ProviderContractAdapter({ readCapabilities }, [
    { operation: 'community.hierarchy', chatKind: 'group', direction: 'not_applicable' },
    { operation: 'community.hierarchy', chatKind: 'channel', direction: 'not_applicable' },
  ]);
  const current = vi.fn<WhatsAppCommunityRuntime['current']>((route) =>
    Promise.resolve({ route, observerId, runtimeEpoch }),
  );
  const observe = vi.fn<WhatsAppCommunityRuntime['observe']>((selection) =>
    Promise.resolve(complete(selection)),
  );
  const reader = new ReadWhatsAppCommunity(
    authority,
    accounts,
    capabilities,
    new VerifiedWhatsAppCommunityObserver({ observerId, current, observe }),
  );
  return { request, reader, load, grant, assertGrant, current, observe, readCapabilities, support };
}

export const activeSignal = (): AbortSignal => new AbortController().signal;

export const invalidReports = [
  [
    'other account binding',
    (s: RuntimeSelection) => ({
      ...complete(s),
      target: { ...s.target, route: communityAccount(accountB).route },
    }),
  ],
  [
    'stale configuration',
    (s: RuntimeSelection) => ({
      ...complete(s),
      target: { ...s.target, route: { ...s.target.route, configVersion: 5 } },
    }),
  ],
  [
    'stale authorization',
    (s: RuntimeSelection) => ({
      ...complete(s),
      target: { ...s.target, authorizationRevision: 'c'.repeat(64) },
    }),
  ],
  [
    'stale root revision',
    (s: RuntimeSelection) => ({ ...complete(s), target: { ...s.target, rootRevision: 8 } }),
  ],
  [
    'wrong provenance',
    (s: RuntimeSelection) => ({ ...complete(s), observerId: 'unregistered-observer' }),
  ],
  ['other invocation', (s: RuntimeSelection) => ({ ...complete(s), observationId: accountB })],
  ['wrong version', (s: RuntimeSelection) => ({ ...complete(s), schemaVersion: 2 })],
  ['private field', (s: RuntimeSelection) => ({ ...complete(s), sender: 'synthetic sender' })],
] as const;

export const invalidChildren = [
  ['wrong parent', [{ ...child(), parentId: '120363000000001099@g.us' }]],
  ['self link', [child(rootId)]],
  ['repeated child', [child(), child()]],
  ['different membership target', [{ ...child(), membership: selfMembership(rootId) }]],
  ['phone peer', [child('15550000000@s.whatsapp.net')]],
  ['overlong group ID', [child('9'.repeat(124) + '@g.us')]],
] as const;
