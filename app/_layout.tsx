import '../global.css';
import { DarkTheme, DefaultTheme, ThemeProvider, type Theme } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getRawDb } from '@/db/database';
import { useSettingsStore } from '@/store/settingsStore';
import { useUiTranslationStore } from '@/store/uiTranslationStore';
import { paletteForScheme } from '@/ui/theme/tokens';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const palette = paletteForScheme(colorScheme);

  const navigationTheme = useMemo((): Theme => {
    const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: palette.canvas,
        card: palette.canvas,
        text: palette.fg,
        primary: palette.accent,
        border: palette.border,
      },
    };
  }, [colorScheme, palette]);

  useEffect(() => {
    useSettingsStore.getState().hydrate();
    useUiTranslationStore.getState().hydrate();
    try {
      getRawDb();
    } catch (error) {
      console.warn('SQLite init:', error);
    }
  }, []);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(palette.canvas);
  }, [palette.canvas]);

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navigationTheme}>
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.canvas }}>
          <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerTintColor: palette.accentMuted,
              headerTitle: '',
              contentStyle: { backgroundColor: palette.canvas },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          </Stack>
        </GestureHandlerRootView>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
