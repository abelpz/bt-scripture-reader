import { Stack } from 'expo-router';

export default function LibraryStackLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Languages' }} />
      <Stack.Screen name="[langCode]/index" options={{ title: 'Translations' }} />
      <Stack.Screen name="[langCode]/[translationId]/index" options={{ title: 'Books' }} />
    </Stack>
  );
}
