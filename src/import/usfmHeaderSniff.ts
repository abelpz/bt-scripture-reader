export interface SniffedUsfmHeader {
  bookCode: string | null;
  /** Long table-of-contents title from `\toc1`. */
  toc1?: string;
  /** Short table-of-contents title from `\toc2`. */
  toc2?: string;
  /** Abbreviated table-of-contents title from `\toc3`. */
  toc3?: string;
  /** Vernacular short title from `\h` (para. 2.2.1), same line only. */
  shortName?: string;
}

/** Trim quotes and strip a same-line marker tail like `\h Ruth \p` to `Ruth`. */
function cleanTitleField(raw: string): string {
  let t = raw.trim().replace(/^["']|["']$/g, '');
  const cut = t.indexOf('\\');
  if (cut !== -1) t = t.slice(0, cut);
  return t.trim();
}

/**
 * Very small USFM header reader for `\id XXX`, `\toc`, and `\h` lines.
 * Scans the first 200 lines where identification markers normally live.
 */
export function sniffUsfmHeader(usfmText: string): SniffedUsfmHeader {
  const lines = usfmText.split(/\r?\n/).slice(0, 200);
  let bookCode: string | null = null;
  let toc1: string | undefined;
  let toc2: string | undefined;
  let toc3: string | undefined;
  let shortName: string | undefined;

  for (const line of lines) {
    const t = line.trim();
    const idMatch = t.match(/^\\id\s+([A-Za-z0-9]{3})/i);
    if (idMatch && !bookCode) {
      bookCode = idMatch[1].toUpperCase();
    }

    const tocMatch = t.match(/^\\toc([1-3])\b\s+(.*)$/i);
    if (tocMatch?.[1]) {
      const c = cleanTitleField(tocMatch[2]);
      if (c) {
        if (tocMatch[1] === '1' && !toc1) toc1 = c;
        if (tocMatch[1] === '2' && !toc2) toc2 = c;
        if (tocMatch[1] === '3' && !toc3) toc3 = c;
      }
    }

    const hMatch = t.match(/^\\h\b\s+(.*)$/i);
    if (hMatch?.[1] && !shortName) {
      const c = cleanTitleField(hMatch[1]);
      if (c) shortName = c;
    }
  }

  return { bookCode, toc1, toc2, toc3, shortName };
}
