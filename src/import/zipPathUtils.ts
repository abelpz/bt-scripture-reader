/**
 * Strip leading `./` from manifest paths for consistent lookups.
 */
export function normalizeInsideZipPath(path: string): string {
  return path.replace(/^\.?\/*/, '').replace(/\\/g, '/');
}

/**
 * Longest common directory prefix ending in `/`, across file paths ending in `.usfm`.
 */
export function longestCommonZipRoot(paths: string[]): string {
  const filePaths = paths.filter((p) => /\.(?:usfm|USFM)$/i.test(p));
  if (!filePaths.length) return '';
  const dirs = filePaths.map((p) => {
    const i = p.lastIndexOf('/');
    return i > 0 ? p.slice(0, i + 1) : '';
  });

  let prefix = dirs[0];
  for (const d of dirs.slice(1)) {
    while (d !== prefix && !d.startsWith(prefix)) {
      prefix = prefix.slice(0, -1);
      const slash = prefix.lastIndexOf('/');
      prefix = slash > 0 ? prefix.slice(0, slash + 1) : '';
    }
  }
  return prefix;
}

/** Find zip entry ending with normalized relative path OR matching filename suffix. */
export function findMatchingZipMember(
  allPaths: string[],
  manifestPath: string
): string | undefined {
  const n = normalizeInsideZipPath(manifestPath);
  if (!n) return undefined;
  const exact = allPaths.find((p) => p.replace(/\\/g, '/').endsWith(n));
  if (exact) return exact;
  const parts = n.split('/');
  const leaf = parts[parts.length - 1];
  if (!leaf) return undefined;
  const leafLc = leaf.toLowerCase();
  return allPaths.find((p) => p.split(/[/\\]/).pop()?.toLowerCase() === leafLc);
}
