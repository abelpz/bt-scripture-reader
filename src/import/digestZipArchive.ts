import JSZip from 'jszip';

import { analyzeDetectedBundle, pickManifestPaths } from '@/import/ManifestDetector';
import type { TranslationIdentity } from '@/import/types';
import { findMatchingZipMember } from '@/import/zipPathUtils';

export async function readUriToArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const res = await fetch(uri);
  return res.arrayBuffer();
}

/** Import from a local zip URI; returns payloads for persist layer. */
export async function digestZipArchive(uri: string): Promise<{
  identity: TranslationIdentity;
  volumes: Array<{ bookCode: string; usfm: string }>;
}> {
  const buf = await readUriToArrayBuffer(uri);
  const zip = await JSZip.loadAsync(buf);
  const paths = Object.keys(zip.files).filter((p) => !zip.files[p].dir).map((p) => p.replace(/\\/g, '/'));

  const { yaml: yamlPath, json: jsonPath } = pickManifestPaths(paths);

  let yamlText: string | null = null;
  let jsonText: string | null = null;

  if (yamlPath && zip.files[yamlPath]) {
    yamlText = await zip.files[yamlPath].async('text');
  }
  if (jsonPath && zip.files[jsonPath]) {
    jsonText = await zip.files[jsonPath].async('text');
  }

  const bundle = analyzeDetectedBundle(paths, yamlText, jsonText);
  if (!bundle?.books?.length) {
    throw new Error('No scripture USFM content found in this archive.');
  }

  const volumesMap = new Map<string, string>();

  for (const b of bundle.books) {
    const member = findMatchingZipMember(paths, b.path);
    if (!member) continue;
    const zf = zip.files[member];
    if (!zf || zf.dir) continue;

    const usfm = (await zf.async('string')) as string;
    const bookCode = b.identifier.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'UNK';
    volumesMap.set(bookCode, usfm);
  }

  if (!volumesMap.size) {
    for (const p of paths.filter((path) => /\.(?:usfm|USFM)$/i.test(path))) {
      const zf = zip.files[p];
      if (!zf || zf.dir) continue;
      const usfm = (await zf.async('string')) as string;
      const code = /\\id\s+([A-Za-z0-9]{3})\b/i.exec(usfm)?.[1]?.toUpperCase() ?? 'UNK';
      volumesMap.set(code.slice(0, 3), usfm);
    }
  }

  if (!volumesMap.size) {
    throw new Error('Could not locate any USFM members inside ZIP.');
  }

  const volumes = [...volumesMap.entries()].map(([bookCode, usfm]) => ({ bookCode, usfm }));

  return { identity: bundle.identity, volumes };
}
