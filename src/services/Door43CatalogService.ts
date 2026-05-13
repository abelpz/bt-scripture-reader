import * as FileSystem from 'expo-file-system/legacy';
import * as Network from 'expo-network';

import { BookPackageService } from '@bt-toolkit/door43-bp';

const catalog = new BookPackageService(undefined, { debug: false });

/** Shapes returned by Door43 catalog search (varies slightly by endpoint). */
export type Door43CatalogRow = {
  name?: string;
  title?: string;
  identifier?: string;
  subject?: string;
  flavor?: string;
  flavor_type?: string;
  content_format?: string;
  format?: string;
  repo?: {
    subject?: string;
    flavor?: string;
    name?: string;
    owner?: { username?: string; login?: string };
  };
  owner?: { username?: string; login?: string };
  release?: { zipball_url?: string };
};

export async function isOnline(): Promise<boolean> {
  try {
    const s = await Network.getNetworkStateAsync();
    if (s.isConnected === false) return false;
    if (s.isInternetReachable === false) return false;
    return true;
  } catch {
    return true;
  }
}

function isScriptureCatalogRow(row: Door43CatalogRow): boolean {
  const subject = String(row.subject ?? row.repo?.subject ?? '').toLowerCase();
  const flavor = String(row.flavor ?? row.repo?.flavor ?? row.flavor_type ?? '').toLowerCase();
  const fmt = String(row.content_format ?? row.format ?? '').toLowerCase();
  const name = String(row.name ?? row.repo?.name ?? '');
  if (flavor.includes('scripture')) return true;
  if (fmt.includes('usfm')) return true;
  if (subject.includes('bible') && !subject.includes('obs')) return true;
  if (/_ult$|_ulb$|_ust$|_udb$|_glt$|_gst$/i.test(name)) return true;
  return false;
}

export async function searchScriptureCatalog(language: string): Promise<Door43CatalogRow[]> {
  const rows = await catalog.fetchCatalogRows({
    language,
    subjects: ['Bible', 'Aligned Bible'],
    limit: 200,
  });
  return rows.filter((r) => isScriptureCatalogRow(r as Door43CatalogRow)) as Door43CatalogRow[];
}

export async function resolveZipballForRow(row: Door43CatalogRow): Promise<string | null> {
  if (row.release?.zipball_url) return row.release.zipball_url as string;
  const owner =
    row.repo?.owner?.username ??
    row.repo?.owner?.login ??
    row.owner?.username ??
    row.owner?.login;
  const repoName = row.name ?? row.repo?.name;
  if (!owner || !repoName) return null;
  const resolved = await catalog.resolveZipballUrl(owner, repoName);
  return resolved?.zipballUrl ?? null;
}

export async function downloadZipToCache(zipUrl: string): Promise<string> {
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error('cacheDirectory unavailable');
  const target = `${dir}door43-${Date.now()}.zip`;
  const result = await FileSystem.downloadAsync(zipUrl, target);
  if (result.status !== 200) {
    throw new Error(`Download failed (${result.status})`);
  }
  return result.uri;
}
