import AsyncStorage from '@react-native-async-storage/async-storage';

import * as Library from '@/services/LibraryService';

const KEY = 'sr_last_read_v1';

export type LastReadPosition = {
  translationId: string;
  bookCode: string;
  chapter: number;
  verse: number;
};

export async function getLastRead(): Promise<LastReadPosition | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<LastReadPosition>;
    if (!p.translationId || !p.bookCode) return null;
    const chapter =
      typeof p.chapter === 'number' ? p.chapter : Math.floor(Number(p.chapter)) || 1;
    const verse = typeof p.verse === 'number' ? p.verse : Math.floor(Number(p.verse)) || 1;
    return {
      translationId: String(p.translationId),
      bookCode: String(p.bookCode).toUpperCase().slice(0, 3),
      chapter: Math.max(1, chapter),
      verse: Math.max(1, verse),
    };
  } catch {
    return null;
  }
}

export async function setLastRead(pos: LastReadPosition): Promise<void> {
  await AsyncStorage.setItem(
    KEY,
    JSON.stringify({
      translationId: pos.translationId,
      bookCode: pos.bookCode.toUpperCase().slice(0, 3),
      chapter: Math.max(1, pos.chapter),
      verse: Math.max(1, pos.verse),
    }),
  );
}

export async function clearLastRead(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

export async function clearLastReadIfTranslation(translationId: string): Promise<void> {
  const last = await getLastRead();
  if (last?.translationId === translationId) {
    await clearLastRead();
  }
}

export async function isLastReadValid(pos: LastReadPosition): Promise<boolean> {
  const t = await Library.getTranslation(pos.translationId);
  if (!t) return false;
  const row = await Library.getBookRow(pos.translationId, pos.bookCode);
  return Boolean(row);
}
