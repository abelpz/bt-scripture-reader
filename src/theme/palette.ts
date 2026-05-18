import { useColorScheme } from 'react-native';

import { paletteForScheme, type AppPalette } from '@/ui/theme/tokens';

export type { AppPalette };

export function useAppPalette(): AppPalette {
  return paletteForScheme(useColorScheme());
}
