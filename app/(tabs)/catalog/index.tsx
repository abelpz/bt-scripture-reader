import React from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Text,
  Pressable,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';

import { dispatchFileImport } from '@/import/ImportDispatcher';
import type { Door43CatalogRow } from '@/services/Door43CatalogService';
import * as Door43 from '@/services/Door43CatalogService';
import { useLibraryRefresh } from '@/store/settingsStore';

export default function CatalogScreen() {
  const scheme = useColorScheme();
  const fg = scheme === 'dark' ? '#f1f5f9' : '#0f172a';
  const muted = scheme === 'dark' ? '#94a3b8' : '#64748b';
  const bump = useLibraryRefresh((s) => s.bump);

  const [lang, setLang] = React.useState('en');
  const [loading, setLoading] = React.useState(false);
  const [online, setOnline] = React.useState(true);
  const [results, setResults] = React.useState<Door43CatalogRow[]>([]);

  React.useEffect(() => {
    Door43.isOnline().then(setOnline);
  }, []);

  const search = async () => {
    if (!online) {
      Alert.alert('Offline', 'Connect to wifi or cellular to browse Door43.');
      return;
    }
    setLoading(true);
    try {
      const rows = await Door43.searchScriptureCatalog(lang.trim() || 'en');
      setResults(rows.slice(0, 80));
    } catch (e) {
      Alert.alert('Catalog error', e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const downloadResource = async (row: Door43CatalogRow) => {
    try {
      setLoading(true);
      const url = await Door43.resolveZipballForRow(row);
      if (!url) throw new Error('No zip URL for resource');
      const uri = await Door43.downloadZipToCache(url);
      const slug = `${row.repo?.owner?.username ?? row.repo?.owner?.login ?? row.owner?.username ?? ''}_${
    row.name ?? 'door43'
  }`;
      await dispatchFileImport({
        uri,
        filename: `${slug.replace(/[^\w_-]+/g, '-')}.zip`,
        conflict: 'duplicate',
        source: 'door43',
      });
      bump();
      Alert.alert('Imported', `${row.title ?? row.name} stored for offline reading.`);
    } catch (e) {
      Alert.alert('Download/import failed', e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, padding: 14, backgroundColor: scheme === 'dark' ? '#020617' : '#f8fafc' }}>
      <Text style={{ color: fg, fontSize: 22, fontWeight: '700', marginBottom: 16 }}>
        Door43 catalog (online)
      </Text>
      {!online ? (
        <Text style={{ marginBottom: 12, color: '#f97316' }}>You appear offline. Catalog search needs internet.</Text>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        <TextInput
          value={lang}
          placeholder="Language tag (ex: en, es)"
          placeholderTextColor={muted}
          onChangeText={setLang}
          style={{
            flex: 1,
            borderRadius: 10,
            padding: 10,
            backgroundColor: scheme === 'dark' ? '#0f172a' : '#fff',
            color: fg,
          }}
        />
        <Pressable
          disabled={loading}
          onPress={search}
          style={{ paddingHorizontal: 16, justifyContent: 'center', backgroundColor: '#2563eb', borderRadius: 10 }}
        >
          <Text style={{ color: '#fff', fontWeight: '700' }}>Go</Text>
        </Pressable>
      </View>

      {loading ? <ActivityIndicator size="large" /> : null}

      <FlatList
        style={{ flex: 1 }}
        data={results}
        keyExtractor={(item, idx) => `${item.name ?? item.identifier ?? idx}`}
        renderItem={({ item }) => (
          <Pressable
            style={{
              padding: 14,
              marginVertical: 6,
              borderRadius: 14,
              backgroundColor: scheme === 'dark' ? '#0f172a' : '#ffffff',
              borderWidth: 1,
              borderColor: scheme === 'dark' ? '#1f2937' : '#cbd5f5',
            }}
            onPress={() => downloadResource(item)}
          >
            <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{item.title ?? item.name}</Text>
            <Text style={{ color: muted }}>
              {(item.repo?.owner?.username ?? item.owner?.username ?? '')}/{item.name}
            </Text>
            <Text style={{ color: '#2563eb', marginTop: 6 }}>Tap to download + import</Text>
          </Pressable>
        )}
      />
    </View>
  );
}
