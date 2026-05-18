import { getStandardVerseCount } from '@/lib/versification';

export function maxChapterForBook(bookCode: string): number {
  const counts = getStandardVerseCount(bookCode);
  return counts?.length ?? 1;
}

/**
 * Prev/next chapter within this translation’s imported books (bookCodes order from DB).
 */
export function neighborChapter(
  bookCodes: string[],
  book: string,
  chapter: number,
  dir: -1 | 1,
): { book: string; chapter: number } | null {
  const u = book.toUpperCase();
  const upperList = bookCodes.map((c) => c.toUpperCase());
  const maxCh = maxChapterForBook(u);

  if (dir === 1) {
    if (chapter < maxCh) {
      return { book: u, chapter: chapter + 1 };
    }
    const idx = upperList.indexOf(u);
    if (idx < 0 || idx >= upperList.length - 1) {
      return null;
    }
    return { book: upperList[idx + 1]!, chapter: 1 };
  }

  if (chapter > 1) {
    return { book: u, chapter: chapter - 1 };
  }
  const idx = upperList.indexOf(u);
  if (idx <= 0) {
    return null;
  }
  const prevBook = upperList[idx - 1]!;
  return { book: prevBook, chapter: maxChapterForBook(prevBook) };
}
