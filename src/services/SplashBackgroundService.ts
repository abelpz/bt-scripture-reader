import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import type { ImageSourcePropType } from 'react-native';

const DEFAULT_SPLASH_BACKGROUND_SOURCE = require('../../assets/images/splash-icon.png') as ImageSourcePropType;
const CUSTOM_SPLASH_PREFIX = 'startup-background';

type ExtraConfig = {
  defaultSplashBackgroundEnabled?: boolean;
};

function extraConfig(): ExtraConfig {
  return (Constants.expoConfig?.extra ?? {}) as ExtraConfig;
}

function extensionFromAsset(asset: DocumentPicker.DocumentPickerAsset): string {
  const nameMatch = /\.(png|jpe?g|webp)$/i.exec(asset.name ?? '');
  if (nameMatch) return nameMatch[1].toLowerCase().replace('jpeg', 'jpg');

  const mime = String(asset.mimeType ?? '').toLowerCase();
  if (mime.includes('png')) return 'png';
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('webp')) return 'webp';

  return 'png';
}

function documentDirectory() {
  if (!FileSystem.documentDirectory) {
    throw new Error('Document storage is not available on this device.');
  }
  return FileSystem.documentDirectory;
}

export function defaultSplashBackgroundAvailable() {
  return extraConfig().defaultSplashBackgroundEnabled === true;
}

export function splashBackgroundSourceForUri(uri: string | null | undefined): ImageSourcePropType | null {
  if (uri) return { uri };
  return defaultSplashBackgroundAvailable() ? DEFAULT_SPLASH_BACKGROUND_SOURCE : null;
}

export async function pickAndSaveSplashBackground(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    multiple: false,
    type: ['image/png', 'image/jpeg', 'image/webp', 'image/*'],
  });
  if (result.canceled) return null;

  const asset = result.assets[0];
  if (!asset?.uri) return null;

  const extension = extensionFromAsset(asset);
  const targetUri = `${documentDirectory()}${CUSTOM_SPLASH_PREFIX}-${Date.now()}.${extension}`;
  await FileSystem.copyAsync({ from: asset.uri, to: targetUri });
  return targetUri;
}

export async function deleteSavedSplashBackground(uri: string | null | undefined): Promise<void> {
  if (!uri) return;
  const directory = FileSystem.documentDirectory;
  if (!directory || !uri.startsWith(directory)) return;
  await FileSystem.deleteAsync(uri, { idempotent: true });
}
