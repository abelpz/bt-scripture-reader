import React from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  Text,
  View,
  useColorScheme,
} from 'react-native';

import type { TranslationRow } from '@/db/schema';
import { shareAllTranslationsZip, shareTranslationZip } from '@/export/ExportService';
import { usePickAndImport } from '@/hooks/usePickAndImport';
import * as Library from '@/services/LibraryService';
import { useLibraryRefresh } from '@/store/settingsStore';
import { useSettingsStore } from '@/store/settingsStore';

export default function MoreScreen() {
  const scheme = useColorScheme();
  const fg = scheme === 'dark' ? '#f1f5f9' : '#0f172a';
  const muted = scheme === 'dark' ? '#94a3b8' : '#64748b';

  const { pickAndImport } = usePickAndImport();
  const fontScale = useSettingsStore((s) => s.fontScale);
  const setFontScale = useSettingsStore((s) => s.setFontScale);
  const bump = useLibraryRefresh((s) => s.bump);

  const [rows, setRows] = React.useState<TranslationRow[]>([]);
  const [sizes, setSizes] = React.useState<Record<string, string>>({});

  const reload = React.useCallback(async () => {
    setRows(await Library.listAllTranslations());
  }, []);

  React.useEffect(() => {
    reload();
  }, [reload, bump]);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const map: Record<string, string> = {};
      for (const t of rows) {
        const b = await Library.storageBytesForTranslation(t.id);
        map[t.id] = `${(b / (1024 * 1024)).toFixed(2)} MB`;
      }
      if (!cancelled) setSizes(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [rows]);

  return (
    <View style={{ flex: 1, padding: 16, backgroundColor: scheme === 'dark' ? '#020617' : '#f8fafc' }}>
      <Text style={{ color: fg, fontSize: 22, fontWeight: '700', marginBottom: 14 }}>Tools</Text>

      <View style={{ marginBottom: 18 }}>
        <Text style={{ color: fg, fontWeight: '600', marginBottom: 10 }}>
          Reader font ({fontScale.toFixed(2)}x)
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            onPress={() => setFontScale(fontScale - 0.05)}
            style={{ flex: 1, paddingVertical: 10, backgroundColor: '#3b82f6', alignItems: 'center', borderRadius: 12 }}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>Smaller</Text>
          </Pressable>
          <Pressable
            onPress={() => setFontScale(fontScale + 0.05)}
            style={{ flex: 1, paddingVertical: 10, backgroundColor: '#3b82f6', alignItems: 'center', borderRadius: 12 }}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>Larger</Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        onPress={async () => {
          try {
            await pickAndImport('duplicate');
          } catch (e) {
            Alert.alert('Import failed', e instanceof Error ? e.message : String(e));
          }
        }}
        style={{ paddingVertical: 14, backgroundColor: '#10b981', borderRadius: 12, alignItems: 'center', marginBottom: 14 }}
      >
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Import USFM / ZIP...</Text>
      </Pressable>

      <Pressable
        onPress={async () => {
          try {
            await shareAllTranslationsZip();
          } catch (e) {
            Alert.alert('Export failed', e instanceof Error ? e.message : String(e));
          }
        }}
        style={{
          paddingVertical: 14,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: muted,
          alignItems: 'center',
          marginBottom: 22,
        }}
      >
        <Text style={{ color: fg, fontWeight: '600' }}>Share everything (mega-zip)</Text>
      </Pressable>

      <Text style={{ color: muted, marginBottom: 8 }}>Translations</Text>
      <FlatList
        style={{ flex: 1 }}
        data={rows}
        keyExtractor={(t) => t.id}
        ListEmptyComponent={<Text style={{ color: muted }}>No translations imported yet.</Text>}
        renderItem={({ item }) => (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 10,
              borderBottomWidth: 1,
              borderBottomColor: scheme === 'dark' ? '#312e81' : '#dbeafe',
              gap: 8,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: fg, fontWeight: '600' }}>{item.title}</Text>
              <Text style={{ color: muted }}>
                {item.identifier} &middot; {item.languageCode}
              </Text>
              <Text style={{ color: muted, fontSize: 12 }}>approx {sizes[item.id] ?? '---'} local</Text>
            </View>
            <Pressable onPress={() => shareTranslationZip(item)}>
              <Text style={{ color: '#2563eb', fontWeight: '600' }}>Zip</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                Alert.alert('Delete translation?', `${item.title} will be erased locally.`, [
                  { text: 'Cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                      await Library.deleteTranslationCascade(item.id);
                      bump();
                      await reload();
                    },
                  },
                ])
              }
            >
              <Text style={{ color: '#dc2626', fontWeight: '600' }}>Del</Text>
            </Pressable>
          </View>
        )}
      />
    </View>
  );
}
