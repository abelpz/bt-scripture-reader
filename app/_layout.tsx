import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { getRawDb } from '@/db/database';
import { useSettingsStore } from '@/store/settingsStore';

export default function RootLayout() {
  useEffect(() => {
    useSettingsStore.getState().hydrate();
    try {
      getRawDb();
    } catch (e) {
      console.warn('SQLite init:', e);
    }
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* StatusBar.style is Expo's light/dark enum, not a RN Style object */}
      {/* eslint-disable-next-line react/style-prop-object -- expo-status-bar API */}
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerTitle: 'Scripture Reader' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="read/[translationId]/[bookCode]/[chapter]" />
      </Stack>
    </GestureHandlerRootView>
  );
}
