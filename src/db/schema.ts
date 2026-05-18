import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const languages = sqliteTable('languages', {
  code: text('code').primaryKey(),
  name: text('name').notNull(),
  direction: text('direction').notNull().default('ltr'),
});

export const translations = sqliteTable('translations', {
  id: text('id').primaryKey(),
  languageCode: text('language_code').notNull(),
  identifier: text('identifier').notNull(),
  title: text('title').notNull(),
  version: text('version'),
  license: text('license'),
  source: text('source').notNull(),
  manifestRaw: text('manifest_raw'),
  manifestType: text('manifest_type'),
  /** sideload display name fallback */
  subtitle: text('subtitle'),
  /** Increments whenever a book is added or replaced via merge (local customization). */
  bookContentRevision: integer('book_content_revision', { mode: 'number' }).notNull().default(0),
  createdAt: integer('created_at', { mode: 'number' }).notNull(),
});

export const books = sqliteTable(
  'books',
  {
    id: text('id').primaryKey(),
    translationId: text('translation_id').notNull(),
    bookCode: text('book_code').notNull(),
    title: text('title'),
    usfmRaw: text('usfm_raw').notNull(),
    processedJson: text('processed_json'),
  },
  (t) => ({
    transBookUnq: uniqueIndex('books_trans_book').on(t.translationId, t.bookCode),
  })
);

export const importRecords = sqliteTable('import_records', {
  id: text('id').primaryKey(),
  filename: text('filename'),
  sizeBytes: integer('size_bytes', { mode: 'number' }),
  status: text('status').notNull(),
  errorMessage: text('error_message'),
  createdAt: integer('created_at', { mode: 'number' }).notNull(),
});

export type LanguageRow = typeof languages.$inferSelect;
export type TranslationRow = typeof translations.$inferSelect;
export type BookRow = typeof books.$inferSelect;
