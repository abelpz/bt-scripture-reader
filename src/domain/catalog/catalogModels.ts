import type { Door43CatalogRow } from '@/services/Door43CatalogService';

export type BibleLoadMode = 'local' | 'catalog';
export type CatalogListSource = 'network' | 'cache' | 'fallback';

export function normalizeBibleLoadMode(value?: string | string[] | null): BibleLoadMode {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'catalog' ? 'catalog' : 'local';
}

export function rowMatchesScriptureSearch(row: Door43CatalogRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = `${row.title ?? ''} ${row.name ?? ''} ${row.identifier ?? ''}`.toLowerCase();
  return haystack.includes(needle);
}

export function catalogRowTitle(row: Door43CatalogRow): string {
  return row.title?.trim() || row.name?.trim() || row.identifier?.trim() || 'Bible';
}

export function catalogRowRepositoryLabel(row: Door43CatalogRow): string {
  const owner = row.repo?.owner?.username ?? row.repo?.owner?.login ?? row.owner?.username ?? row.owner?.login;
  const name = row.name ?? row.repo?.name;
  return [owner, name].filter(Boolean).join('/');
}

export function catalogImportFilename(row: Door43CatalogRow): string {
  const owner = row.repo?.owner?.username ?? row.repo?.owner?.login ?? row.owner?.username ?? '';
  const name = row.name ?? 'door43';
  const slug = `${owner}_${name}`.replace(/[^\w_-]+/g, '-');
  return `${slug}.zip`;
}
