export type ManifestKind = 'rc-yaml' | 'burrito-json' | 'none';

export interface TranslationIdentity {
  languageCode: string;
  languageName: string;
  direction: 'ltr' | 'rtl';
  identifier: string;
  title: string;
  version: string;
  license: string;
  manifestRaw: string | null;
  manifestType: ManifestKind;
}

export interface BookManifestEntry {
  identifier: string;
  title: string;
  /** Path relative to manifest / zip conventions */
  path: string;
}

export interface DetectedBundle {
  identity: TranslationIdentity;
  manifestType: ManifestKind;
  manifestRaw: string | null;
  books: BookManifestEntry[];
}

export type ImportConflictAction = 'replace' | 'duplicate' | 'skip';
export type ImportSource = 'sideload' | 'door43' | 'bundled';
