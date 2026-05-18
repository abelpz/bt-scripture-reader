import { and, asc, desc, eq } from 'drizzle-orm';

import { getDb } from '@/db/database';
import { books, languages, translations } from '@/db/schema';
import { getStandardBookOrderIndex } from '@/lib/versification';

export async function listLanguages() {
  return getDb().select().from(languages).orderBy(asc(languages.name));
}

/** Languages backed by at least one translation row (shows display name when known). */
export async function listLanguagesWithTranslations() {
  const db = getDb();
  const codes = await db.selectDistinct({ code: translations.languageCode }).from(translations);
  const out: { code: string; name: string; direction: string }[] = [];
  for (const { code } of codes) {
    const lg = await db.select().from(languages).where(eq(languages.code, code)).limit(1);
    if (lg[0]) out.push({ code: lg[0].code, name: lg[0].name, direction: lg[0].direction });
    else out.push({ code, name: code, direction: 'ltr' });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

/** Readable label + canonical code from `languages` when present (else code as title). */
export async function resolveLanguageDisplay(
  languageCode: string
): Promise<{ name: string; code: string; direction: string }> {
  const db = getDb();
  const lg = await db.select().from(languages).where(eq(languages.code, languageCode)).limit(1);
  if (lg[0]) return { name: lg[0].name, code: lg[0].code, direction: lg[0].direction };
  return { name: languageCode, code: languageCode, direction: 'ltr' };
}

export async function listTranslationsForLanguage(langCode: string) {
  return getDb()
    .select()
    .from(translations)
    .where(eq(translations.languageCode, langCode))
    .orderBy(desc(translations.createdAt));
}

export async function getTranslation(id: string) {
  const rows = await getDb().select().from(translations).where(eq(translations.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function listBooksForTranslation(translationId: string) {
  const rows = await getDb().select().from(books).where(eq(books.translationId, translationId));
  return [...rows].sort(
    (a, b) => getStandardBookOrderIndex(a.bookCode) - getStandardBookOrderIndex(b.bookCode)
  );
}

export async function getBookRow(translationId: string, bookCode: string) {
  const rows = await getDb()
    .select()
    .from(books)
    .where(and(eq(books.translationId, translationId), eq(books.bookCode, bookCode.toUpperCase())))
    .limit(1);
  return rows[0] ?? null;
}

export async function deleteTranslationCascade(id: string) {
  await getDb().delete(translations).where(eq(translations.id, id));
}

export async function countLanguagesWithTranslations(): Promise<number> {
  const db = getDb();
  const langs = await db.selectDistinct({ c: translations.languageCode }).from(translations);
  return langs.length;
}

export async function storageBytesForTranslation(translationId: string): Promise<number> {
  const rows = await getDb().select().from(books).where(eq(books.translationId, translationId));
  return rows.reduce((acc, b) => acc + (b.usfmRaw?.length ?? 0) + (b.processedJson?.length ?? 0), 0);
}

export async function listAllTranslations() {
  return getDb().select().from(translations).orderBy(desc(translations.createdAt));
}

export async function getMostRecentTranslationWithBooks() {
  const all = await listAllTranslations();
  for (const translation of all) {
    const translationBooks = await listBooksForTranslation(translation.id);
    if (translationBooks.length > 0) {
      return { translation, books: translationBooks };
    }
  }
  return null;
}
