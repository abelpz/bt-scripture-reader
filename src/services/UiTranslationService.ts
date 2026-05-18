import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import {
  BUNDLED_UI_LANGUAGE_PACKS,
  normalizeUiLanguagePack,
  type UiLanguagePack,
  uiTranslationTemplate,
} from '@/domain/i18n/uiTranslations';

const KEY = 'sr_custom_ui_translations_v1';

function safeFilename(value: string, fallback: string): string {
  const safe = value.replace(/[^a-z0-9_.-]+/gi, '_').replace(/^_+|_+$/g, '');
  return safe || fallback;
}

async function shareJson(filename: string, payload: unknown) {
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error('cacheDirectory unavailable');
  const uri = `${dir}${safeFilename(filename, 'ui-translation.json')}`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(payload, null, 2), {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const can = await Sharing.isAvailableAsync();
  if (!can) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(uri);
}

export async function loadCustomUiLanguagePacks(): Promise<UiLanguagePack[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => normalizeUiLanguagePack(item));
  } catch {
    return [];
  }
}

export async function saveCustomUiLanguagePack(pack: UiLanguagePack): Promise<void> {
  const current = await loadCustomUiLanguagePacks();
  const next = [pack, ...current.filter((item) => item.id !== pack.id)];
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
}

export async function pickAndImportUiLanguagePack(): Promise<UiLanguagePack | null> {
  const result = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    multiple: false,
    type: ['application/json', 'text/json', 'text/plain', '*/*'],
  });
  if (result.canceled) return null;

  const uri = result.assets[0]?.uri;
  if (!uri) return null;

  const text = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
  const pack = normalizeUiLanguagePack(JSON.parse(text));
  await saveCustomUiLanguagePack(pack);
  return pack;
}

export async function shareUiLanguageTemplate(): Promise<void> {
  await shareJson('bt-scripture-reader-ui-translation-template.json', uiTranslationTemplate());
}

export async function shareUiLanguagePack(
  languageId: string,
  customPacks: UiLanguagePack[]
): Promise<void> {
  const pack =
    customPacks.find((item) => item.id === languageId) ??
    BUNDLED_UI_LANGUAGE_PACKS.find((item) => item.id === languageId) ??
    BUNDLED_UI_LANGUAGE_PACKS[0];
  await shareJson(`bt-scripture-reader-ui-${pack.id}.json`, pack);
}
