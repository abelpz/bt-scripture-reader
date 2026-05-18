import { YAMLParser } from '@bt-toolkit/door43-parsers';

import type { BookManifestEntry, DetectedBundle, TranslationIdentity } from './types';

/** Parsed YAML/JSON blobs from manifests (nested structure unknown at compile time). */
type JsonDict = Record<string, unknown>;

function inferBookFromPath(path: string): string {
  const base = path.split(/[/\\]/).pop() ?? path;
  const m =
    base.match(/(?:[_-])([A-Za-z0-9]{3})\.[Uu][Ss][Ff][Mm]$/) ?? base.match(/^([A-Za-z0-9]{3})\.[Uu][Ss][Ff][Mm]$/);
  if (m?.[1]) return m[1].slice(0, 3).toUpperCase();
  return 'UNK';
}

function normalizeZipRel(p: string): string {
  return p.replace(/^\.?\/*/, '').replace(/\\/g, '/').trim();
}

function asDict(v: unknown): JsonDict | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as JsonDict) : null;
}

function pickStr(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim().length ? v.trim() : undefined;
}

/** Door43-ish manifest fields + tolerant regex fallback when YAML nesting isn't parsed fully. */
function identityFromRcText(raw: string, parsedObj: JsonDict | null): TranslationIdentity {
  const dc = asDict(parsedObj?.['dublin_core']) ?? {};
  /** RC manifests nest target language under `dublin_core.language`, not top-level `language`. */
  const lng = asDict(parsedObj?.['language']) ?? asDict(dc['language']) ?? {};

  const title =
    pickStr(dc['title']) ||
    raw.match(/^\s*(?:#\s*dublin_core[^\n]*)?\s*title:\s*['"]([^'\n]+)['"]\s*$/mi)?.[1]?.trim() ||
    raw.match(/^\s*title:\s*([^\n]+)$/im)?.[1]?.trim()?.replace(/^['"]|['"]$/g, '') ||
    'Translation';

  const identifier =
    pickStr(dc['identifier']) ||
    raw.match(/^\s*identifier:\s*['"]?([^\s'"\n]+)/im)?.[1]?.trim() ||
    'unknown';

  /** Avoid `\s` after `:` — it swallows newlines+indent so `^` misses `identifier: xsu` and matches `source` → tpl. */
  const languageCode =
    pickStr(lng['identifier']) ||
    raw
      .match(/(?:^|\r?\n)\s*language\s*:\s*\r?\n\s*identifier\s*:\s*['"]?([a-z0-9-]+)/i)?.[1]
      ?.trim() ||
    'und';

  const languageName =
    pickStr(lng['title']) ||
    raw
      .match(/(?:^|\r?\n)\s*language\s*:\s*\r?\n\s*identifier\s*:[^\r\n]+\r?\n\s*title\s*:\s*['"]?([^'"\r\n]+)/i)?.[1]
      ?.trim() ||
    languageCode;

  const direction: 'ltr' | 'rtl' =
    pickStr(lng['direction'])?.toLowerCase() === 'rtl' ||
    /^\s*direction\s*:\s*rtl/im.test(raw)
      ? 'rtl'
      : 'ltr';

  const version =
    pickStr(dc['version']) ||
    raw.match(/^\s*version\s*:\s*(.+)$/im)?.[1]?.trim()?.replace(/^['"]|['"]$/g, '') ||
    '';

  const license =
    pickStr(dc['rights']) ||
    raw.match(/rights\s*:\s*['"]?([^'"\n]+)/im)?.[1]?.trim() ||
    '';

  return {
    languageCode,
    languageName,
    direction,
    identifier,
    title,
    version,
    license,
    manifestRaw: raw,
    manifestType: 'rc-yaml',
  };
}

function projectsFromParsedRc(parsedObj: JsonDict): BookManifestEntry[] {
  const projects = parsedObj['projects'];
  if (!Array.isArray(projects)) return [];

  return projects.map((entry): BookManifestEntry => {
    const p = asDict(entry) ?? {};
    const title = String(p['title'] ?? '');
    const idVal = pickStr(p['identifier']);
    const pathVal = typeof p['path'] === 'string' ? p.path : '';
    const path =
      normalizeZipRel(pathVal || `${idVal ?? 'book'}.usfm`);
    return {
      identifier: String(idVal || inferBookFromPath(path)).toUpperCase(),
      title,
      path,
    };
  });
}

export function pickManifestPaths(paths: string[]): { yaml?: string; json?: string } {
  const norm = paths.map((p) => p.replace(/\\/g, '/'));
  const yaml = norm.find((p) => /^(.+\/)?manifest\.(yaml|yml)$/i.test(p));
  const json = norm.find((p) => /^(.+\/)?metadata\.json$/i.test(p));
  return { yaml, json };
}

export function analyzeDetectedBundle(
  paths: string[],
  manifestYamlText: string | null,
  metadataJsonText: string | null
): DetectedBundle | null {
  let parsedObj: JsonDict | null = null;

  if (manifestYamlText) {
    try {
      const res = new YAMLParser().parseManifest(manifestYamlText);
      if (res.success && res.data && typeof res.data === 'object') {
        parsedObj = asDict(res.data);
      }
    } catch {
      parsedObj = null;
    }

    const identity = identityFromRcText(manifestYamlText, parsedObj);
    let books = projectsFromParsedRc(parsedObj ?? {});
    /** No manifest projects — discover every *.usfm in zip */
    if (!books.length) {
      const usfmPaths = paths.filter((p) => /\.(?:usfm|USFM)$/i.test(p)).map((p) => p.replace(/\\/g, '/'));
      books = usfmPaths.map((fp) => ({
        identifier: inferBookFromPath(fp),
        title: inferBookFromPath(fp),
        path: normalizeZipRel(fp),
      }));
    }
    return {
      identity,
      manifestRaw: manifestYamlText,
      manifestType: identity.manifestType,
      books,
    };
  }

  if (metadataJsonText) {
    const meta = JSON.parse(metadataJsonText) as JsonDict;
    const idBlock = asDict(meta['identification']) ?? {};

    const langsRaw = meta['languages'];
    const langs0 =
      Array.isArray(langsRaw) && langsRaw.length > 0 ? asDict(langsRaw[0]) ?? {} : ({} as JsonDict);

    const primaryBlk = asDict(idBlock['primary']);
    const primaryLang = primaryBlk ? asDict(primaryBlk['language']) : null;

    const languageCode =
      pickStr(langs0['tag']) ||
      pickStr(langs0['identifier']) ||
      pickStr(primaryLang?.tag) ||
      'und';

    const languageTitle = pickStr(langs0['title']) || pickStr(langs0['name']) || languageCode;

    const ingredients = asDict(meta['ingredients']) ?? {};

    const books: BookManifestEntry[] = Object.keys(ingredients).map((p) => ({
      identifier: inferBookFromPath(p),
      title: '',
      path: normalizeZipRel(p),
    }));

    const metaBlock = asDict(meta['meta']) ?? {};

    const publisher = asDict(idBlock['publisher']);

    const identity: TranslationIdentity = {
      languageCode,
      languageName: languageTitle,
      direction:
        langs0['direction'] === 'rtl' || idBlock['direction'] === 'rtl' ? 'rtl' : 'ltr',
      identifier: String(
        pickStr(idBlock['identifier']) || pickStr(meta['uniqueId']) || 'scripture_bundle'
      ).trim(),
      title: String(pickStr(idBlock['name']) || pickStr(metaBlock['title']) || 'Scripture bundle').trim(),
      version: String(pickStr(metaBlock['revision']) || pickStr(idBlock['revision']) || '').trim(),
      license: String(pickStr(publisher?.rights) ?? '').trim(),
      manifestRaw: metadataJsonText,
      manifestType: 'burrito-json',
    };

    return { identity, manifestRaw: metadataJsonText, manifestType: 'burrito-json', books };
  }

  const usfmPaths = paths.filter((p) => /\.(?:usfm|USFM)$/i.test(p));
  if (!usfmPaths.length) return null;

  const books: BookManifestEntry[] = usfmPaths.map((fp) => {
    const n = normalizeZipRel(fp.replace(/\\/g, '/'));
    return {
      identifier: inferBookFromPath(n),
      title: inferBookFromPath(n),
      path: n,
    };
  });

  const identity: TranslationIdentity = {
    languageCode: 'und',
    languageName: 'Unknown language',
    direction: 'ltr',
    identifier: `sideload_${Date.now().toString(36)}`,
    title: 'Imported USFM',
    version: '',
    license: '',
    manifestRaw: null,
    manifestType: 'none',
  };

  return { identity, manifestRaw: null, manifestType: 'none', books };
}
