import { getBookDisplayName } from '@/data/bibleBooks';
import { sniffUsfmHeader } from '@/import/usfmHeaderSniff';

/**
 * Display title for a book in the reader and library:
 * USFM table-of-contents markers first, then `\h`, then bundled fallback.
 */
export function resolveVernacularBookTitle(usfm: string, bookCode: string): string {
  const sniff = sniffUsfmHeader(usfm);
  const fromToc = sniff.toc2?.trim() || sniff.toc1?.trim() || sniff.toc3?.trim();
  if (fromToc) return fromToc;
  const fromH = sniff.shortName?.trim();
  if (fromH) return fromH;
  return getBookDisplayName(bookCode);
}
