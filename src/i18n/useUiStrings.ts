import React from 'react';

import { createUiTranslator } from '@/domain/i18n/uiTranslations';
import { useSettingsStore } from '@/store/settingsStore';
import { useUiTranslationStore } from '@/store/uiTranslationStore';

export function useUiStrings() {
  const languageId = useSettingsStore((state) => state.uiLanguageId);
  const customPacks = useUiTranslationStore((state) => state.customPacks);

  return React.useMemo(
    () => createUiTranslator(languageId, customPacks),
    [customPacks, languageId],
  );
}
