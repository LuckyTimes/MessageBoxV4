import { describe, expect, it } from 'vitest';
import { matchDialogCommand } from './dialog-command.js';
import type { DialogCommandOutcome } from './dialog-command.js';
import { transitionSession } from './dialog-sessions.js';
import type {
  ResponsibilitySnapshot,
  SessionSubjectSnapshot,
  SessionTransitionInput,
} from './dialog-sessions.js';

const subject: SessionSubjectSnapshot = {
  id: 'subject',
  tenantId: 'tenant',
  version: 2,
  assignmentVersion: 1,
  dialogGeneration: 3,
  currentGroupId: 'group',
  archivedAt: null,
};
const input: SessionTransitionInput = {
  action: 'start',
  actorUserId: 'actor',
  expectedVersion: 2,
  expectedGeneration: 3,
  allowedClaimGroupIds: ['group'],
  newSessionId: 'new',
  now: '2026-11-09T20:00:00.000Z',
};
const active: ResponsibilitySnapshot = {
  id: 'old',
  tenantId: 'tenant',
  subjectId: 'subject',
  ownerUserId: 'other',
  startedByUserId: 'other',
  groupId: 'historic',
  startedAt: '2026-11-09T19:00:00.000Z',
  endedAt: null,
  endedByUserId: null,
  closeReason: null,
};
describe('responsibility transitions', () => {
  it('starts one session and changes only subject version for assigned subject', () => {
    const result = transitionSession(subject, null, input);

    expect(result.subject).toEqual({ ...subject, version: 3 });
    expect(result.opened).toMatchObject({ id: 'new', ownerUserId: 'actor', groupId: 'group' });
    expect(result.attachPendingToSessionId).toBe('new');
  });
  it('rejects ordinary start against another active owner', () => {
    expect(() => transitionSession(subject, active, input)).toThrow('Refresh');
  });
  it('atomically describes takeover without replacing the old historical group or author', () => {
    const result = transitionSession(subject, active, { ...input, action: 'takeover' });

    expect(result.closed).toEqual({
      ...active,
      endedAt: input.now,
      endedByUserId: 'actor',
      closeReason: 'takeover',
    });
    expect(result.opened?.groupId).toBe('group');
    expect(active.endedAt).toBeNull();
  });
});
describe('responsibility transitions', () => {
  it('keeps own active start a no-op after fresh expected versions', () => {
    const result = transitionSession(subject, { ...active, ownerUserId: 'actor' }, input);

    expect(result.changed).toBe(false);
    expect(result.subject.version).toBe(2);
    expect(result.opened).toBeNull();
  });
  it('rejects stale versions even for an own active no-op', () => {
    expect(() =>
      transitionSession(
        subject,
        { ...active, ownerUserId: 'actor' },
        { ...input, expectedVersion: 1 },
      ),
    ).toThrow('Refresh');
  });
  it('closes only own active responsibility and preserves history', () => {
    const result = transitionSession(
      subject,
      { ...active, ownerUserId: 'actor' },
      { ...input, action: 'close', expectedSessionId: 'old' },
    );

    expect(result.closed).toMatchObject({ closeReason: 'closed', groupId: 'historic' });
    expect(result.opened).toBeNull();
    expect(result.attachPendingToSessionId).toBeNull();
  });
  it('rejects close of somebody else even for an otherwise permitted actor', () => {
    expect(() => transitionSession(subject, active, { ...input, action: 'close' })).toThrow(
      'Refresh',
    );
  });
  it('rejects a repeated close using a new command key after closure', () => {
    expect(() => transitionSession(subject, null, { ...input, action: 'close' })).toThrow(
      'Refresh',
    );
  });
});
describe('responsibility transitions', () => {
  it('assigns only an eligible chosen group and requests initial pending history fill', () => {
    const result = transitionSession({ ...subject, currentGroupId: null }, null, {
      ...input,
      claimGroupId: 'group',
    });

    expect(result.subject.assignmentVersion).toBe(2);
    expect(result.initialHistoryGroupId).toBe('group');
  });
  it('rejects a missing claim group', () => {
    expect(() => transitionSession({ ...subject, currentGroupId: null }, null, input)).toThrow(
      'Choose',
    );
  });
  it('rejects a claim group outside the freshly authorized candidates', () => {
    expect(() =>
      transitionSession({ ...subject, currentGroupId: null }, null, {
        ...input,
        claimGroupId: 'foreign',
      }),
    ).toThrow('Choose');
  });
  it('keeps optional assignment compatibility but rejects supplied stale assignment', () => {
    expect(() =>
      transitionSession(subject, null, { ...input, expectedAssignmentVersion: 0 }),
    ).toThrow('Refresh');
  });
  it('rejects a stale dialog generation independently of subject version', () => {
    expect(() => transitionSession(subject, null, { ...input, expectedGeneration: 2 })).toThrow(
      'Refresh',
    );
  });
  it('does not implicitly resume archived dialogue', () => {
    expect(() => transitionSession({ ...subject, archivedAt: input.now }, null, input)).toThrow(
      'Refresh',
    );
  });
});
describe('responsibility transitions', () => {
  it('rejects a supplied mismatched session on close', () => {
    expect(() =>
      transitionSession(
        subject,
        { ...active, ownerUserId: 'actor' },
        { ...input, action: 'close', expectedSessionId: 'different' },
      ),
    ).toThrow('Refresh');
  });
  it('rejects a foreign tenant active session', () => {
    expect(() => transitionSession(subject, { ...active, tenantId: 'foreign' }, input)).toThrow(
      'Refresh',
    );
  });
});

const command = {
  tenantId: 'tenant',
  actorUserId: 'actor',
  clientKey: 'same-key',
  operation: 'session:subject',
  requestHash: 'hash',
  subjectId: 'subject',
  resultId: 'subject',
  result: {
    kind: 'session',
    subjectId: 'subject',
    sessionId: 'new',
    ownerUserId: 'actor',
    subjectVersion: 3,
    assignmentVersion: 1,
    dialogGeneration: 3,
    currentGroupId: 'group',
  },
} satisfies DialogCommandOutcome;
describe('shared command identity', () => {
  it('accepts the same operation and payload without replacing its stored outcome', () => {
    expect(() => {
      matchDialogCommand(command, command);
    }).not.toThrow();
    expect(command.result.sessionId).toBe('new');
  });
  it('rejects key reuse across operations', () => {
    expect(() => {
      matchDialogCommand(command, { ...command, operation: 'send' });
    }).toThrow('different');
  });
  it('rejects key reuse for a different payload', () => {
    expect(() => {
      matchDialogCommand(command, { ...command, requestHash: 'changed' });
    }).toThrow('different');
  });
  it('rejects a tenant-mismatched command row', () => {
    expect(() => {
      matchDialogCommand(command, { ...command, tenantId: 'foreign' });
    }).toThrow('different');
  });
});
