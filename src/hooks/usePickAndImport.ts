import * as DocumentPicker from 'expo-document-picker';

import { dispatchFileImport } from '@/import/ImportDispatcher';
import { SkipImport } from '@/services/persistTranslatedBooks';
import { useLibraryRefresh } from '@/store/settingsStore';

import type { ImportConflictAction } from '@/import/types';

export function usePickAndImport() {
  const bump = useLibraryRefresh((s) => s.bump);

  return {
    /** Default conflict keeps both copies when possible. */
    pickAndImport: async (conflict: ImportConflictAction = 'duplicate') => {
      const res = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
        type: ['application/octet-stream', 'application/zip', '*/*'],
      });
      if (res.canceled) return { ok: false as const, reason: 'canceled' as const };

      const asset = res.assets[0];
      if (!asset?.uri) return { ok: false as const, reason: 'missing_uri' as const };

      try {
        const out = await dispatchFileImport({
          uri: asset.uri,
          filename: asset.name ?? 'import.zip',
          conflict,
        });

        bump();
        if ('skipped' in out && out.skipped) {
          return { ok: false as const, reason: 'skipped' as const };
        }

        return { ok: true as const, translationId: (out as { translationId: string }).translationId };
      } catch (e) {
        if (e instanceof SkipImport) return { ok: false as const, reason: 'skipped' as const };
        throw e;
      }
    },
  };
}
