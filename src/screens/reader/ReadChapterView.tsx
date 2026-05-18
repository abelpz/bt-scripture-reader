import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { BcvNavigatorModal } from '@/components/BcvNavigatorModal';
import { ReaderBottomChrome } from '@/components/ReaderBottomChrome';
import { ReaderTranslationPickerModal } from '@/components/ReaderTranslationPickerModal';
import { ScriptureRenderer } from '@/components/ScriptureRenderer';
import type { useReaderController } from '@/features/reader/useReaderController';
import { useUiStrings } from '@/i18n/useUiStrings';
import { useAppPalette } from '@/theme/palette';
import { AppSurface } from '@/ui/native/Primitives';

type ReaderControllerState = ReturnType<typeof useReaderController>;

export function ReadChapterView({
  controller,
  onOpenDoor43Catalog,
  onCurrentTranslationRemoved,
  feedback,
}: {
  controller: ReaderControllerState;
  onOpenDoor43Catalog: (language?: { code: string; name: string }) => void;
  onCurrentTranslationRemoved: () => void;
  feedback: { alert: (title: string, message: string) => void };
}) {
  const palette = useAppPalette();
  const { t } = useUiStrings();

  return (
    <AppSurface edges={controller.immersion ? ['top', 'bottom'] : ['bottom']} style={{ backgroundColor: palette.surface }}>
      {controller.loading ? (
        <ActivityIndicator style={{ flex: 1 }} size="large" color={palette.accent} />
      ) : controller.bookMissing ? (
        <View style={styles.center} accessibilityRole="alert" accessibilityLabel={t('reader.bookMissing')}>
          <Ionicons name="book-outline" size={64} color={palette.border} />
        </View>
      ) : controller.error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={52} color={palette.danger} />
          <Text accessibilityRole="alert" style={[styles.errorText, { color: palette.danger }]}>
            {controller.error}
          </Text>
        </View>
      ) : (
        <ScriptureRenderer
          blocks={controller.blocks}
          bookDisplayName={`${controller.bookHeaderTitle} ${controller.chapter}`}
          scrollToVerse={controller.verseNum}
          contentContainerPaddingBottom={controller.bottomPad}
          onScroll={controller.onScrollReader}
          scrollEventThrottle={16}
        />
      )}

      {!controller.loading && !controller.bookMissing && !controller.error && controller.blocks.length > 0 ? (
        <ReaderBottomChrome
          bookTitleShort={controller.bookHeaderTitle}
          chapter={controller.chapter}
          canPrev={controller.canPrev}
          canNext={controller.canNext}
          onPrev={() => controller.prev && controller.goChapter(controller.prev)}
          onNext={() => controller.next && controller.goChapter(controller.next)}
          onOpenPicker={() => controller.setBcvOpen(true)}
        />
      ) : null}

      <BcvNavigatorModal
        visible={controller.bcvOpen}
        onClose={() => controller.setBcvOpen(false)}
        bookCodes={controller.bookCodes}
        bookTitleByCode={controller.bookTitleByCode}
        initialBook={controller.bookCode}
        initialChapter={controller.chapter}
        onNavigate={(bookCode, chapter) => controller.goChapter({ book: bookCode, chapter })}
      />

      <ReaderTranslationPickerModal
        visible={controller.translationPickerOpen}
        onClose={() => controller.setTranslationPickerOpen(false)}
        currentTranslationId={controller.translationId}
        onSelectTranslation={controller.onChooseTranslation}
        onCurrentTranslationRemoved={onCurrentTranslationRemoved}
        onOpenDoor43Catalog={onOpenDoor43Catalog}
        feedback={feedback}
      />
    </AppSurface>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  errorText: {
    marginTop: 16,
    textAlign: 'center',
    fontWeight: '700',
  },
});
