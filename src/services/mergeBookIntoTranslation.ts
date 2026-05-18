import { processUSFMSimple } from '@bt-toolkit/usfm-processor';
import { eq } from 'drizzle-orm';
import * as FileSystem from 'expo-file-system/legacy';

import { getDb } from '@/db/database';
import { books, translations } from '@/db/schema';
import { sniffUsfmHeader } from '@/import/usfmHeaderSniff';
import { newId } from '@/lib/newId';
import { resolveVernacularBookTitle } from '@/lib/vernacularBookTitle';
import * as Library from '@/services/LibraryService';

function sanitizeBookCode(code: string): string {
  const u = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (u.length >= 3) return u.slice(0, 3);
  return (u + 'XXX').slice(0, 3);
}

/**
 * Merge one USFM file into an existing translation (insert or replace a single book by \\id).
 * Bumps {@link translations.bookContentRevision} on success.
 */
export async function mergeSingleUsfmFileIntoTranslation(
  translationId: string,
  fileUri: string
): Promise<{ bookCode: string }> {
  const usfm = await FileSystem.readAsStringAsync(fileUri);
  return mergeSingleUsfmTextIntoTranslation(translationId, usfm);
}

export async function mergeSingleUsfmTextIntoTranslation(
  translationId: string,
  usfm: string
): Promise<{ bookCode: string }> {
  const t = await Library.getTranslation(translationId);
  if (!t) throw new Error('Translation not found');

  const sniff = sniffUsfmHeader(usfm);
  const fromMarker = (/\\id\s+([A-Za-z0-9]{3})\b/i.exec(usfm)?.[1] ?? 'UNK').toUpperCase();
  const code = sanitizeBookCode(sniff.bookCode ?? fromMarker);

  const displayTitle = resolveVernacularBookTitle(usfm, code);
  let processedJson: string | null = null;
  try {
    processedJson = JSON.stringify(processUSFMSimple(usfm, displayTitle));
  } catch {
    processedJson = null;
  }

  const db = getDb();
  const existing = await Library.getBookRow(translationId, code);

  if (existing) {
    await db
      .update(books)
      .set({
        title: displayTitle,
        usfmRaw: usfm,
        processedJson,
      })
      .where(eq(books.id, existing.id));
  } else {
    await db.insert(books).values({
      id: newId(),
      translationId,
      bookCode: code,
      title: displayTitle,
      usfmRaw: usfm,
      processedJson,
    });
  }

  const rev = (t.bookContentRevision ?? 0) + 1;
  await db
    .update(translations)
    .set({ bookContentRevision: rev })
    .where(eq(translations.id, translationId));

  return { bookCode: code };
}
