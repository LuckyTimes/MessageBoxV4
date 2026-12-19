import { describe, expect, it } from 'vitest';

// Stage A has no transport, environment switch or hook for a provider client.
const binding = [
  'caseId',
  'provider',
  'direction',
  'operation',
  'tenant',
  'account',
  'recipient',
  'operator',
  'counterpart',
  'role',
  'surface',
  'origin',
  'session',
  'generation',
  'build',
  'runner',
  'matrix',
] as const;

type Scope = Readonly<Record<(typeof binding)[number], string>>;

type Grant = {
  readonly state: 'pending' | 'denied' | 'revoked' | 'approved';
  readonly reference: string;
  readonly scope: Scope;
  readonly from: number;
  readonly until: number;
  readonly limit: number;
};

type Attempt = {
  readonly mode: 'fixture' | 'live';
  readonly scope: Scope;
  readonly now: number;
  readonly dependenciesReady: boolean;
  readonly operatorsReady: boolean;
  readonly accessCurrent: boolean;
  readonly support: true | false | 'unknown';
  readonly previous: 'none' | 'accepted' | 'unknown';
};

function matches(expected: Scope, actual: Scope): boolean {
  return binding.every((key) => expected[key].trim() !== '' && expected[key] === actual[key]);
}

function inWindow(grant: Grant, now: number): boolean {
  return (
    Number.isSafeInteger(grant.from) &&
    Number.isSafeInteger(grant.until) &&
    Number.isSafeInteger(now) &&
    grant.from <= now &&
    now < grant.until
  );
}

function eligible(attempt: Attempt): boolean {
  return (
    attempt.mode === 'fixture' &&
    attempt.dependenciesReady === true &&
    attempt.operatorsReady === true &&
    attempt.accessCurrent === true &&
    attempt.support === true &&
    attempt.previous === 'none'
  );
}

// One dedicated grant and recorder per case. Only redacted case labels can be recorded.
class OfflineRecorder {
  readonly events: string[] = [];

  select(grant: Grant | undefined, attempt: Attempt) {
    if (!grant || grant.state !== 'approved' || !grant.reference.trim()) return 'blocked_external';
    if (!inWindow(grant, attempt.now) || !matches(grant.scope, attempt.scope)) {
      return 'blocked_external';
    }
    if (!Number.isSafeInteger(grant.limit) || grant.limit <= this.events.length) {
      return 'blocked_external';
    }
    if (!eligible(attempt)) return 'blocked_external';

    this.events.push(attempt.scope.caseId);
    return 'recorded_fixture';
  }
}

const recovery: Scope = {
  caseId: 'WA-A03',
  provider: 'whatsapp',
  direction: 'not_applicable',
  operation: 'auth_get',
  tenant: 'A',
  account: 'WA-A',
  recipient: 'WA-B',
  operator: 'op-A',
  counterpart: 'op-B',
  role: 'tenant_admin',
  surface: 'cabinet',
  origin: 'origin-A',
  session: 'session-A',
  generation: 'g1',
  build: 'fixture-build',
  runner: 'fixture-runner',
  matrix: 'MB4-103-A1',
};

const grant: Grant = {
  state: 'approved',
  reference: 'fixture-only',
  scope: recovery,
  from: 100,
  until: 200,
  limit: 2,
};

const attempt: Attempt = {
  mode: 'fixture',
  scope: recovery,
  now: 100,
  dependenciesReady: true,
  operatorsReady: true,
  accessCurrent: true,
  support: true,
  previous: 'none',
};

const protectedOperations = [
  'auth_get',
  'qr_start',
  'qr_refresh',
  'qr_confirm',
  'credentials',
  'connect',
  'recover',
  'resolve',
  'upload',
  'send',
  'receive',
  'download',
  'receipt',
  'prepare',
  'claim',
  'ticket',
  'start',
  'answer',
  'renew',
  'hangup',
];

describe('MB4-103 A · offline selection before provider I/O', () => {
  it.each(protectedOperations)('G01 blocks %s before recording without a grant', (operation) => {
    const recorder = new OfflineRecorder();
    const scope = { ...recovery, operation };

    expect(recorder.select(undefined, { ...attempt, scope })).toBe('blocked_external');
    expect(recorder.events).toEqual([]);
  });

  it.each(['pending', 'denied', 'revoked'] as const)('G02 refuses %s authority', (state) => {
    const recorder = new OfflineRecorder();

    expect(recorder.select({ ...grant, state }, attempt)).toBe('blocked_external');
    expect(recorder.events).toEqual([]);
  });

  it.each([99, 200, 201, Number.NaN])('G02 refuses an invalid time %s', (now) => {
    const recorder = new OfflineRecorder();

    expect(recorder.select(grant, { ...attempt, now })).toBe('blocked_external');
    expect(recorder.events).toEqual([]);
  });

  it.each(binding)('G03 refuses a substituted %s', (key) => {
    const recorder = new OfflineRecorder();
    const scope = { ...recovery, [key]: 'different' };

    expect(recorder.select(grant, { ...attempt, scope })).toBe('blocked_external');
    expect(recorder.events).toEqual([]);
  });

  it('G03 rejects an empty recipient even when both sides agree', () => {
    const recorder = new OfflineRecorder();
    const scope = { ...recovery, recipient: ' ' };

    expect(recorder.select({ ...grant, scope }, { ...attempt, scope })).toBe('blocked_external');
    expect(recorder.events).toEqual([]);
  });

  it.each([
    { reference: '' },
    { from: 200, until: 100 },
    { until: Number.POSITIVE_INFINITY },
    { limit: 0 },
    { limit: 1.5 },
  ])('G04 rejects invalid grant fields %j', (change) => {
    const recorder = new OfflineRecorder();

    expect(recorder.select({ ...grant, ...change }, attempt)).toBe('blocked_external');
    expect(recorder.events).toEqual([]);
  });

  it.each([
    { mode: 'live' },
    { operatorsReady: false },
    { dependenciesReady: false },
    { accessCurrent: false },
    { support: false },
    { support: 'unknown' },
  ] as const)('G04 blocks an ineligible request %j', (change) => {
    const recorder = new OfflineRecorder();

    expect(recorder.select(grant, { ...attempt, ...change })).toBe('blocked_external');
    expect(recorder.events).toEqual([]);
  });

  it('G05 rechecks revocation and expiry before a second recovery read', () => {
    const recorder = new OfflineRecorder();

    expect(recorder.select(grant, attempt)).toBe('recorded_fixture');
    expect(recorder.select({ ...grant, state: 'revoked' }, attempt)).toBe('blocked_external');
    expect(recorder.select(grant, { ...attempt, now: 200 })).toBe('blocked_external');
    expect(recorder.events).toEqual(['WA-A03']);
  });

  it('G05 enforces the decision budget even inside the authorized window', () => {
    const recorder = new OfflineRecorder();
    const single = { ...grant, limit: 1 };

    expect(recorder.select(single, attempt)).toBe('recorded_fixture');
    expect(recorder.select(single, { ...attempt, now: 199 })).toBe('blocked_external');
    expect(recorder.events).toEqual(['WA-A03']);
  });

  it('G05 refuses a Telegram send after access changes between steps', () => {
    const recorder = new OfflineRecorder();
    const scope = {
      ...recovery,
      caseId: 'TG-S01',
      provider: 'telegram',
      account: 'TG-A',
      recipient: 'TG-B',
      role: 'manager',
      operation: 'send',
      direction: 'outgoing',
    };
    const plan = { ...grant, scope };
    const current = { ...attempt, scope };

    expect(recorder.select(plan, current)).toBe('recorded_fixture');
    expect(recorder.select(plan, { ...current, accessCurrent: false })).toBe('blocked_external');
    expect(recorder.events).toEqual(['TG-S01']);
  });

  it.each(['accepted', 'unknown'] as const)('G06 prevents a second start after %s', (previous) => {
    const recorder = new OfflineRecorder();
    const scope = {
      ...recovery,
      caseId: 'MX-C02',
      provider: 'max',
      account: 'MX-A',
      recipient: 'MX-B',
      role: 'manager',
      operation: 'start',
      direction: 'outgoing',
    };
    const plan = { ...grant, scope };

    expect(recorder.select(plan, { ...attempt, scope })).toBe('recorded_fixture');
    expect(recorder.select(plan, { ...attempt, scope, previous })).toBe('blocked_external');
    expect(recorder.events).toEqual(['MX-C02']);
  });
});
