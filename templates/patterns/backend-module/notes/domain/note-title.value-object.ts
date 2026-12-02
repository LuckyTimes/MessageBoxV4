import { InvalidNoteTitleError } from './note.errors.js';

/** Value object: immutable, validated on creation, compared by value. */
export class NoteTitle {
  static readonly maxLength = 200;

  private constructor(readonly value: string) {}

  static create(raw: string): NoteTitle {
    const value = raw.trim();
    if (value.length === 0 || value.length > NoteTitle.maxLength) {
      throw new InvalidNoteTitleError(NoteTitle.maxLength);
    }
    return new NoteTitle(value);
  }

  /** From persistence: data was valid when stored, no re-validation. */
  static restore(value: string): NoteTitle {
    return new NoteTitle(value);
  }

  equals(other: NoteTitle): boolean {
    return this.value === other.value;
  }
}
