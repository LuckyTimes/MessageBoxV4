import { describe, expect, it } from 'vitest';
import { assertLocalOrigin, readLocalCookie } from './local-auth.transport.js';

const publicOrigin = 'https://messagebox.example';

describe('local credential transport', () => {
  it('reads one local cookie without decoding or selecting other credentials', () => {
    expect(
      readLocalCookie({
        cookie: 'other=x; mb_session=v1.candidate; next=y',
        authorization: undefined,
      }),
    ).toBe('v1.candidate');
    expect(readLocalCookie({ cookie: undefined, authorization: undefined })).toBeUndefined();
  });

  it('rejects any authorization header even with a local cookie', () => {
    expect(() => readLocalCookie({ cookie: 'mb_session=value', authorization: '' })).toThrow(
      'Access denied.',
    );
    expect(() =>
      readLocalCookie({ cookie: 'mb_session=value', authorization: 'Bearer invalid' }),
    ).toThrow('Access denied.');
  });

  it('rejects duplicate local cookies even when their values match', () => {
    expect(() =>
      readLocalCookie({ cookie: 'mb_session=x; mb_session=x', authorization: undefined }),
    ).toThrow('Access denied.');
  });

  it('rejects empty, malformed and multiple cookie header values', () => {
    expect(() => readLocalCookie({ cookie: 'mb_session=', authorization: undefined })).toThrow(
      'Access denied.',
    );
    expect(() => readLocalCookie({ cookie: 'mb_session', authorization: undefined })).toThrow(
      'Access denied.',
    );
    expect(() => readLocalCookie({ cookie: ['mb_session=x'], authorization: undefined })).toThrow(
      'Access denied.',
    );
  });

  it('accepts the exact configured origin for an unsafe request', () => {
    expect(() => {
      assertLocalOrigin({ method: 'POST', origin: publicOrigin, publicOrigin });
    }).not.toThrow();
  });

  it('allows a missing origin only for GET', () => {
    expect(() => {
      assertLocalOrigin({ method: 'GET', origin: undefined, publicOrigin });
    }).not.toThrow();
    expect(() => {
      assertLocalOrigin({ method: 'POST', origin: undefined, publicOrigin });
    }).toThrow('Access denied.');
  });

  it('rejects null and foreign origins even for GET', () => {
    expect(() => {
      assertLocalOrigin({ method: 'GET', origin: 'null', publicOrigin });
    }).toThrow('Access denied.');
    expect(() => {
      assertLocalOrigin({ method: 'GET', origin: 'https://foreign.example', publicOrigin });
    }).toThrow('Access denied.');
  });

  it('rejects malformed or multiple origins and nonorigin URL components', () => {
    expect(() => {
      assertLocalOrigin({ method: 'POST', origin: [publicOrigin], publicOrigin });
    }).toThrow('Access denied.');
    expect(() => {
      assertLocalOrigin({ method: 'POST', origin: `${publicOrigin}/`, publicOrigin });
    }).toThrow('Access denied.');
    expect(() => {
      assertLocalOrigin({
        method: 'POST',
        origin: `${publicOrigin} https://other.example`,
        publicOrigin,
      });
    }).toThrow('Access denied.');
  });

  it('fails closed for an invalid configured public origin', () => {
    expect(() => {
      assertLocalOrigin({ method: 'GET', origin: undefined, publicOrigin: 'null' });
    }).toThrow('Access denied.');
  });
});
