import * as Library from '@/services/LibraryService';
import * as LastRead from '@/services/LastReadService';
import { ensureBundledBiblesImported } from '@/services/BundledBibleService';

export type BibleStartTarget = {
  translationId: string;
  bookCode: string;
  chapter: number;
  verse: number;
};

export type BibleStartResolution =
  | { kind: 'read'; target: BibleStartTarget }
  | { kind: 'empty' };

export function bibleTargetToReadPath(target: BibleStartTarget): string {
  const q = target.verse > 1 ? `?verse=${target.verse}` : '';
  return `/(tabs)/read/${encodeURIComponent(target.translationId)}/${encodeURIComponent(
    target.bookCode,
  )}/${target.chapter}${q}`;
}

export async function resolveBibleStart(): Promise<BibleStartResolution> {
  await ensureBundledBiblesImported();

  const last = await LastRead.getLastRead();
  if (last && (await LastRead.isLastReadValid(last))) {
    return { kind: 'read', target: last };
  }

  if (last) {
    await LastRead.clearLastRead();
  }

  const recent = await Library.getMostRecentTranslationWithBooks();
  const firstBook = recent?.books[0];
  if (!recent || !firstBook) {
    return { kind: 'empty' };
  }

  return {
    kind: 'read',
    target: {
      translationId: recent.translation.id,
      bookCode: firstBook.bookCode.toUpperCase().slice(0, 3),
      chapter: 1,
      verse: 1,
    },
  };
}
