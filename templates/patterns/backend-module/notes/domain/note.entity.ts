import { Entity } from '#shared/domain/entity';

import { NoteTitle } from './note-title.value-object.js';

export type NoteSnapshot = {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

type NoteState = {
  readonly title: NoteTitle;
  readonly body: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

/** Aggregate root. Invariants are protected here; state changes only via intention-revealing methods. */
export class Note extends Entity {
  private constructor(
    id: string,
    private state: NoteState,
  ) {
    super(id);
  }

  static create(input: { id: string; title: string; body: string; now: Date }): Note {
    return new Note(input.id, {
      title: NoteTitle.create(input.title),
      body: input.body.trim(),
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  static restore(snapshot: NoteSnapshot): Note {
    return new Note(snapshot.id, {
      title: NoteTitle.restore(snapshot.title),
      body: snapshot.body,
      createdAt: snapshot.createdAt,
      updatedAt: snapshot.updatedAt,
    });
  }

  rename(title: string, now: Date): void {
    this.state = { ...this.state, title: NoteTitle.create(title), updatedAt: now };
  }

  toSnapshot(): NoteSnapshot {
    return {
      id: this.id,
      title: this.state.title.value,
      body: this.state.body,
      createdAt: this.state.createdAt,
      updatedAt: this.state.updatedAt,
    };
  }
}
