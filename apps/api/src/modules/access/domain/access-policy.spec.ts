import { expect, it } from 'vitest';
import {
  canAccessSubject,
  canReadHistoricalFact,
  canUseBaseSendAccount,
  canUseSendAccount,
  canClaimGroup,
  canTransferToGroup,
  canBindSubjects,
  hasResponsibilityPermission,
  canAdministerSubject,
  type AccessActor,
  type SubjectAccessFacts,
  type HistoricalAccessFacts,
  type SendAccountFacts,
  type TransferReplyFacts,
} from './access-policy.js';
const manager: AccessActor = {
  tenantId: 'a',
  userId: 'u',
  role: 'manager',
  isTenantActive: true,
  isUserEnabled: true,
  isMembershipEnabled: true,
  groupIds: ['g1'],
  sendPolicy: { mode: 'inherit' },
};
const admin: AccessActor = { ...manager, role: 'tenant_admin', groupIds: [] };
const subject: SubjectAccessFacts = {
  tenantId: 'a',
  subjectId: 's',
  kind: 'conversation',
  currentGroupId: 'g1',
  conversationAccountGroupIds: ['g1'],
};
const unassigned: SubjectAccessFacts = { ...subject, currentGroupId: null };
const history: HistoricalAccessFacts = {
  tenantId: 'a',
  subjectId: 's',
  responsibility: null,
  historyGroupId: 'g1',
};
const account: SendAccountFacts = {
  tenantId: 'a',
  subjectId: 's',
  accountId: 'acc',
  conversationId: 'conv',
  groupIds: ['g1'],
};
const reply: TransferReplyFacts = {
  tenantId: 'a',
  subjectId: 's',
  accountId: 'acc',
  conversationId: 'conv',
};
const responsibility = { tenantId: 'a', subjectId: 's', ownerId: 'u', isActive: true };

it('requires current group membership for manager and supervisor', () => {
  expect(canAccessSubject(manager, subject)).toBe(true);
  expect(canAccessSubject({ ...manager, role: 'supervisor', groupIds: [] }, subject)).toBe(false);
});
it('restricts admin to its active tenant', () => {
  expect(canAccessSubject(admin, subject)).toBe(true);
  expect(canAccessSubject(admin, { ...subject, tenantId: 'b' })).toBe(false);
  expect(canAccessSubject({ ...admin, isTenantActive: false }, subject)).toBe(false);
});
it('denies disabled users and memberships', () => {
  expect(canAccessSubject({ ...manager, isUserEnabled: false }, subject)).toBe(false);
  expect(canAccessSubject({ ...manager, isMembershipEnabled: false }, subject)).toBe(false);
});
it('denies platform and unknown roles tenant content', () => {
  expect(canAccessSubject({ ...admin, role: 'platform_admin' }, subject)).toBe(false);
  expect(canAccessSubject({ ...admin, role: 'owner' }, subject)).toBe(false);
});
it('requires account group intersection for unassigned subjects', () => {
  expect(canAccessSubject(manager, unassigned)).toBe(true);
  expect(canAccessSubject(manager, { ...unassigned, conversationAccountGroupIds: ['g2'] })).toBe(
    false,
  );
});
it('requires current ACL before history ACL', () => {
  expect(canReadHistoricalFact(manager, { ...subject, currentGroupId: 'g2' }, history)).toBe(false);
});
it('does not expose historical group through current membership', () => {
  expect(canReadHistoricalFact(manager, subject, { ...history, historyGroupId: 'g2' })).toBe(false);
});
it('uses session group rather than message history group', () => {
  const sessionHistory = { ...history, responsibility: { sessionId: 'r', groupId: 'g2' } };

  expect(canReadHistoricalFact(manager, subject, sessionHistory)).toBe(false);
  expect(
    canReadHistoricalFact(manager, subject, {
      ...history,
      historyGroupId: 'g2',
      responsibility: { sessionId: 'r', groupId: 'g1' },
    }),
  ).toBe(true);
});
it('restricts sessionless NULL NULL exception to visible unassigned subject', () => {
  const nullHistory = { ...history, historyGroupId: null };

  expect(canReadHistoricalFact(manager, unassigned, nullHistory)).toBe(true);
  expect(canReadHistoricalFact(manager, subject, nullHistory)).toBe(false);
  expect(canReadHistoricalFact({ ...manager, groupIds: [] }, unassigned, nullHistory)).toBe(false);
});
it('does not apply NULL NULL exception when a session exists', () => {
  expect(
    canReadHistoricalFact(manager, unassigned, {
      ...history,
      historyGroupId: null,
      responsibility: { sessionId: 'r', groupId: null },
    }),
  ).toBe(false);
});
it('rejects foreign history association even for admin', () => {
  expect(canReadHistoricalFact(admin, subject, { ...history, subjectId: 'other' })).toBe(false);
  expect(canReadHistoricalFact(admin, subject, { ...history, tenantId: 'b' })).toBe(false);
});
it('requires actual base eligibility for inherit send', () => {
  expect(canUseSendAccount(manager, subject, account, null)).toBe(true);
  expect(canUseSendAccount(manager, subject, { ...account, groupIds: ['g2'] }, null)).toBe(false);
});
it('applies selected empty after administrator base bypass', () => {
  const selected: AccessActor = { ...admin, sendPolicy: { mode: 'selected', accountIds: [] } };

  expect(canUseBaseSendAccount(admin, account)).toBe(true);
  expect(canUseSendAccount(selected, subject, account, null)).toBe(false);
});
it('permits only the selected eligible account', () => {
  const selected: AccessActor = {
    ...manager,
    sendPolicy: { mode: 'selected', accountIds: ['acc'] },
  };

  expect(canUseSendAccount(selected, subject, account, null)).toBe(true);
  expect(canUseSendAccount(selected, subject, { ...account, accountId: 'other' }, null)).toBe(
    false,
  );
});
it('limits transfer reply exception to exact subject account and conversation', () => {
  const oldAccount = { ...account, groupIds: ['g2'] };

  expect(canUseBaseSendAccount(manager, oldAccount)).toBe(false);
  expect(canUseSendAccount(manager, subject, oldAccount, reply)).toBe(true);
  expect(
    canUseSendAccount(manager, subject, oldAccount, { ...reply, conversationId: 'other' }),
  ).toBe(false);
});
it('does not turn selected empty into inherit through a transfer reply', () => {
  const selected: AccessActor = { ...manager, sendPolicy: { mode: 'selected', accountIds: [] } };

  expect(canUseSendAccount(selected, subject, { ...account, groupIds: ['g2'] }, reply)).toBe(false);
});
it('rejects foreign send account associations', () => {
  expect(canUseSendAccount(admin, subject, { ...account, tenantId: 'b' }, reply)).toBe(false);
  expect(canUseSendAccount(admin, subject, { ...account, subjectId: 'other' }, reply)).toBe(false);
});
it('limits unassigned admin claim to actual conversation account groups', () => {
  expect(canClaimGroup(admin, unassigned, { tenantId: 'a', groupId: 'g1' })).toBe(true);
  expect(canClaimGroup(admin, unassigned, { tenantId: 'a', groupId: 'g2' })).toBe(false);
});
it('requires actor membership for unassigned nonadmin claim target', () => {
  const multiple = { ...unassigned, conversationAccountGroupIds: ['g1', 'g2'] };

  expect(canClaimGroup(manager, multiple, { tenantId: 'a', groupId: 'g2' })).toBe(false);
});
it('allows transfer outside actor membership but not outside tenant', () => {
  expect(canTransferToGroup(manager, subject, { tenantId: 'a', groupId: 'g2' })).toBe(true);
  expect(canTransferToGroup(admin, subject, { tenantId: 'b', groupId: 'g2' })).toBe(false);
});
it('allows same-group initial bind without owner and requires admin for rebind', () => {
  const target: SubjectAccessFacts = { ...subject, subjectId: 'contact', kind: 'contact' };

  expect(canBindSubjects(manager, subject, target)).toBe(true);
  expect(canBindSubjects(manager, { ...subject, kind: 'contact' }, target)).toBe(false);
  expect(canBindSubjects(admin, { ...subject, kind: 'contact' }, target)).toBe(true);
});
it('requires admin for cross-group bind even with both memberships', () => {
  const target: SubjectAccessFacts = {
    ...subject,
    subjectId: 'contact',
    kind: 'contact',
    currentGroupId: 'g2',
  };

  expect(canBindSubjects({ ...manager, groupIds: ['g1', 'g2'] }, subject, target)).toBe(false);
  expect(canBindSubjects(admin, subject, target)).toBe(true);
});
it('rejects self bind non-contact target and foreign tenant', () => {
  expect(canBindSubjects(admin, subject, { ...subject, kind: 'contact' })).toBe(false);
  expect(canBindSubjects(admin, subject, { ...subject, subjectId: 'other' })).toBe(false);
  expect(
    canBindSubjects(admin, subject, {
      ...subject,
      subjectId: 'other',
      kind: 'contact',
      tenantId: 'b',
    }),
  ).toBe(false);
});
it('does not impose admin ownership or send policy on claim takeover resume', () => {
  const selected: AccessActor = { ...manager, sendPolicy: { mode: 'selected', accountIds: [] } };

  expect(hasResponsibilityPermission(selected, subject, 'claim', null)).toBe(true);
  expect(
    hasResponsibilityPermission(selected, subject, 'takeover', {
      ...responsibility,
      ownerId: 'other',
    }),
  ).toBe(true);
  expect(hasResponsibilityPermission(selected, subject, 'resume_archived', null)).toBe(true);
  expect(canAdministerSubject(selected, subject)).toBe(false);
});
it('requires active exact ownership for admin close send and readmark', () => {
  expect(hasResponsibilityPermission(admin, subject, 'close', responsibility)).toBe(true);
  expect(
    hasResponsibilityPermission(admin, subject, 'close', { ...responsibility, ownerId: 'other' }),
  ).toBe(false);
  expect(
    hasResponsibilityPermission(admin, subject, 'send', { ...responsibility, isActive: false }),
  ).toBe(false);
  expect(
    hasResponsibilityPermission(admin, subject, 'readmark', {
      ...responsibility,
      subjectId: 'other',
    }),
  ).toBe(false);
});
it('denies unknown actions and foreign responsibility', () => {
  expect(hasResponsibilityPermission(admin, subject, 'unknown', responsibility)).toBe(false);
  expect(
    hasResponsibilityPermission(admin, subject, 'upload', { ...responsibility, tenantId: 'b' }),
  ).toBe(false);
});
