import type { BibleStartTarget } from '@/services/BibleStartupService';

export type ReadTarget = {
  translationId: string;
  bookCode: string;
  chapter: number;
  verse?: number;
};

export function readPath(target: ReadTarget | BibleStartTarget): string {
  const verse = 'verse' in target ? target.verse : undefined;
  const query = verse && verse > 1 ? `?verse=${verse}` : '';
  return `/(tabs)/read/${encodeURIComponent(target.translationId)}/${encodeURIComponent(
    target.bookCode.toUpperCase().slice(0, 3),
  )}/${target.chapter}${query}`;
}

export function biblePath(options?: {
  catalog?: boolean;
  forceLoad?: boolean;
  returnTo?: string;
}): string {
  const params = new URLSearchParams();
  if (options?.catalog) params.set('mode', 'catalog');
  if (options?.forceLoad) params.set('load', '1');
  if (options?.returnTo) params.set('returnTo', options.returnTo);
  const suffix = params.toString();
  return `/(tabs)/bible${suffix ? `?${suffix}` : ''}`;
}

export function settingsPath(): string {
  return '/(tabs)/settings';
}
