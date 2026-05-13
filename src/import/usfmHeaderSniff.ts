export interface SniffedUsfmHeader {
  bookCode: string | null;
  toc1?: string;
  shortName?: string;
}

/**
 * Very small USFM header reader for `\id XXX` and `\toc`/`\h` lines (no parser dependency).
 */
export function sniffUsfmHeader(usfmText: string): SniffedUsfmHeader {
  const lines = usfmText.split(/\r?\n/).slice(0, 120);
  let bookCode: string | null = null;
  let toc1: string | undefined;
  let shortName: string | undefined;

  for (const line of lines) {
    const t = line.trim();
    const idMatch = t.match(/^\\id\s+([A-Za-z0-9]{3})/i);
    if (idMatch && !bookCode) {
      bookCode = idMatch[1].toUpperCase();
    }
    const tocMatch = t.match(/^\\toc1\b\s+(.*)$/i);
    if (tocMatch?.[1]?.trim()) {
      toc1 = tocMatch[1].trim().replace(/^["']|["']$/g, '');
    }
    const hMatch = t.match(/^\\h\b\s+(.*)$/i);
    if (hMatch?.[1]?.trim() && !shortName) {
      shortName = hMatch[1].trim().replace(/^["']|["']$/g, '');
    }
  }

  return { bookCode, toc1, shortName };
}
