import { eq } from 'drizzle-orm';

import { getDb } from '@/db/database';
import { importRecords } from '@/db/schema';
import { digestSingleUsfm } from '@/import/digestSingleUsfm';
import { digestZipArchive } from '@/import/digestZipArchive';
import type { ImportConflictAction, ImportSource } from '@/import/types';
import { importTranslatedBooks, SkipImport } from '@/services/persistTranslatedBooks';
import { newId } from '@/lib/newId';

export async function dispatchFileImport(params: {
  uri: string;
  filename: string;
  conflict: ImportConflictAction;
  source?: ImportSource;
  languageGuess?: { code: string; name?: string };
  /**
   * When importing from the in-app Door43 catalog, the zip manifest’s `language.identifier`
   * can disagree with the ISO code the user selected (e.g. Sanumá xsu vs stray `tpl`).
   * If set with `source: 'door43'`, this wins for `language_code` / display name in the DB.
   */
  door43CatalogContext?: { languageCode: string; languageName?: string };
}): Promise<{ translationId: string } | { skipped: true }> {
  const { uri, filename, conflict, source = 'sideload', languageGuess, door43CatalogContext } = params;
  const lower = filename.toLowerCase();

  const db = getDb();
  const recordId = newId();
  await db.insert(importRecords).values({
    id: recordId,
    filename,
    sizeBytes: null,
    status: 'started',
    errorMessage: null,
    createdAt: Date.now(),
  });

  try {
    const shouldUseZip = lower.endsWith('.zip') || lower.endsWith('.usfm.zip');
    const shouldUseUsfm = lower.endsWith('.usfm') || lower.endsWith('.sfm');

    const prepared = shouldUseUsfm
      ? await digestSingleUsfm(uri, { inferredLanguage: languageGuess })
      : shouldUseZip
        ? await digestZipArchive(uri)
        : await tryZipThenUsfm(uri, languageGuess);

    let identity = prepared.identity;
    if (source === 'door43' && door43CatalogContext?.languageCode) {
      const lc = door43CatalogContext.languageCode.trim().toLowerCase();
      if (lc) {
        const label = door43CatalogContext.languageName?.trim();
        identity = {
          ...identity,
          languageCode: lc,
          languageName: label && label.length > 0 ? label : identity.languageName,
        };
      }
    }

    const { translationId } = await importTranslatedBooks({
      source,
      identity,
      volumes: prepared.volumes,
      conflict,
    });

    await db
      .update(importRecords)
      .set({ status: 'ok', errorMessage: null })
      .where(eq(importRecords.id, recordId));

    return { translationId };
  } catch (e) {
    if (e instanceof SkipImport) {
      await db
        .update(importRecords)
        .set({ status: 'skipped', errorMessage: 'user skipped' })
        .where(eq(importRecords.id, recordId));
      return { skipped: true };
    }
    const msg = e instanceof Error ? e.message : String(e);
    await db
      .update(importRecords)
      .set({ status: 'error', errorMessage: msg })
      .where(eq(importRecords.id, recordId));
    throw e;
  }
}

async function tryZipThenUsfm(
  uri: string,
  languageGuess?: { code: string; name?: string }
): Promise<Awaited<ReturnType<typeof digestZipArchive>>> {
  try {
    return await digestZipArchive(uri);
  } catch {
    return digestSingleUsfm(uri, { inferredLanguage: languageGuess });
  }
}
