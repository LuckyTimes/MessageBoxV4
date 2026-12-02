import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import {
  MessageBoxContactBindingResponse,
  MessageBoxDeletionCommandResponse,
  MessageBoxDeletionPreviewResponse,
  MessageBoxLocalSessionResponse,
  MessageBoxProviderAccountResponse,
  MessageBoxTransferResponse,
  MessageBoxTransferStateResponse,
} from '@app/contracts';
import type { Tenant, TenantIsolationCorpus } from './tenant-isolation-corpus.js';
import {
  bindingInput,
  changeMembership,
  createStaff,
  firstRoute,
  error,
  expectErrorCode,
  http,
  login,
  membership,
  read,
  session,
  subjectPath,
  transfer,
  update,
  type RequestHeaders,
} from './tenant-isolation-fixture.js';

async function transferWithin(corpus: TenantIsolationCorpus, own: Tenant): Promise<void> {
  const subject = await corpus.freshSubject(own, 'contact');
  const actor = own.supervisor.headers;
  const request = http('GET', subjectPath(subject.id, 'transfer-state'), actor);
  const initial = await read(request, 200, MessageBoxTransferStateResponse);
  expect(initial.current.responsibility).toEqual({ state: 'none' });
  expect(initial.targets).toContainEqual(expect.objectContaining({ id: own.historical.id }));
  const result = await read(
    transfer(actor, initial.current, own.historical.id),
    200,
    MessageBoxTransferResponse,
  );
  expect(result.status).toBe('access_revoked');
  await error(http('GET', subjectPath(subject.id, 'session'), actor), 404);
  const persisted = await session(own.owner.headers, subject.id);
  expect(persisted).toMatchObject({
    current_group_id: own.historical.id,
    assignment_version: initial.current.assignment_version + 1,
  });
}

async function transferForeign(
  corpus: TenantIsolationCorpus,
  own: Tenant,
  other: Tenant,
): Promise<void> {
  const actor = own.manager.headers;
  const initial = await session(actor, own.subject.id);
  const post = (id: string) => transfer(actor, initial, id);
  await corpus.expectForeignAndUnknownError(post, other.current.id, 404);
}

async function archiveWithin(corpus: TenantIsolationCorpus, own: Tenant): Promise<void> {
  const subject = await corpus.freshSubject(own, 'contact');
  const actor = own.owner.headers;
  const request = http('GET', subjectPath(subject.id, 'deletion-preview'), actor);
  const preview = await read(request, 200, MessageBoxDeletionPreviewResponse);
  expect(preview.available_operations).toEqual(['archive']);
  const archive = (headers: RequestHeaders) =>
    http('POST', subjectPath(subject.id, 'deletion-commands'), headers, {
      operation: 'archive',
      idempotency_key: randomUUID(),
      deletion_version: preview.deletion_version,
    });
  await corpus.unchanged(async () => {
    await expectErrorCode(archive(own.manager.headers), 404, 'RESOURCE_UNAVAILABLE');
  });
  const result = await read(archive(actor), 200, MessageBoxDeletionCommandResponse);
  expect(result.current).toMatchObject({
    archived: true,
    dialog_generation: preview.dialog_generation + 1,
  });
}

async function bindWithin(corpus: TenantIsolationCorpus, own: Tenant): Promise<void> {
  const source = await corpus.freshSubject(own, 'conversation');
  const target = await corpus.freshSubject(own, 'contact');
  const actor = own.manager.headers;
  const route = firstRoute(source);
  const input = await bindingInput(actor, source, target, actor);
  const request = http('POST', 'conversations/' + route.id + '/bind', actor, input);
  const result = await read(request, 200, MessageBoxContactBindingResponse);
  expect(result).toMatchObject({
    status: 'bound',
    outcome: { conversation_id: route.id, target_subject_id: target.id },
  });
}

async function bindForeign(
  corpus: TenantIsolationCorpus,
  own: Tenant,
  other: Tenant,
): Promise<void> {
  const source = await corpus.freshSubject(own, 'conversation'),
    actor = own.manager.headers;
  const body = await bindingInput(actor, source, other.subject, other.manager.headers);
  const post = (contactId: string) =>
    http('POST', 'conversations/' + firstRoute(source).id + '/bind', actor, {
      ...body,
      target: { ...body.target, contact_id: contactId },
    });
  await corpus.expectForeignAndUnknownError(post, other.subject.id, 404);
}

async function bindForeignAccount(
  corpus: TenantIsolationCorpus,
  own: Tenant,
  other: Tenant,
): Promise<void> {
  const source = await corpus.freshSubject(own, 'conversation'),
    actor = own.manager.headers;
  const body = await bindingInput(actor, source, own.subject, actor);
  const post = (accountId: string) =>
    http('POST', 'conversations/' + firstRoute(source).id + '/bind', actor, {
      ...body,
      account_id: accountId,
    });
  await corpus.expectForeignAndUnknownError(post, other.account.id, 409);
}

async function accountForeign(
  corpus: TenantIsolationCorpus,
  own: Tenant,
  other: Tenant,
): Promise<void> {
  const readAccount = (id: string) =>
    http('GET', 'provider-accounts/' + id, own.tenantAdmin.headers);
  const current = await read(readAccount(own.account.id), 200, MessageBoxProviderAccountResponse);
  expect(current.id).toBe(own.account.id);
  await corpus.expectForeignAndUnknownError(readAccount, other.account.id, 404);
}

type MutationCase = readonly [
  name: string,
  execute: (corpus: TenantIsolationCorpus, own: Tenant, other: Tenant) => Promise<void>,
];

export const mutationCases: readonly MutationCase[] = [
  ['T04 a non-owner changes to a local group and loses the old view', transferWithin],
  ['T04 archive requires an administrator of a visible subject', archiveWithin],
  ['T04 a manager binds a same-group conversation to a local contact', bindWithin],
  ['T05 a foreign target group and an unknown group deny equally', transferForeign],
  ['T05 a foreign contact and an unknown contact deny equally in bind', bindForeign],
  ['T05 a foreign account and an unknown account conflict equally in bind', bindForeignAccount],
  ['T05 own account read succeeds and foreign and unknown accounts deny equally', accountForeign],
];

export async function preserveLastOwner(
  corpus: TenantIsolationCorpus,
  tenant: Tenant,
): Promise<void> {
  const { owner } = tenant;
  const original = await membership(owner.headers, owner.userId);
  const current = await changeMembership(owner.headers, owner.userId, {
    name: original.name + ' confirmed',
    expectedConfigVersion: original.configVersion,
  });
  expect(current).toMatchObject({
    id: owner.userId,
    enabled: true,
    hasOwnerGrant: true,
    role: 'tenant_admin',
    configVersion: (BigInt(original.configVersion) + 1n).toString(),
  });
  expect(await membership(owner.headers, owner.userId)).toEqual(current);
  const persisted = await corpus.storedMembership(owner);
  expect(persisted).toMatchObject({
    userId: owner.userId,
    membershipId: owner.membershipId,
    tenantId: owner.tenantId,
    userEnabled: true,
    membershipEnabled: true,
    configVersion: current.configVersion,
    authRevision: owner.authRevision,
    membershipRevision: owner.membershipRevision,
    credentialRevision: owner.credentialRevision,
  });
  expect(await corpus.activeOwnerIds(tenant.tenantId)).toEqual([owner.userId]);

  await corpus.unchanged(async () => {
    await expect(corpus.selfDisableAtDomain(owner, original.configVersion)).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
    });
    await expect(corpus.selfDisableAtDomain(owner, current.configVersion)).rejects.toMatchObject({
      code: 'LAST_OWNER',
    });
    for (const expectedConfigVersion of [original.configVersion, current.configVersion]) {
      const request = update(owner.headers, owner.userId, {
        enabled: false,
        expectedConfigVersion,
      });
      await expectErrorCode(request, 409, 'VERSION_CONFLICT');
    }
  });
  expect(await corpus.storedMembership(owner)).toEqual(persisted);
  expect(await corpus.activeOwnerIds(tenant.tenantId)).toEqual([owner.userId]);
  expect(await membership(owner.headers, owner.userId)).toEqual(current);
}

export async function revokeAdministrator(
  corpus: TenantIsolationCorpus,
  tenant: Tenant,
): Promise<void> {
  const { owner, manager, current } = tenant;
  const { member, input } = await createStaff(owner, 'tenant_admin', [current.id]);
  const formerAdmin = await login(input);
  const { headers } = formerAdmin;
  const before = await corpus.storedMembership(formerAdmin);
  expect(before).toMatchObject({
    userId: member.id,
    membershipId: formerAdmin.membershipId,
    tenantId: tenant.tenantId,
    configVersion: member.configVersion,
    authRevision: formerAdmin.authRevision,
  });
  expect(await membership(headers, member.id)).toEqual(member);

  const target = await membership(owner.headers, manager.userId);
  const control = await changeMembership(headers, target.id, {
    name: 'Pre-disable control',
    expectedConfigVersion: target.configVersion,
  });
  expect(control).toMatchObject({ id: target.id, name: 'Pre-disable control' });
  const disabled = await changeMembership(owner.headers, member.id, {
    enabled: false,
    expectedConfigVersion: before.configVersion,
  });
  const configVersion = (BigInt(before.configVersion) + 1n).toString();
  expect(disabled).toMatchObject({ id: member.id, enabled: false, configVersion });
  expect(await corpus.storedMembership(formerAdmin)).toEqual({
    ...before,
    userEnabled: false,
    membershipEnabled: false,
    configVersion: disabled.configVersion,
    membershipRevision: (BigInt(before.membershipRevision) + 1n).toString(),
    authRevision: (BigInt(before.authRevision) + 1n).toString(),
  });
  expect(await membership(owner.headers, manager.userId)).toEqual(control);

  await corpus.unchanged(async () => {
    await expectErrorCode(http('GET', 'memberships', headers), 401, 'SESSION_UNAVAILABLE');
    const patch = { name: 'Denied after disable', expectedConfigVersion: control.configVersion };
    await expectErrorCode(update(headers, control.id, patch), 401, 'SESSION_UNAVAILABLE');
  });
  await expectErrorCode(http('GET', 'auth/session', headers), 401, 'SESSION_UNAVAILABLE');
  const anonymous = await read(http('GET', 'auth/session'), 200, MessageBoxLocalSessionResponse);
  expect(anonymous).toEqual({ state: 'anonymous' });
  expect(await membership(owner.headers, manager.userId)).toEqual(control);
}

export async function ownerRace(corpus: TenantIsolationCorpus): Promise<void> {
  const [owner, additional] = await corpus.seedRaceOwners();
  const candidates = await Promise.all(
    [owner, additional].map(async (actor) => {
      const [directory, stored] = await Promise.all([
        membership(owner.headers, actor.userId),
        corpus.storedMembership(actor),
      ]);
      expect(directory).toMatchObject({
        id: actor.userId,
        configVersion: stored.configVersion,
        enabled: true,
        hasOwnerGrant: true,
      });
      expect(stored.membershipId).toBe(actor.membershipId);
      return { actor, directory, stored };
    }),
  );
  expect(await corpus.activeOwnerIds(owner.tenantId)).toEqual(
    [owner.userId, additional.userId].sort(),
  );

  const attempts = await Promise.all(
    candidates.map(async (candidate) => ({
      ...candidate,
      response: await update(candidate.actor.headers, candidate.actor.userId, {
        enabled: false,
        expectedConfigVersion: candidate.directory.configVersion,
      }),
    })),
  );
  expect(attempts.map(({ response }) => response.status).sort()).toEqual([200, 409]);
  const disabled = attempts.find(({ response }) => response.status === 200);
  const retained = attempts.find(({ response }) => response.status === 409);
  if (!disabled || !retained) throw new Error('Expected one disabled and one retained owner');

  expect(await corpus.activeOwnerIds(owner.tenantId)).toEqual([retained.actor.userId]);
  expect(await corpus.storedMembership(retained.actor)).toEqual(retained.stored);
  expect(await corpus.storedMembership(disabled.actor)).toMatchObject({
    userEnabled: false,
    membershipEnabled: false,
    configVersion: (BigInt(disabled.stored.configVersion) + 1n).toString(),
  });
  expect(await membership(retained.actor.headers, retained.actor.userId)).toEqual(
    retained.directory,
  );
  await expect(
    corpus.selfDisableAtDomain(retained.actor, retained.directory.configVersion),
  ).rejects.toMatchObject({ code: 'LAST_OWNER' });
  expect(await corpus.storedMembership(retained.actor)).toEqual(retained.stored);
  await expectErrorCode(Promise.resolve(retained.response), 409, 'VERSION_CONFLICT');
}
