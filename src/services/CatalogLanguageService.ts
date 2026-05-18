import AsyncStorage from '@react-native-async-storage/async-storage';

import { CATALOG_LANGUAGES_FALLBACK } from '@/data/catalogLanguagesFallback';

/** Matches BookPackageService catalog search for released scripture. */
const DOOR43_HOST = 'https://git.door43.org';
const LIST_URL = `${DOOR43_HOST}/api/v1/catalog/list/languages`;

const CACHE_KEY = 'sr_catalog_prod_bible_langs_v1';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type Door43CatalogLanguage = {
  lc: string;
  ln: string;
  ang?: string;
  ld?: 'ltr' | 'rtl';
  gw?: boolean;
  /** Alternate names from Door43 (helps search match). */
  alt?: string[];
};

type CachePayload = { fetchedAt: number; languages: Door43CatalogLanguage[] };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function catalogEnvelopeData(body: unknown): unknown[] {
  if (Array.isArray(body)) return body;
  if (isRecord(body) && Array.isArray(body.data)) return body.data;
  if (isRecord(body) && Array.isArray(body.results)) return body.results;
  return [];
}

function mapRow(item: unknown): Door43CatalogLanguage | null {
  if (!isRecord(item)) return null;
  const lcRaw = item.lc;
  if (typeof lcRaw !== 'string' || !lcRaw.trim()) return null;
  const lc = lcRaw.trim();
  const ln =
    typeof item.ln === 'string' && item.ln.trim()
      ? item.ln.trim()
      : typeof item.ang === 'string' && item.ang.trim()
        ? item.ang.trim()
        : lc;
  const ang = typeof item.ang === 'string' && item.ang.trim() ? item.ang.trim() : undefined;
  const ldRaw = item.ld ?? item.direction;
  const ld: 'ltr' | 'rtl' | undefined =
    ldRaw === 'rtl' || ldRaw === 'RTL'
      ? 'rtl'
      : ldRaw === 'ltr' || ldRaw === 'LTR'
        ? 'ltr'
        : undefined;
  const gw = item.gw === true;
  const altRaw = item.alt;
  const alt =
    Array.isArray(altRaw) && altRaw.length > 0 && altRaw.every((x) => typeof x === 'string')
      ? (altRaw as string[])
      : undefined;
  return {
    lc,
    ln,
    ang,
    ld,
    ...(gw ? { gw: true } : {}),
    ...(alt ? { alt } : {}),
  };
}

function sortLanguages(list: Door43CatalogLanguage[]): Door43CatalogLanguage[] {
  return [...list].sort((a, b) => {
    const ag = a.gw ? 1 : 0;
    const bg = b.gw ? 1 : 0;
    if (bg !== ag) return bg - ag;
    return a.ln.localeCompare(b.ln, undefined, { sensitivity: 'base' });
  });
}

function fallbackAsLanguages(): Door43CatalogLanguage[] {
  return CATALOG_LANGUAGES_FALLBACK.map((e) => ({
    lc: e.lc.trim(),
    ln: e.ln,
    ang: e.ang,
    ld: e.ld,
    ...(e.gw ? { gw: true } : {}),
  }));
}

async function readCache(): Promise<Door43CatalogLanguage[] | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachePayload;
    if (!parsed.languages?.length || typeof parsed.fetchedAt !== 'number') return null;
    if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) return null;
    return parsed.languages;
  } catch {
    return null;
  }
}

async function writeCache(languages: Door43CatalogLanguage[]): Promise<void> {
  try {
    const payload: CachePayload = { fetchedAt: Date.now(), languages };
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    /* ignore */
  }
}

/** Build list URL aligned with scripture catalog: prod stage + Bible subjects. */
function prodBibleLanguagesUrl(): string {
  const u = new URL(LIST_URL);
  u.searchParams.append('stage', 'prod');
  u.searchParams.append('subject', 'Bible');
  u.searchParams.append('subject', 'Aligned Bible');
  return u.toString();
}

export async function fetchProdBibleCatalogLanguages(signal?: AbortSignal): Promise<Door43CatalogLanguage[]> {
  const res = await fetch(prodBibleLanguagesUrl(), {
    headers: { Accept: 'application/json' },
    signal,
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Door43 languages HTTP ${res.status}`);
  const body: unknown = await res.json();
  const rows = catalogEnvelopeData(body);
  const out: Door43CatalogLanguage[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const m = mapRow(row);
    if (!m) continue;
    const key = m.lc.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  return sortLanguages(out);
}

/**
 * Prefer fresh network list; reuse 7‑day AsyncStorage cache; offline uses bundled fallback.
 */
export async function loadCatalogLanguagesForPicker(options?: {
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<{ languages: Door43CatalogLanguage[]; source: 'network' | 'cache' | 'fallback' }> {
  const forceRefresh = options?.forceRefresh === true;

  if (!forceRefresh) {
    const cached = await readCache();
    if (cached?.length) {
      return { languages: cached, source: 'cache' };
    }
  }

  try {
    const fresh = await fetchProdBibleCatalogLanguages(options?.signal);
    if (fresh.length) {
      await writeCache(fresh);
      return { languages: fresh, source: 'network' };
    }
  } catch {
    /* offline / DNS */
  }

  try {
    const staleRaw = await AsyncStorage.getItem(CACHE_KEY);
    if (staleRaw) {
      const parsed = JSON.parse(staleRaw) as CachePayload;
      if (parsed.languages?.length) {
        return { languages: parsed.languages, source: 'cache' };
      }
    }
  } catch {
    /* ignore corrupt */
  }

  return { languages: sortLanguages(fallbackAsLanguages()), source: 'fallback' };
}

export function languageMatchesSearch(lang: Door43CatalogLanguage, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  const parts = [lang.lc, lang.ln, lang.ang, ...(lang.alt ?? [])]
    .filter(Boolean)
    .map((s) => String(s).toLowerCase());
  return parts.some((p) => p.includes(t));
}
