import type { BookRow, TranslationRow } from '@/db/schema';
import { getBookDisplayName } from '@/data/bibleBooks';

export type LibraryLanguageSummary = {
  code: string;
  name: string;
  direction: string;
};

export type TranslationListItem = {
  row: TranslationRow;
  title: string;
  metaLine: string;
};

export type BookListItem = {
  row: BookRow;
  code: string;
  title: string;
  showCodeChip: boolean;
};

export function translationMetaLine(row: TranslationRow): string {
  return [row.identifier, row.version].filter(Boolean).join(' - ');
}

export function translationRevisionMeta(row: TranslationRow | null): string {
  if (!row) return '';
  return [row.identifier, row.version].filter(Boolean).join(' - ');
}

export function toTranslationListItem(row: TranslationRow): TranslationListItem {
  return {
    row,
    title: row.title,
    metaLine: translationMetaLine(row),
  };
}

export function buildBookTitleMap(books: BookRow[]): Record<string, string> {
  return Object.fromEntries(
    books.map((book) => {
      const code = book.bookCode.toUpperCase();
      const title = book.title?.trim();
      return [code, title && title.length > 0 ? title : getBookDisplayName(code)] as const;
    }),
  );
}

export function toBookListItem(book: BookRow, titleByCode: Record<string, string>): BookListItem {
  const code = book.bookCode.toUpperCase();
  const title = titleByCode[code] ?? book.title?.trim() ?? getBookDisplayName(code);
  return {
    row: book,
    code,
    title,
    showCodeChip: title.trim().toUpperCase() !== code,
  };
}
