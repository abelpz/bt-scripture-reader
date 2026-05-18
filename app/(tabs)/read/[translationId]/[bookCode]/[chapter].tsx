import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { router, type Href, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Alert, Pressable } from 'react-native';

import { useReaderController } from '@/features/reader/useReaderController';
import { useUiStrings } from '@/i18n/useUiStrings';
import { biblePath, readPath } from '@/navigation/paths';
import type { ReaderRouterPort } from '@/navigation/routerPorts';
import { ReadChapterView } from '@/screens/reader/ReadChapterView';
import { useAppPalette } from '@/theme/palette';

export default function ReadChapterRoute() {
  const navigation = useNavigation();
  const palette = useAppPalette();
  const { t } = useUiStrings();
  const params = useLocalSearchParams<{
    translationId: string;
    bookCode: string;
    chapter: string;
    verse?: string | string[];
  }>();

  const readerRouter = React.useMemo(
    (): ReaderRouterPort => ({
      goBackOrBible: () => {
        if (navigation.canGoBack()) {
          router.back();
        } else {
          router.replace(biblePath() as Href);
        }
      },
      openRead: (target, mode = 'push') => {
        const href = readPath(target) as Href;
        if (mode === 'replace') {
          router.replace(href);
        } else {
          router.push(href);
        }
      },
    }),
    [navigation],
  );

  const controller = useReaderController({ params, router: readerRouter });

  const openTranslationPicker = controller.setTranslationPickerOpen;

  React.useLayoutEffect(() => {
    navigation.setOptions({
      title: '',
      headerTitleAlign: 'center',
      headerStyle: { backgroundColor: palette.canvas },
      headerShadowVisible: false,
      headerBackVisible: false,
      headerShown: !controller.immersion,
      headerLeft: () => null,
      headerRight: () => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reader.changeTranslation')}
          hitSlop={12}
          onPress={() => openTranslationPicker(true)}
        >
          <Ionicons name="globe-outline" size={26} color={palette.accentMuted} />
        </Pressable>
      ),
    });
  }, [controller.immersion, navigation, openTranslationPicker, palette.accentMuted, palette.canvas, t]);

  const feedback = React.useMemo(
    () => ({
      alert: (title: string, message: string) => Alert.alert(title, message),
    }),
    [],
  );

  return (
    <ReadChapterView
      controller={controller}
      feedback={feedback}
      onCurrentTranslationRemoved={() => router.replace(biblePath() as Href)}
      onOpenDoor43Catalog={() => {
        const returnTo = readPath({
          translationId: controller.translationId,
          bookCode: controller.bookCode,
          chapter: controller.chapter,
          verse: controller.verseNum,
        });
        router.push(biblePath({ catalog: true, forceLoad: true, returnTo }) as Href);
      }}
    />
  );
}
