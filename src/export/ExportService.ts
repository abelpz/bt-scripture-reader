import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';

import type { TranslationRow } from '@/db/schema';
import * as Library from '@/services/LibraryService';

export async function shareUsfm(text: string, filename: string) {
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error('cacheDirectory unavailable');
  const uri = `${dir}${filename.replace(/[^a-z0-9_.-]+/gi, '_')}`;
  await FileSystem.writeAsStringAsync(uri, text, { encoding: FileSystem.EncodingType.UTF8 });
  const can = await Sharing.isAvailableAsync();
  if (!can) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(uri);
}

export async function shareTranslationZip(translation: TranslationRow) {
  const bookRows = await Library.listBooksForTranslation(translation.id);
  const zip = new JSZip();
  const folder =
    `${translation.identifier}_${translation.languageCode}`.replace(/[^a-z0-9_-]+/gi, '_') ||
    translation.id.slice(0, 12);

  if (translation.manifestRaw) {
    const fname =
      translation.manifestType === 'burrito-json' ? 'metadata.json' : 'manifest.yaml';
    zip.file(`${folder}/${fname}`, translation.manifestRaw);
  } else {
    zip.file(
      `${folder}/manifest.yaml`,
      `# scripture-reader generated export\nidentifier: "${translation.identifier}"\ntitle: "${translation.title}"\ncode: "${translation.languageCode}"\n`
    );
  }

  for (const b of bookRows) {
    zip.file(`${folder}/${b.bookCode}.usfm`, b.usfmRaw);
  }

  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error('cacheDirectory unavailable');
  const uri = `${dir}export-${translation.identifier}-${Date.now()}.zip`;
  const base64 = await zip.generateAsync({ type: 'base64' });
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
  await Sharing.shareAsync(uri);
}

export async function shareAllTranslationsZip() {
  const { getDb } = await import('@/db/database');
  const { translations } = await import('@/db/schema');
  const all = await getDb().select().from(translations);
  const zip = new JSZip();
  let i = 0;
  for (const t of all) {
    const books = await Library.listBooksForTranslation(t.id);
    const root =
      `${t.identifier}_${t.languageCode}`.replace(/[^a-z0-9_-]+/gi, '_') || `t${i++}`;
    if (t.manifestRaw && t.manifestType !== 'burrito-json') {
      zip.file(`${root}/manifest.yaml`, t.manifestRaw);
    }
    if (t.manifestRaw && t.manifestType === 'burrito-json') {
      zip.file(`${root}/metadata.json`, t.manifestRaw);
    }
    for (const b of books) zip.file(`${root}/${b.bookCode}.usfm`, b.usfmRaw);
  }
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error('cacheDirectory unavailable');
  const uri = `${dir}export-all-${Date.now()}.zip`;
  const base64 = await zip.generateAsync({ type: 'base64' });
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
  await Sharing.shareAsync(uri);
}
