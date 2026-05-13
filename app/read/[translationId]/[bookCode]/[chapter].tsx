import type { ProcessedScripture } from '@bt-toolkit/usfm-processor';
import { processUSFMSimple } from '@bt-toolkit/usfm-processor';
import { useNavigation } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useLayoutEffect } from 'react';
import { ActivityIndicator, Pressable, View, Text, useColorScheme } from 'react-native';

import { BcvNavigatorModal } from '@/components/BcvNavigatorModal';
import { ScriptureRenderer } from '@/components/ScriptureRenderer';
import { getBookDisplayName } from '@/data/bibleBooks';
import * as Library from '@/services/LibraryService';

export default function ReadChapterScreen() {
  const scheme = useColorScheme();
  const navigation = useNavigation();

  const params = useLocalSearchParams<{ translationId: string; bookCode: string; chapter: string }>();
  const translationId = decodeURIComponent(params.translationId ?? '');
  const bookCode = decodeURIComponent(params.bookCode ?? 'GEN').toUpperCase().slice(0, 3);
  const chapter = Number(decodeURIComponent(params.chapter ?? '1')) || 1;

  const [loading, setLoading] = React.useState(true);
  const [processed, setProcessed] = React.useState<ProcessedScripture | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [bcvOpen, setBcvOpen] = React.useState(false);
  const [bookCodes, setBookCodes] = React.useState<string[]>(['GEN']);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: `${getBookDisplayName(bookCode)} ${chapter}`,
      headerRight: () => (
        <Pressable accessibilityRole="button" onPress={() => setBcvOpen(true)}>
          <Text style={{ color: '#2563eb', fontWeight: '700', marginHorizontal: 8 }}>BCV</Text>
        </Pressable>
      ),
    });
  }, [navigation, bookCode, chapter]);

  React.useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const row = await Library.getBookRow(translationId, bookCode);
        if (!row) {
          setError('Book missing from library.');
          setProcessed(null);
          return;
        }

        let ps: ProcessedScripture | null = null;
        if (row.processedJson) {
          try {
            ps = JSON.parse(row.processedJson) as ProcessedScripture;
          } catch {
            ps = null;
          }
        }
        if (!ps) {
          ps = processUSFMSimple(row.usfmRaw, getBookDisplayName(bookCode));
        }
        setProcessed(ps);
        setError(null);

        const all = await Library.listBooksForTranslation(translationId);
        setBookCodes(all.map((b) => b.bookCode));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setProcessed(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [translationId, bookCode]);

  return (
    <View style={{ flex: 1, backgroundColor: scheme === 'dark' ? '#020617' : '#fff' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 6 }}>
        <Pressable accessibilityRole="button" onPress={() => router.back()}>
          <Text style={{ color: '#2563eb', fontWeight: '700' }}>Library</Text>
        </Pressable>
        <Text style={{ color: scheme === 'dark' ? '#94a3b8' : '#64748b', fontSize: 12 }}>
          cache {translationId.slice(0, 8)}...
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} size="large" />
      ) : error ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
          <Text style={{ color: '#dc2626' }}>{error}</Text>
        </View>
      ) : (
        <ScriptureRenderer
          scripture={processed}
          chapterOnly={chapter}
          bookDisplayName={`${getBookDisplayName(bookCode)} ${chapter}`}
        />
      )}

      <BcvNavigatorModal
        visible={bcvOpen}
        onClose={() => setBcvOpen(false)}
        translationId={translationId}
        bookCodes={bookCodes}
        initialBook={bookCode}
        initialChapter={chapter}
      />
    </View>
  );
}