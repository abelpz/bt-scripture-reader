import * as FileSystem from 'expo-file-system/legacy';

import type { TranslationIdentity } from '@/import/types';
import { sniffUsfmHeader } from '@/import/usfmHeaderSniff';
import { resolveVernacularBookTitle } from '@/lib/vernacularBookTitle';

export async function digestSingleUsfm(uri: string, opts?: {
  inferredLanguage?: { code: string; name?: string };
}): Promise<{
  identity: TranslationIdentity;
  volumes: Array<{ bookCode: string; usfm: string }>;
}> {
  const usfm = await FileSystem.readAsStringAsync(uri);
  const sniff = sniffUsfmHeader(usfm);
  const fromMarker = (/\\id\s+([A-Za-z0-9]{3})\b/i.exec(usfm)?.[1] ?? 'UNK').toUpperCase();

  const bookCode = (sniff.bookCode ?? fromMarker).slice(0, 3);
  const title = resolveVernacularBookTitle(usfm, bookCode);

  const lc = opts?.inferredLanguage?.code ?? 'und';
  const ln = opts?.inferredLanguage?.name ?? lc;

  return {
    identity: {
      languageCode: lc,
      languageName: ln,
      direction: 'ltr',
      identifier: `single_${bookCode}_${Date.now().toString(36)}`,
      title,
      version: '',
      license: '',
      manifestRaw: null,
      manifestType: 'none',
    },
    volumes: [{ bookCode, usfm }],
  };
}
