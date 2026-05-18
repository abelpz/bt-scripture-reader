import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import { Platform } from 'react-native';

import type { BookRow, TranslationRow } from '@/db/schema';
import * as Library from '@/services/LibraryService';

const ZIP_MIME_TYPE = 'application/zip';

type ZipArchive = {
  filename: string;
  base64: string;
};

function zipSafeName(value: string, fallback: string): string {
  const safe = value.replace(/[^a-z0-9_.-]+/gi, '_').replace(/^_+|_+$/g, '');
  return safe || fallback;
}

function yamlString(value: unknown): string {
  return JSON.stringify(String(value ?? ''));
}

async function buildImportableRcManifest(
  translation: TranslationRow,
  bookRows: BookRow[]
): Promise<string> {
  const language = await Library.resolveLanguageDisplay(translation.languageCode);
  const version = translation.version || '1';
  const license = translation.license || 'Unknown';
  const projectLines = bookRows.flatMap((book) => [
    `  - identifier: ${yamlString(book.bookCode.toUpperCase())}`,
    `    title: ${yamlString(book.title || book.bookCode.toUpperCase())}`,
    `    path: ${yamlString(`./${book.bookCode.toUpperCase()}.usfm`)}`,
  ]);

  return [
    '# scripture-reader generated export',
    'dublin_core:',
    '  conformsto: rc0.2',
    `  identifier: ${yamlString(translation.identifier)}`,
    `  title: ${yamlString(translation.title)}`,
    '  language:',
    `    identifier: ${yamlString(language.code || translation.languageCode)}`,
    `    title: ${yamlString(language.name || translation.languageCode)}`,
    `    direction: ${yamlString(language.direction || 'ltr')}`,
    `  version: ${yamlString(version)}`,
    `  rights: ${yamlString(license)}`,
    'projects:',
    ...projectLines,
    '',
  ].join('\n');
}

async function shareFile(uri: string) {
  const can = await Sharing.isAvailableAsync();
  if (!can) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(uri);
}

async function writeZipToCache(archive: ZipArchive): Promise<string> {
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error('cacheDirectory unavailable');
  const uri = `${dir}${archive.filename}`;
  await FileSystem.writeAsStringAsync(uri, archive.base64, { encoding: FileSystem.EncodingType.Base64 });
  return uri;
}

async function buildTranslationZipArchive(translation: TranslationRow): Promise<ZipArchive> {
  const bookRows = await Library.listBooksForTranslation(translation.id);
  if (!bookRows.length) {
    throw new Error('This Bible does not have any books to export yet.');
  }

  const zip = new JSZip();
  const folder = zipSafeName(
    `${translation.identifier}_${translation.languageCode}`,
    translation.id.slice(0, 12)
  );

  zip.file(`${folder}/manifest.yaml`, await buildImportableRcManifest(translation, bookRows));

  if (translation.manifestRaw) {
    const sourceName =
      translation.manifestType === 'burrito-json'
        ? 'source-metadata.json'
        : 'source-manifest.yaml';
    zip.file(`${folder}/${sourceName}`, translation.manifestRaw);
  }

  for (const b of bookRows) {
    zip.file(`${folder}/${b.bookCode.toUpperCase()}.usfm`, b.usfmRaw);
  }

  return {
    filename: `export-${zipSafeName(translation.identifier, 'bible')}-${Date.now()}.zip`,
    base64: await zip.generateAsync({ type: 'base64' }),
  };
}

export async function shareUsfm(text: string, filename: string) {
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error('cacheDirectory unavailable');
  const uri = `${dir}${zipSafeName(filename, 'book.usfm')}`;
  await FileSystem.writeAsStringAsync(uri, text, { encoding: FileSystem.EncodingType.UTF8 });
  await shareFile(uri);
}

export async function shareTranslationZip(translation: TranslationRow) {
  const archive = await buildTranslationZipArchive(translation);
  const uri = await writeZipToCache(archive);
  await shareFile(uri);
}

export async function saveTranslationZipToDevice(
  translation: TranslationRow
): Promise<{ saved: true; filename: string; uri: string } | { saved: false }> {
  if (Platform.OS !== 'android') {
    throw new Error('Saving directly to a folder is only available on Android. Use Share to save through the system picker.');
  }

  const archive = await buildTranslationZipArchive(translation);
  const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permissions.granted) return { saved: false };

  const uri = await FileSystem.StorageAccessFramework.createFileAsync(
    permissions.directoryUri,
    archive.filename,
    ZIP_MIME_TYPE
  );
  await FileSystem.StorageAccessFramework.writeAsStringAsync(uri, archive.base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return { saved: true, filename: archive.filename, uri };
}

export async function shareAllTranslationsZip() {
  const { getDb } = await import('@/db/database');
  const { translations } = await import('@/db/schema');
  const all = await getDb().select().from(translations);
  const zip = new JSZip();
  let i = 0;
  for (const t of all) {
    const books = await Library.listBooksForTranslation(t.id);
    const root = zipSafeName(`${t.identifier}_${t.languageCode}`, `t${i++}`);
    zip.file(
      `${root}/manifest.yaml`,
      await buildImportableRcManifest(t, books)
    );
    if (t.manifestRaw) {
      const sourceName =
        t.manifestType === 'burrito-json'
          ? 'source-metadata.json'
          : 'source-manifest.yaml';
      zip.file(`${root}/${sourceName}`, t.manifestRaw);
    }
    for (const b of books) zip.file(`${root}/${b.bookCode.toUpperCase()}.usfm`, b.usfmRaw);
  }
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error('cacheDirectory unavailable');
  const uri = `${dir}export-all-${Date.now()}.zip`;
  const base64 = await zip.generateAsync({ type: 'base64' });
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
  await shareFile(uri);
}
