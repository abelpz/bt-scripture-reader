import { and, eq } from 'drizzle-orm';
import { processUSFMSimple } from '@bt-toolkit/usfm-processor';

import { getDb } from '@/db/database';
import { books, languages, translations } from '@/db/schema';
import type { ImportConflictAction, ImportSource, TranslationIdentity } from '@/import/types';
import { newId } from '@/lib/newId';
import { resolveVernacularBookTitle } from '@/lib/vernacularBookTitle';

export class SkipImport extends Error {
  readonly code = 'SKIP_IMPORT';

  constructor() {
    super('Import skipped.');
  }
}

function norm(v: string | undefined | null): string {
  return (v ?? '').trim();
}

async function findTriple(
  languageCode: string,
  identifier: string,
  version: string
): Promise<typeof translations.$inferSelect | null> {
  const db = getDb();
  const rows = await db
    .select()
    .from(translations)
    .where(and(eq(translations.languageCode, languageCode), eq(translations.identifier, identifier)));
  const match = rows.find((r) => norm(r.version) === norm(version));
  return match ?? null;
}

function sanitizeBookCode(code: string): string {
  const u = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (u.length >= 3) return u.slice(0, 3);
  return (u + 'XXX').slice(0, 3);
}

export async function importTranslatedBooks(payload: {
  source: ImportSource;
  identity: TranslationIdentity;
  subtitle?: string;
  volumes: Array<{ bookCode: string; usfm: string }>;
  conflict: ImportConflictAction;
}): Promise<{ translationId: string }> {
  const db = getDb();
  const { identity, source, volumes, conflict, subtitle } = payload;

  let identifier = identity.identifier;
  const versionNorm = norm(identity.version);

  const dup = await findTriple(identity.languageCode, identifier, versionNorm);

  if (dup) {
    if (conflict === 'skip') throw new SkipImport();
    if (conflict === 'replace') {
      await db.delete(translations).where(eq(translations.id, dup.id));
    } else {
      identifier = `${identifier}_${Date.now().toString(36)}`;
      while (await findTriple(identity.languageCode, identifier, versionNorm)) {
        identifier = `${identifier}_x`;
      }
    }
  }

  const translationId = newId();

  await db
    .insert(languages)
    .values({
      code: identity.languageCode,
      name: identity.languageName || identity.languageCode,
      direction: identity.direction,
    })
    .onConflictDoNothing();

  const now = Date.now();

  await db.insert(translations).values({
    id: translationId,
    languageCode: identity.languageCode,
    identifier,
    title: identity.title,
    version: versionNorm || undefined,
    license: identity.license || undefined,
    source,
    manifestRaw: identity.manifestRaw ?? undefined,
    manifestType: identity.manifestType,
    subtitle,
    bookContentRevision: 0,
    createdAt: now,
  });

  for (const vol of volumes) {
    const code = sanitizeBookCode(vol.bookCode);
    const bookId = newId();
    const displayTitle = resolveVernacularBookTitle(vol.usfm, code);

    let processedJson: string | null = null;
    try {
      const processed = processUSFMSimple(vol.usfm, displayTitle);
      processedJson = JSON.stringify(processed);
    } catch {
      processedJson = null;
    }

    await db.insert(books).values({
      id: bookId,
      translationId,
      bookCode: code,
      title: displayTitle,
      usfmRaw: vol.usfm,
      processedJson,
    });
  }

  return { translationId };
}
