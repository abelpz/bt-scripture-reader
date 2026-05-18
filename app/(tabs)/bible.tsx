import * as Haptics from 'expo-haptics';
import { router, type Href, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Alert, Platform } from 'react-native';

import { useBibleController } from '@/features/bible/useBibleController';
import { readPath } from '@/navigation/paths';
import { BibleScreenView } from '@/screens/bible/BibleScreenView';
import { useStreamingBottomPad } from '@/theme/streaming';

export default function BibleRoute() {
  const bottomPad = useStreamingBottomPad();
  const { mode, load, returnTo } = useLocalSearchParams<{
    mode?: string;
    load?: string;
    returnTo?: string | string[];
  }>();
  const returnToPath = Array.isArray(returnTo) ? returnTo[0] : returnTo;

  const feedback = React.useMemo(
    () => ({
      alert: (title: string, message: string) => Alert.alert(title, message),
      notifySuccess: () => {
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      },
    }),
    [],
  );

  const openRead = React.useCallback((target: Parameters<typeof readPath>[0], navMode: 'push' | 'replace' = 'push') => {
    const href = readPath(target) as Href;
    if (navMode === 'replace') {
      router.replace(href);
    } else {
      router.push(href);
    }
  }, []);

  const controller = useBibleController({
    modeParam: mode,
    forceLoad: load === '1',
    feedback,
    openRead,
  });

  return (
    <BibleScreenView
      {...controller}
      bottomPad={bottomPad}
      canGoBack={Boolean(returnToPath) || router.canGoBack()}
      onBack={() => {
        if (returnToPath) {
          router.replace(returnToPath as Href);
          return;
        }
        if (router.canGoBack()) router.back();
      }}
    />
  );
}
