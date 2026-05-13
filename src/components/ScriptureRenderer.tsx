import type { ProcessedScripture } from '@bt-toolkit/usfm-processor';
import React, { useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';

export interface ScriptureRendererProps {
  /** Full book USFM — component filters to `chapterOnly` internally */
  scripture: ProcessedScripture | null;
  chapterOnly?: number;
  bookDisplayName?: string;
}

/**
 * Lightweight reader forked from foundations-bt: renders flattened verses for one chapter when provided.
 */
export function ScriptureRenderer({
  scripture,
  chapterOnly,
  bookDisplayName,
}: ScriptureRendererProps) {
  const theme = useColorScheme();
  const fontScale = useSettingsStore((s) => s.fontScale);

  const lines = useMemo(() => {
    if (!scripture?.chapters?.length) return [];
    const chs =
      chapterOnly != null ? scripture.chapters.filter((c) => c.number === chapterOnly) : scripture.chapters;
    const verses: Array<{ chap: number; num: number; text: string }> = [];
    for (const ch of chs) {
      for (const v of ch.verses) {
        verses.push({ chap: ch.number, num: v.number, text: v.text });
      }
    }
    return verses;
  }, [scripture, chapterOnly]);

  if (!scripture || !lines.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.muted}>No verses to display.</Text>
      </View>
    );
  }

  const fg = theme === 'dark' ? '#e2e8f0' : '#1f2937';
  const vn = theme === 'dark' ? '#94a3b8' : '#64748b';

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {bookDisplayName ? (
        <Text style={[styles.title, { color: fg, marginBottom: 12 }]}>
          {bookDisplayName}
          {chapterOnly != null ? ` · ${chapterOnly}` : ''}
        </Text>
      ) : null}
      {lines.map((v) => (
        <Text key={`${v.chap}-${v.num}`} style={{ marginBottom: 10 }}>
          <Text style={[styles.verseMark, { color: vn }, { fontSize: 12 * fontScale }]}>
            {v.num}{' '}
          </Text>
          <Text style={[{ fontSize: 17 * fontScale, lineHeight: 26 * fontScale, color: fg }]}>
            {v.text}
          </Text>
        </Text>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  empty: { flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center' },
  muted: { color: '#64748b' },
  title: { fontWeight: '700', fontSize: 20 },
  verseMark: { fontWeight: '700', fontVariant: ['tabular-nums'] },
});
