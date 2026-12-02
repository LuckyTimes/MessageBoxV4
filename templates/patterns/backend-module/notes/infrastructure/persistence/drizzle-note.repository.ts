import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DATABASE, type Database } from '#platform/database/database';

import type { Note } from '../../domain/note.entity.js';
import type { NoteRepository } from '../../domain/note.repository.js';
import { toNote, toNoteRow } from './note.mapper.js';
import { notesTable } from './note.table.js';

@Injectable()
export class DrizzleNoteRepository implements NoteRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findById(id: string): Promise<Note | null> {
    const rows = await this.db.select().from(notesTable).where(eq(notesTable.id, id)).limit(1);
    const row = rows[0];
    return row ? toNote(row) : null;
  }

  async save(note: Note): Promise<void> {
    const row = toNoteRow(note);
    await this.db
      .insert(notesTable)
      .values(row)
      .onConflictDoUpdate({
        target: notesTable.id,
        set: { title: row.title, body: row.body, updatedAt: row.updatedAt },
      });
  }
}
