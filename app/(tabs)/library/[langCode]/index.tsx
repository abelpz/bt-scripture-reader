import { useFocusEffect } from '@react-navigation/native';
import type { Href } from 'expo-router';
import { Link, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, Text, View, useColorScheme } from 'react-native';

import { useLibraryRefresh } from '@/store/settingsStore';
import * as Library from '@/services/LibraryService';

export default function TranslationsScreen() {
  const { langCode } = useLocalSearchParams<{ langCode: string }>();
  const scheme = useColorScheme();
  const fg = scheme === 'dark' ? '#f1f5f9' : '#0f172a';
  const muted = scheme === 'dark' ? '#94a3b8' : '#64748b';
  const card = scheme === 'dark' ? '#0f172a' : '#fff';

  const tick = useLibraryRefresh((s) => s.tick);
  const code = decodeURIComponent(langCode ?? 'und');

  const [rows, setRows] = useState<Awaited<ReturnType<typeof Library.listTranslationsForLanguage>>>(
    []
  );

  useFocusEffect(
    useCallback(() => {
      void tick;
      (async () => {
        setRows(await Library.listTranslationsForLanguage(code));
      })();
    }, [code, tick])
  );

  return (
    <View style={{ flex: 1, padding: 12, backgroundColor: scheme === 'dark' ? '#020617' : '#f8fafc' }}>
      <Text style={{ color: fg, fontSize: 20, fontWeight: '700', marginBottom: 14 }}>{code}</Text>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <Text style={{ color: muted }}>No translations for this language yet.</Text>
        }
        renderItem={({ item }) => (
          <Link
            href={
              `/library/${encodeURIComponent(code)}/${encodeURIComponent(item.id)}` as Href
            }
            asChild
          >
            <Pressable style={{ padding: 14, marginBottom: 10, borderRadius: 14, backgroundColor: card }}>
              <Text style={{ color: fg, fontSize: 17, fontWeight: '700' }}>{item.title}</Text>
              <Text style={{ color: muted }}>{item.identifier}</Text>
              {item.version ? <Text style={{ color: muted }}>v{item.version}</Text> : null}
            </Pressable>
          </Link>
        )}
      />
    </View>
  );
}
