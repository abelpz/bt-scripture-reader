import { router, type Href, useRootNavigationState } from 'expo-router';
import { useEffect } from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';

import { biblePath, readPath } from '@/navigation/paths';
import { resolveBibleStart } from '@/services/BibleStartupService';
import { splashBackgroundSourceForUri } from '@/services/SplashBackgroundService';
import { useSettingsStore } from '@/store/settingsStore';
import { paletteForScheme } from '@/ui/theme/tokens';

const CANVAS_BOOT = paletteForScheme('dark').canvas;

export default function RootIndex() {
  const navigationState = useRootNavigationState();
  const splashBackgroundUri = useSettingsStore((state) => state.splashBackgroundUri);
  const splashBackgroundSource = splashBackgroundSourceForUri(splashBackgroundUri);

  useEffect(() => {
    if (!navigationState?.key) return;

    let cancelled = false;

    (async () => {
      const resolution = await resolveBibleStart();
      if (cancelled) return;

      if (resolution.kind === 'read') {
        router.replace(readPath(resolution.target) as Href);
        return;
      }

      router.replace(biblePath() as Href);
    })();

    return () => {
      cancelled = true;
    };
  }, [navigationState?.key]);

  return (
    <View style={styles.bootSurface}>
      {splashBackgroundSource ? (
        <ImageBackground source={splashBackgroundSource} resizeMode="cover" style={styles.background}>
          <View style={styles.scrim} />
        </ImageBackground>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bootSurface: {
    flex: 1,
    backgroundColor: CANVAS_BOOT,
  },
  background: {
    flex: 1,
  },
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(18, 18, 18, 0.26)',
  },
});
