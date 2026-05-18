import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const KEY = 'sr_settings_v1';

export type ThemePref = 'system' | 'light' | 'dark';
export type ReaderFontFamily = 'system' | 'serif' | 'mono';
export type UiSize = 'small' | 'medium' | 'big';

type SettingsShape = {
  fontScale: number;
  fontFamily: ReaderFontFamily;
  uiSize: UiSize;
  uiLanguageId: string;
  theme: ThemePref;
  defaultTranslationId: string | null;
  splashBackgroundUri: string | null;
  /** Door43 catalog / zip import language tag (matches `catalog/search` `lang`). */
  catalogDoor43LanguageCode: string;
  catalogDoor43LanguageLabel: string;
  hydrate: () => Promise<void>;
  setFontScale: (n: number) => Promise<void>;
  setFontFamily: (family: ReaderFontFamily) => Promise<void>;
  setUiSize: (size: UiSize) => Promise<void>;
  setUiLanguageId: (id: string) => Promise<void>;
  setTheme: (t: ThemePref) => Promise<void>;
  setDefaultTranslationId: (id: string | null) => Promise<void>;
  setSplashBackgroundUri: (uri: string | null) => Promise<void>;
  setCatalogDoor43Language: (code: string, label: string) => Promise<void>;
};

async function persist(partial: Record<string, unknown>) {
  const raw = await AsyncStorage.getItem(KEY);
  const prev = raw ? JSON.parse(raw) : {};
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...prev, ...partial }));
}

export const useSettingsStore = create<SettingsShape>((set) => ({
  fontScale: 1,
  fontFamily: 'system',
  uiSize: 'medium',
  uiLanguageId: 'en',
  theme: 'system',
  defaultTranslationId: null,
  splashBackgroundUri: null,
  catalogDoor43LanguageCode: 'en',
  catalogDoor43LanguageLabel: 'English',

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<
        Pick<
          SettingsShape,
          | 'fontScale'
          | 'fontFamily'
          | 'uiSize'
          | 'uiLanguageId'
          | 'theme'
          | 'defaultTranslationId'
          | 'splashBackgroundUri'
          | 'catalogDoor43LanguageCode'
          | 'catalogDoor43LanguageLabel'
        >
      >;
      set({
        fontScale: typeof parsed.fontScale === 'number' ? parsed.fontScale : 1,
        fontFamily:
          parsed.fontFamily === 'serif' || parsed.fontFamily === 'mono' || parsed.fontFamily === 'system'
            ? parsed.fontFamily
            : 'system',
        uiSize:
          parsed.uiSize === 'small' || parsed.uiSize === 'medium' || parsed.uiSize === 'big'
            ? parsed.uiSize
            : 'medium',
        uiLanguageId:
          typeof parsed.uiLanguageId === 'string' && parsed.uiLanguageId.trim()
            ? parsed.uiLanguageId.trim()
            : 'en',
        theme: parsed.theme ?? 'system',
        defaultTranslationId: parsed.defaultTranslationId ?? null,
        splashBackgroundUri:
          typeof parsed.splashBackgroundUri === 'string' && parsed.splashBackgroundUri.trim()
            ? parsed.splashBackgroundUri.trim()
            : null,
        catalogDoor43LanguageCode:
          typeof parsed.catalogDoor43LanguageCode === 'string' && parsed.catalogDoor43LanguageCode.trim()
            ? parsed.catalogDoor43LanguageCode.trim()
            : 'en',
        catalogDoor43LanguageLabel:
          typeof parsed.catalogDoor43LanguageLabel === 'string' && parsed.catalogDoor43LanguageLabel.trim()
            ? parsed.catalogDoor43LanguageLabel.trim()
            : 'English',
      });
    } catch {
      /* ignore corrupt */
    }
  },

  setFontScale: async (n: number) => {
    const v = Math.min(2.2, Math.max(0.8, n));
    set({ fontScale: v });
    await persist({ fontScale: v });
  },

  setFontFamily: async (family: ReaderFontFamily) => {
    set({ fontFamily: family });
    await persist({ fontFamily: family });
  },

  setUiSize: async (size: UiSize) => {
    set({ uiSize: size });
    await persist({ uiSize: size });
  },

  setUiLanguageId: async (id: string) => {
    const uiLanguageId = id.trim() || 'en';
    set({ uiLanguageId });
    await persist({ uiLanguageId });
  },

  setTheme: async (t: ThemePref) => {
    set({ theme: t });
    await persist({ theme: t });
  },

  setDefaultTranslationId: async (id: string | null) => {
    set({ defaultTranslationId: id });
    await persist({ defaultTranslationId: id });
  },

  setSplashBackgroundUri: async (uri: string | null) => {
    set({ splashBackgroundUri: uri });
    await persist({ splashBackgroundUri: uri });
  },

  setCatalogDoor43Language: async (code: string, label: string) => {
    const c = code.trim();
    const l = label.trim() || c;
    set({ catalogDoor43LanguageCode: c, catalogDoor43LanguageLabel: l });
    await persist({ catalogDoor43LanguageCode: c, catalogDoor43LanguageLabel: l });
  },
}));

export const useLibraryRefresh = create<{ tick: number; bump: () => void }>((set) => ({
  tick: 0,
  bump: () => set((s) => ({ tick: s.tick + 1 })),
}));
