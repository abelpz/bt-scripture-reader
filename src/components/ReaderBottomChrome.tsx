import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useUiStrings } from '@/i18n/useUiStrings';
import { useReaderChromeStore } from '@/store/readerChromeStore';
import { useAppPalette } from '@/theme/palette';
import { useUiMetrics } from '@/ui/native/useUiMetrics';

const TAB_BAR_HEIGHT = 58;
const CHROME_HEIGHT = 52;
const GAP_ABOVE_TAB = 12;
const SIDE = 44;

type Props = {
  bookTitleShort: string;
  chapter: number;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onOpenPicker: () => void;
};

/**
 * Floating strip above the tab bar: chevrons on the outer edges, title centered (opens BC picker).
 * Uses a single flex row (no overlapping layers) so arrows stay visible on all platforms.
 */
export function ReaderBottomChrome(props: Props) {
  const { bookTitleShort, chapter, canPrev, canNext, onPrev, onNext, onOpenPicker } = props;
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const { t } = useUiStrings();
  const immersion = useReaderChromeStore((s) => s.immersion);
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  const bottom = bottomInset + TAB_BAR_HEIGHT + GAP_ABOVE_TAB;

  return (
    <View
      pointerEvents={immersion ? 'none' : 'box-none'}
      style={[
        styles.wrapper,
        {
          bottom,
          opacity: immersion ? 0 : 1,
          transform: [{ translateY: immersion ? 120 : 0 }],
        },
      ]}
    >
      <View
        style={[
          styles.row,
          {
            backgroundColor: palette.chrome,
            borderColor: palette.border,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reader.previousChapter')}
          disabled={!canPrev}
          onPress={onPrev}
          style={({ pressed }) => [
            styles.sideSlot,
            !canPrev && styles.sideBtnDisabled,
            pressed && canPrev && { opacity: 0.72 },
          ]}
        >
          <Ionicons name="chevron-back" size={Math.round(24 * ui.iconScale)} color={canPrev ? palette.accentMuted : palette.border} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reader.chooseBookChapter')}
          onPress={onOpenPicker}
          style={({ pressed }) => [styles.centerSlot, pressed && { opacity: 0.88 }]}
        >
          <Text style={[styles.centerText, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }]} numberOfLines={1}>
            {bookTitleShort} {chapter}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reader.nextChapter')}
          disabled={!canNext}
          onPress={onNext}
          style={({ pressed }) => [
            styles.sideSlot,
            !canNext && styles.sideBtnDisabled,
            pressed && canNext && { opacity: 0.72 },
          ]}
        >
          <Ionicons name="chevron-forward" size={Math.round(24 * ui.iconScale)} color={canNext ? palette.accentMuted : palette.border} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: CHROME_HEIGHT,
    zIndex: 50,
  },
  row: {
    flex: 1,
    justifyContent: 'space-between',	
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: CHROME_HEIGHT,
    paddingHorizontal: 6,
  },
  sideSlot: {
    width: SIDE,
    height: CHROME_HEIGHT - 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideBtnDisabled: {
    opacity: 0.35,
  },
  centerSlot: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: CHROME_HEIGHT - 4,
  },
  centerText: {
    fontWeight: '800',
    textAlign: 'center',
  },
});

export { CHROME_HEIGHT, GAP_ABOVE_TAB, TAB_BAR_HEIGHT };
