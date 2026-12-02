// Example of the test style (write tests only when the task asks — rules/testing.md).
import { describe, expect, it } from 'vitest';

import { Note } from './note.entity.js';
import { InvalidNoteTitleError } from './note.errors.js';

const now = new Date('2026-01-01T00:00:00.000Z');

describe('Note', () => {
  it('trims the title on creation', () => {
    const note = Note.create({ id: 'n1', title: '  Hello  ', body: '', now });

    expect(note.toSnapshot().title).toBe('Hello');
  });

  it('rejects an empty title', () => {
    const create = (): Note => Note.create({ id: 'n1', title: '   ', body: '', now });

    expect(create).toThrow(InvalidNoteTitleError);
  });
});
