import { pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';

// The module owns the `notes` Postgres schema. No other module reads it (rules/database.md).
export const notesSchema = pgSchema('notes');

export const notesTable = notesSchema.table('notes', {
  id: uuid().primaryKey(),
  title: text().notNull(),
  body: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export type NoteRow = typeof notesTable.$inferSelect;
