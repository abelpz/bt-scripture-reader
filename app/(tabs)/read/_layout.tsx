import { Stack } from 'expo-router';

import { useAppPalette } from '@/theme/palette';

export default function ReadStackLayout() {
  const palette = useAppPalette();
  return (
    <Stack
      screenOptions={{
        headerTintColor: palette.accentMuted,
        headerTitle: '',
        headerStyle: { backgroundColor: palette.canvas },
        contentStyle: { backgroundColor: palette.surface },
      }}
    />
  );
}
