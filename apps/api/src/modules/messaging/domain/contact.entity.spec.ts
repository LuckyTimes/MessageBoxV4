import { describe, expect, it } from 'vitest';
import { Contact, InvalidContactError } from './contact.entity.js';

const input = {
  id: '10000000-0000-4000-8000-000000000001',
  tenantId: '20000000-0000-4000-8000-000000000001',
  displayName: 'Alice',
  phones: [' +1 23 ', ' +1 23 '],
  groupId: null,
};

describe('Contact creation data invariants', () => {
  it('trims only the PHP edge whitespace and preserves duplicate phone strings', () => {
    const contact = Contact.create({ ...input, displayName: '\u0000 \tAlice\n\u000b' });

    expect(contact.snapshot().displayName).toBe('Alice');
    expect(contact.snapshot().phones).toEqual([' +1 23 ', ' +1 23 ']);
  });

  it('preserves Unicode whitespace that PHP trim does not remove', () => {
    const contact = Contact.create({ ...input, displayName: '\u00a0Alice\u00a0' });

    expect(contact.snapshot().displayName).toBe('\u00a0Alice\u00a0');
  });

  it('rejects a name empty after PHP trimming', () => {
    expect(() => Contact.create({ ...input, displayName: ' \t\n\u0000\u000b' })).toThrow(
      InvalidContactError,
    );
  });

  it('preserves opaque nested heterogeneous legacy phone arrays', () => {
    const phones = ['123', null, 2, true, { custom: ['a', false] }];
    const contact = Contact.create({ ...input, phones });
    phones.push('later');

    expect(contact.snapshot().phones).toEqual(['123', null, 2, true, { custom: ['a', false] }]);
  });

  it('deep copies associative phone objects without normalizing their keys', () => {
    const phones = { label: { values: ['123'] }, '01': 'preserved' };
    const contact = Contact.create({ ...input, phones });
    phones.label.values.push('later');

    expect(contact.snapshot().phones).toEqual({ label: { values: ['123'] }, '01': 'preserved' });
  });

  it.each([
    ['null', null],
    ['string', '123'],
    ['number', 1],
    ['boolean', false],
    ['nonfinite', [Infinity]],
    ['function', [() => 1]],
    ['class instance', [new Date(0)]],
  ])('rejects invalid decoded JSON phones: %s', (_name, phones) => {
    expect(() => Contact.create({ ...input, phones })).toThrow(InvalidContactError);
  });

  it('rejects cyclic phone containers', () => {
    const phones: unknown[] = [];
    phones.push(phones);

    expect(() => Contact.create({ ...input, phones })).toThrow(InvalidContactError);
  });

  it('rejects accessor properties without evaluating them', () => {
    let evaluated = false;
    const phones = Object.defineProperty({}, 'secret', {
      get: () => {
        evaluated = true;
        return 'x';
      },
    });

    expect(() => Contact.create({ ...input, phones })).toThrow(InvalidContactError);
    expect(evaluated).toBe(false);
  });

  it('keeps distinct caller-allocated contact identities for equal names and phones', () => {
    const first = Contact.create(input);
    const second = Contact.create({ ...input, id: '10000000-0000-4000-8000-000000000002' });

    expect(first.snapshot().id).not.toBe(second.snapshot().id);
    expect(first.snapshot().phones).toEqual(second.snapshot().phones);
  });

  it('preserves nullable group as data without claiming authorization', () => {
    expect(Contact.create(input).snapshot().groupId).toBeNull();
  });

  it('does not re-trim persisted contact names during restoration', () => {
    const original = Contact.create(input).snapshot();
    const restored = Contact.restore({ ...original, displayName: ' Alice ' });

    expect(restored.snapshot().displayName).toBe(' Alice ');
  });
});
