import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { ScriptureParagraphBlock } from '@/domain/reader/scriptureBlocks';
import { useSettingsStore } from '@/store/settingsStore';
import { useAppPalette } from '@/theme/palette';

export interface ScriptureRendererProps {
  blocks: ScriptureParagraphBlock[];
  bookDisplayName?: string;
  scrollToVerse?: number;
  contentContainerPaddingBottom?: number;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollEventThrottle?: number;
}

export function ScriptureRenderer({
  blocks,
  bookDisplayName,
  scrollToVerse,
  contentContainerPaddingBottom = 24,
  onScroll,
  scrollEventThrottle,
}: ScriptureRendererProps) {
  const palette = useAppPalette();
  const fontScale = useSettingsStore((state) => state.fontScale);
  const fontFamilySetting = useSettingsStore((state) => state.fontFamily);
  const scrollRef = useRef<ScrollView>(null);
  const didAutoScroll = useRef(false);

  const baseFont = 18 * fontScale;
  const lineHeight = 30 * fontScale;
  const verseMarkSize = 11 * fontScale;
  const readerFontFamily =
    fontFamilySetting === 'serif'
      ? Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' })
      : fontFamilySetting === 'mono'
        ? Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' })
        : undefined;

  useEffect(() => {
    didAutoScroll.current = false;
  }, [blocks, scrollToVerse]);

  if (!blocks.length) {
    return (
      <View style={[styles.empty, { backgroundColor: palette.surface }]} accessibilityRole="alert" accessibilityLabel="No verses for this chapter">
        <Ionicons name="document-text-outline" size={48} color={palette.border} />
      </View>
    );
  }

  const onParagraphLayout = (block: ScriptureParagraphBlock, event: LayoutChangeEvent) => {
    if (scrollToVerse == null || scrollToVerse <= 1 || didAutoScroll.current || scrollRef.current == null) {
      return;
    }
    const hasVerse = block.verses.some((verse) => verse.number === scrollToVerse);
    if (!hasVerse) return;

    didAutoScroll.current = true;
    const y = event.nativeEvent.layout.y;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: false });
    });
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={[styles.container, { backgroundColor: palette.surface }]}
      contentContainerStyle={{ paddingBottom: contentContainerPaddingBottom }}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={scrollEventThrottle}
    >
      {bookDisplayName ? (
        <Text style={[styles.title, { color: palette.fg, fontFamily: readerFontFamily }]}>{bookDisplayName}</Text>
      ) : null}
      {blocks.map((block) => (
        <View
          key={block.id}
          collapsable={false}
          style={[styles.paragraph, { paddingLeft: block.indentLevel * 9 }]}
          onLayout={(event) => onParagraphLayout(block, event)}
        >
          <Text
            style={{
              color: palette.fg,
              fontSize: baseFont,
              lineHeight,
              fontFamily: readerFontFamily,
              fontStyle: block.variant === 'quote' ? 'italic' : 'normal',
            }}
          >
            {block.verses.map((verse) => (
              <React.Fragment key={`${block.id}-${verse.number}`}>
                <Text
                  selectable
                  style={[
                    styles.verseMark,
                    {
                      color: palette.muted,
                      fontSize: verseMarkSize,
                      lineHeight,
                      fontFamily: readerFontFamily,
                    },
                  ]}
                >
                  {verse.number}{' '}
                </Text>
                <Text selectable style={{ color: palette.fg, fontSize: baseFont, lineHeight, fontFamily: readerFontFamily }}>
                  {verse.text}{' '}
                </Text>
              </React.Fragment>
            ))}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  empty: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontWeight: '900',
    fontSize: 22,
    lineHeight: 28,
    marginBottom: 16,
  },
  paragraph: {
    marginBottom: 15,
  },
  verseMark: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
