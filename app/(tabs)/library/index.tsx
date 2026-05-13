import { useFocusEffect } from '@react-navigation/native';
import type { Href } from 'expo-router';
import { Link } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, Text, View, useColorScheme } from 'react-native';

import { useLibraryRefresh } from '@/store/settingsStore';
import * as Library from '@/services/LibraryService';

export default function LibraryLanguagesScreen() {
  const scheme = useColorScheme();
  const fg = scheme === 'dark' ? '#f1f5f9' : '#0f172a';
  const muted = scheme === 'dark' ? '#94a3b8' : '#64748b';
  const card = scheme === 'dark' ? '#0f172a' : '#fff';

  const tick = useLibraryRefresh((s) => s.tick);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof Library.listLanguagesWithTranslations>>>(
    []
  );

  useFocusEffect(
    useCallback(() => {
      void tick;
      (async () => {
        const data = await Library.listLanguagesWithTranslations();
        setRows(data);
      })();
    }, [tick])
  );

  if (!rows.length) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <Text style={{ color: muted, fontSize: 15, textAlign: 'center' }}>
          Import a USFM file or ZIP (including Door43 scripture bundles). Use Import on the More tab.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, padding: 12, backgroundColor: scheme === 'dark' ? '#020617' : '#f8fafc' }}>
      <Text style={{ color: fg, fontSize: 22, fontWeight: '700', marginBottom: 16 }}>By language</Text>
      <FlatList
        key={tick}
        data={rows}
        keyExtractor={(item) => item.code}
        renderItem={({ item }) => (
          <Link
            href={`/library/${encodeURIComponent(item.code)}` as Href}
            asChild
          >
            <Pressable style={{ padding: 14, marginBottom: 10, borderRadius: 14, backgroundColor: card }}>
              <Text style={{ color: fg, fontSize: 18, fontWeight: '700' }}>{item.name}</Text>
              <Text style={{ color: muted }}>{item.code}</Text>
            </Pressable>
          </Link>
        )}
      />
    </View>
  );
}
