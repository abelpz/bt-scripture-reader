import { create } from 'zustand';

import type { UiLanguagePack } from '@/domain/i18n/uiTranslations';
import { loadCustomUiLanguagePacks } from '@/services/UiTranslationService';

type UiTranslationState = {
  hydrated: boolean;
  customPacks: UiLanguagePack[];
  hydrate: () => Promise<void>;
  reload: () => Promise<void>;
};

export const useUiTranslationStore = create<UiTranslationState>((set) => {
  const load = async () => {
    const customPacks = await loadCustomUiLanguagePacks();
    set({ customPacks, hydrated: true });
  };

  return {
    hydrated: false,
    customPacks: [],
    hydrate: load,
    reload: load,
  };
});
