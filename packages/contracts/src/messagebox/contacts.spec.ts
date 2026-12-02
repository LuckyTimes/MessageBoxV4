import { describe, expect, it } from 'vitest';
import {
  MessageBoxCreateContactRequest,
  MessageBoxCreatedContactResponse,
  MessageBoxContactResponse,
  MessageBoxContactListQuery,
} from './contacts.js';

describe('contact create transport contract', () => {
  it('keeps heterogeneous recursive phone JSON intact', () => {
    const phones = ['+123', null, 7, true, { nested: [false, { value: 'x' }] }];
    expect(
      MessageBoxCreateContactRequest.parse({ display_name: 'Contact', phones }).phones,
    ).toEqual(phones);
  });
  it('accepts an associative object without claiming PHP key normalization', () => {
    const phones = { primary: '+123', '01': { values: [] } };
    expect(
      MessageBoxCreateContactRequest.parse({ display_name: 'Contact', phones }).phones,
    ).toEqual(phones);
  });
  it('preserves an empty object distinctly from an empty array at this boundary', () => {
    expect(
      MessageBoxCreateContactRequest.parse({ display_name: 'Contact', phones: {} }).phones,
    ).toEqual({});
    expect(
      MessageBoxCreateContactRequest.parse({ display_name: 'Contact', phones: [] }).phones,
    ).toEqual([]);
  });
  it.each([null, true, 42, '+123'])('rejects scalar phones %s', (phones) => {
    expect(
      MessageBoxCreateContactRequest.safeParse({ display_name: 'Contact', phones }).success,
    ).toBe(false);
  });
  it('rejects non-JSON nested values', () => {
    expect(
      MessageBoxCreateContactRequest.safeParse({ display_name: 'Contact', phones: [Number.NaN] })
        .success,
    ).toBe(false);
  });
  it('distinguishes omitted group from explicit null', () => {
    expect(
      MessageBoxCreateContactRequest.parse({ display_name: 'Contact', phones: [] }),
    ).not.toHaveProperty('group_id');
    expect(
      MessageBoxCreateContactRequest.parse({ display_name: 'Contact', phones: [], group_id: null }),
    ).toHaveProperty('group_id', null);
  });
  it('normalizes an explicit UUID without asserting group eligibility', () => {
    expect(
      MessageBoxCreateContactRequest.parse({
        display_name: 'Contact',
        phones: [],
        group_id: 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA',
      }).group_id,
    ).toBe('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  });
  it('strips authority, read-only fields and the internal binding bypass', () => {
    expect(
      MessageBoxCreateContactRequest.parse({
        display_name: 'Contact',
        phones: [],
        tenantId: 'foreign',
        role: 'admin',
        identities: [],
        binding_unassigned: true,
      }),
    ).toEqual({ display_name: 'Contact', phones: [] });
  });
  it('leaves PHP-specific name trimming to the domain', () => {
    expect(
      MessageBoxCreateContactRequest.parse({ display_name: '  Contact\u00a0 ', phones: [] })
        .display_name,
    ).toBe('  Contact\u00a0 ');
  });
});

it('only accepts empty identities for the newly created unbound contact response', () => {
  const response = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    display_name: 'Contact',
    phones: [],
    identities: [],
  };
  expect(MessageBoxCreatedContactResponse.parse(response)).toEqual(response);
  expect(
    MessageBoxCreatedContactResponse.safeParse({
      ...response,
      identities: [{ address: 'unverified' }],
    }).success,
  ).toBe(false);
});

it('projects only the four safe source identity fields', () => {
  const identity = {
    messenger: 'telegram',
    external_peer_id: 'peer',
    username: null,
    phone: null,
    providerToken: 'SECRET',
    internal: { secret: 'SECRET' },
  };
  const result = MessageBoxContactResponse.parse({
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    display_name: 'Contact',
    phones: [],
    identities: [identity],
  });
  expect(result.identities).toEqual([
    { messenger: 'telegram', external_peer_id: 'peer', username: null, phone: null },
  ]);
  expect(JSON.stringify(result)).not.toContain('SECRET');
});
it('preserves search whitespace and wildcard characters plus source cursor context fields', () => {
  expect(
    MessageBoxContactListQuery.parse({
      q: ' %_ ',
      queue: '0',
      group_ids: 'a,b',
      tenantId: 'ignored',
    }),
  ).toEqual({ q: ' %_ ', queue: '0', group_ids: 'a,b' });
  expect(MessageBoxContactListQuery.parse({})).toEqual({ q: '', queue: '', group_ids: '' });
});
it('rejects a repeated query array instead of silently changing cursor context', () => {
  expect(MessageBoxContactListQuery.safeParse({ q: ['first', 'second'] }).success).toBe(false);
});
