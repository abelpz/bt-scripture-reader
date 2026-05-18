import AsyncStorage from '@react-native-async-storage/async-storage';
import { Asset } from 'expo-asset';

import {
  bundledBibleAssets,
  type BundledBibleAsset,
} from '@/generated/bundledBibles';
import { dispatchFileImport } from '@/import/ImportDispatcher';
import type { ImportConflictAction } from '@/import/types';
import * as Library from '@/services/LibraryService';

const STORAGE_KEY = 'scripture-reader:bundled-bibles:v1';

type BundledBibleInstallRecord = {
  id: string;
  fingerprint?: string;
  status: 'ok' | 'skipped' | 'error';
  translationId?: string;
  errorMessage?: string;
  installedAt: number;
};

export type BundledBibleInstallResult = {
  available: number;
  changed: boolean;
  records: BundledBibleInstallRecord[];
};

let inFlightInstall: Promise<BundledBibleInstallResult> | null = null;

async function readRecords(): Promise<Record<string, BundledBibleInstallRecord>> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, BundledBibleInstallRecord>;
  } catch {
    return {};
  }
}

async function writeRecords(records: Record<string, BundledBibleInstallRecord>) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

async function resolveBundledAssetUri(item: BundledBibleAsset): Promise<string> {
  const asset = Asset.fromModule(item.asset);
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  if (!uri) {
    throw new Error(`Bundled Bible asset "${item.id}" did not resolve to a readable URI.`);
  }
  return uri;
}

async function installBundledBible(
  item: BundledBibleAsset,
  conflict: ImportConflictAction,
): Promise<BundledBibleInstallRecord> {
  const uri = await resolveBundledAssetUri(item);
  const output = await dispatchFileImport({
    uri,
    filename: item.filename,
    conflict,
    source: 'bundled',
    languageGuess: item.languageGuess,
  });

  return {
    id: item.id,
    fingerprint: item.fingerprint,
    status: 'translationId' in output ? 'ok' : 'skipped',
    translationId: 'translationId' in output ? output.translationId : undefined,
    installedAt: Date.now(),
  };
}

async function installBundledBiblesNow({
  force = false,
  conflict = 'replace',
}: {
  force?: boolean;
  conflict?: ImportConflictAction;
} = {}): Promise<BundledBibleInstallResult> {
  if (bundledBibleAssets.length === 0) {
    return { available: 0, changed: false, records: [] };
  }

  const records = await readRecords();
  const existingLanguageCount = await Library.countLanguagesWithTranslations();
  const shouldIgnorePreviousRecords = existingLanguageCount === 0;
  const nextRecords = { ...records };
  const changedRecords: BundledBibleInstallRecord[] = [];

  for (const item of bundledBibleAssets) {
    const previous = records[item.id];
    const alreadyInstalled =
      previous?.status === 'ok' &&
      previous.fingerprint === item.fingerprint &&
      !shouldIgnorePreviousRecords;

    if (!force && alreadyInstalled) {
      continue;
    }

    try {
      const record = await installBundledBible(item, conflict);
      nextRecords[item.id] = record;
      changedRecords.push(record);
    } catch (error) {
      const record: BundledBibleInstallRecord = {
        id: item.id,
        fingerprint: item.fingerprint,
        status: 'error',
        errorMessage: error instanceof Error ? error.message : String(error),
        installedAt: Date.now(),
      };
      nextRecords[item.id] = record;
      changedRecords.push(record);
      console.warn(`Bundled Bible import failed for "${item.id}":`, record.errorMessage);
    }
  }

  if (changedRecords.length > 0) {
    await writeRecords(nextRecords);
  }

  return {
    available: bundledBibleAssets.length,
    changed: changedRecords.length > 0,
    records: changedRecords,
  };
}

export async function ensureBundledBiblesImported(options?: {
  force?: boolean;
  conflict?: ImportConflictAction;
}): Promise<BundledBibleInstallResult> {
  if (!inFlightInstall || options?.force) {
    inFlightInstall = installBundledBiblesNow(options).finally(() => {
      inFlightInstall = null;
    });
  }

  return inFlightInstall;
}
