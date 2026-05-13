import { useFocusEffect } from '@react-navigation/native';
import { router, type Href, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  Text,
  View,
  useColorScheme,
} from 'react-native';

import { BcvNavigatorModal } from '@/components/BcvNavigatorModal';
import * as Library from '@/services/LibraryService';
import { useLibraryRefresh } from '@/store/settingsStore';

export default function BooksScreen() {
  const scheme = useColorScheme();
  const fg = scheme === 'dark' ? '#f1f5f9' : '#0f172a';
  const muted = scheme === 'dark' ? '#94a3b8' : '#64748b';
  const card = scheme === 'dark' ? '#0f172a' : '#fff';

  const { translationId } = useLocalSearchParams<{ translationId: string; langCode?: string }>();
  const decodedId = decodeURIComponent(translationId ?? '');

  const tick = useLibraryRefresh((s) => s.tick);
  const [meta, setMeta] = useState<Awaited<ReturnType<typeof Library.getTranslation>> | null>(null);
  const [books, setBooks] = useState<Awaited<ReturnType<typeof Library.listBooksForTranslation>>>(
    []
  );
  const [bcvVisible, setBcvVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void tick;
      (async () => {
        if (!decodedId) return;
        const tRow = await Library.getTranslation(decodedId);
        setMeta(tRow);
        const b = await Library.listBooksForTranslation(decodedId);
        setBooks(b);
      })();
    }, [decodedId, tick])
  );

  const bookCodes = useMemo(() => books.map((b) => b.bookCode), [books]);

  return (
    <View style={{ flex: 1, padding: 12, backgroundColor: scheme === 'dark' ? '#020617' : '#f8fafc' }}>
      <Text style={{ color: fg, fontSize: 20, fontWeight: '800', marginBottom: 12 }}>
        {meta?.title ?? 'Books'}
      </Text>
      <Text style={{ color: muted, marginBottom: 10 }}>{meta?.subtitle ?? meta?.identifier}</Text>

      <Pressable onPress={() => setBcvVisible(true)} style={{ marginBottom: 16 }}>
        <Text style={{ color: '#2563eb', fontWeight: '700' }}>Navigate (book chapter verse)</Text>
      </Pressable>

      <FlatList
        data={books}
        keyExtractor={(b) => b.id}
        ListEmptyComponent={<Text style={{ color: muted }}>No books in this bundle.</Text>}
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              router.push(
                `/read/${encodeURIComponent(decodedId)}/${encodeURIComponent(item.bookCode.toUpperCase())}/1` as Href
              )
            }
            style={{ padding: 14, marginBottom: 10, borderRadius: 14, backgroundColor: card }}
          >
            <Text style={{ color: fg, fontSize: 17, fontWeight: '700' }}>{item.title}</Text>
            <Text style={{ color: muted }}>{item.bookCode}</Text>
          </Pressable>
        )}
      />

      <BcvNavigatorModal
        visible={bcvVisible}
        translationId={decodedId}
        bookCodes={bookCodes.length ? bookCodes : ['GEN', 'MAT', 'PSA']}
        onClose={() => setBcvVisible(false)}
        initialBook={bookCodes[0] ?? 'GEN'}
        initialChapter={1}
      />
    </View>
  );
}
