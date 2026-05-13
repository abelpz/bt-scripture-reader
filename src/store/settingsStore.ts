import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const KEY = 'sr_settings_v1';

export type ThemePref = 'system' | 'light' | 'dark';

type SettingsShape = {
  fontScale: number;
  theme: ThemePref;
  defaultTranslationId: string | null;
  hydrate: () => Promise<void>;
  setFontScale: (n: number) => Promise<void>;
  setTheme: (t: ThemePref) => Promise<void>;
  setDefaultTranslationId: (id: string | null) => Promise<void>;
};

async function persist(partial: Record<string, unknown>) {
  const raw = await AsyncStorage.getItem(KEY);
  const prev = raw ? JSON.parse(raw) : {};
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...prev, ...partial }));
}

export const useSettingsStore = create<SettingsShape>((set) => ({
  fontScale: 1,
  theme: 'system',
  defaultTranslationId: null,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<
        Pick<SettingsShape, 'fontScale' | 'theme' | 'defaultTranslationId'>
      >;
      set({
        fontScale: typeof parsed.fontScale === 'number' ? parsed.fontScale : 1,
        theme: parsed.theme ?? 'system',
        defaultTranslationId: parsed.defaultTranslationId ?? null,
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

  setTheme: async (t: ThemePref) => {
    set({ theme: t });
    await persist({ theme: t });
  },

  setDefaultTranslationId: async (id: string | null) => {
    set({ defaultTranslationId: id });
    await persist({ defaultTranslationId: id });
  },
}));

export const useLibraryRefresh = create<{ tick: number; bump: () => void }>((set) => ({
  tick: 0,
  bump: () => set((s) => ({ tick: s.tick + 1 })),
}));
