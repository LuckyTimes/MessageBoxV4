import { describe, expect, it } from 'vitest';
import { InvalidSendSelectionError, SendPolicy } from './groups-policy.js';

describe('SendPolicy', () => {
  it('preserves explicit selected-empty even without available grants', () => {
    const policy = SendPolicy.create({ mode: 'selected', accountIds: [] }, []);

    expect(policy.snapshot).toEqual({ mode: 'selected', accountIds: [] });
  });

  it('preserves inherit when all authorization grants are revoked', () => {
    const policy = SendPolicy.create({ mode: 'inherit' }, ['account-a']);

    expect(policy.pruneRevokedAccounts([]).snapshot).toEqual({ mode: 'inherit' });
  });

  it('rejects the whole selection when one account is unauthorized', () => {
    expect(() =>
      SendPolicy.create({ mode: 'selected', accountIds: ['account-a', 'account-b'] }, [
        'account-a',
      ]),
    ).toThrow(InvalidSendSelectionError);
  });

  it('rejects duplicate account IDs rather than silently accepting a reduced batch', () => {
    expect(() =>
      SendPolicy.create({ mode: 'selected', accountIds: ['account-a', 'account-a'] }, [
        'account-a',
      ]),
    ).toThrow(InvalidSendSelectionError);
  });

  it('rejects an empty account identifier even if bad owner facts include it', () => {
    expect(() => SendPolicy.create({ mode: 'selected', accountIds: [''] }, [''])).toThrow(
      InvalidSendSelectionError,
    );
  });

  it('prunes revoked accounts while retaining authorized selections and selected mode', () => {
    const policy = SendPolicy.create({ mode: 'selected', accountIds: ['account-a', 'account-b'] }, [
      'account-a',
      'account-b',
    ]);

    expect(policy.pruneRevokedAccounts(['account-b']).snapshot).toEqual({
      mode: 'selected',
      accountIds: ['account-b'],
    });
    expect(policy.snapshot).toEqual({
      mode: 'selected',
      accountIds: ['account-a', 'account-b'],
    });
  });

  it('retains selected-empty after the last selected authorization is revoked', () => {
    const policy = SendPolicy.create({ mode: 'selected', accountIds: ['account-a'] }, [
      'account-a',
    ]);

    expect(policy.pruneRevokedAccounts([]).snapshot).toEqual({ mode: 'selected', accountIds: [] });
  });

  it('does not add newly granted accounts to an explicit selection', () => {
    const policy = SendPolicy.create({ mode: 'selected', accountIds: ['account-a'] }, [
      'account-a',
    ]);

    expect(policy.pruneRevokedAccounts(['account-a', 'account-b']).snapshot).toEqual({
      mode: 'selected',
      accountIds: ['account-a'],
    });
  });

  it('copies caller arrays so later input mutation cannot change persisted intent', () => {
    const ids = ['account-a'];
    const policy = SendPolicy.create({ mode: 'selected', accountIds: ids }, ['account-a']);
    ids.push('account-b');

    expect(policy.snapshot).toEqual({ mode: 'selected', accountIds: ['account-a'] });
  });

  it('keeps opaque identifiers unchanged rather than normalizing their spelling', () => {
    const policy = SendPolicy.create({ mode: 'selected', accountIds: ['Account-A'] }, [
      'Account-A',
    ]);

    expect(policy.snapshot).toEqual({ mode: 'selected', accountIds: ['Account-A'] });
    expect(policy.pruneRevokedAccounts(['account-a']).snapshot).toEqual({
      mode: 'selected',
      accountIds: [],
    });
  });

  it('does not disclose a rejected foreign account identifier in its error', () => {
    expect(() =>
      SendPolicy.create({ mode: 'selected', accountIds: ['foreign-secret-id'] }, []),
    ).toThrow('Invalid send account selection');
  });
});
