import type { ProcessedScripture } from '@bt-toolkit/usfm-processor';
import { processUSFMSimple } from '@bt-toolkit/usfm-processor';
import { useFocusEffect } from '@react-navigation/native';
import React from 'react';
import {
  BackHandler,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CHROME_HEIGHT,
  GAP_ABOVE_TAB,
  TAB_BAR_HEIGHT,
} from '@/components/ReaderBottomChrome';
import { getBookDisplayName } from '@/data/bibleBooks';
import { buildBookTitleMap } from '@/domain/library/libraryModels';
import {
  paragraphBlocksForChapter,
  type ScriptureParagraphBlock,
} from '@/domain/reader/scriptureBlocks';
import { neighborChapter } from '@/lib/readerNavigation';
import type { ReaderRouterPort } from '@/navigation/routerPorts';
import * as Library from '@/services/LibraryService';
import * as LastRead from '@/services/LastReadService';
import { useReaderChromeStore } from '@/store/readerChromeStore';

export type ReaderRouteParams = {
  translationId?: string;
  bookCode?: string;
  chapter?: string;
  verse?: string | string[];
};

function decodeParam(value: string | undefined, fallback: string): string {
  if (value == null) return fallback;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function numberParam(value: string | undefined, fallback: number): number {
  const decoded = decodeParam(value, String(fallback));
  return Math.max(1, Math.floor(Number(decoded)) || fallback);
}

function useReadBottomPadding(): number {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  return bottomInset + TAB_BAR_HEIGHT + GAP_ABOVE_TAB + CHROME_HEIGHT + 32;
}

export function useReaderController({
  params,
  router,
}: {
  params: ReaderRouteParams;
  router: ReaderRouterPort;
}) {
  const bottomPad = useReadBottomPadding();
  const setImmersion = useReaderChromeStore((state) => state.setImmersion);
  const immersion = useReaderChromeStore((state) => state.immersion);
  const scrollYRef = React.useRef(0);

  const translationId = decodeParam(params.translationId, '');
  const bookCode = decodeParam(params.bookCode, 'GEN').toUpperCase().slice(0, 3);
  const chapter = numberParam(params.chapter, 1);
  const rawVerse = params.verse;
  const verseParam = Array.isArray(rawVerse) ? rawVerse[0] : rawVerse;
  const verseNum = numberParam(verseParam, 1);

  const [loading, setLoading] = React.useState(true);
  const [blocks, setBlocks] = React.useState<ScriptureParagraphBlock[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [bookMissing, setBookMissing] = React.useState(false);
  const [bcvOpen, setBcvOpen] = React.useState(false);
  const [translationPickerOpen, setTranslationPickerOpen] = React.useState(false);
  const [bookCodes, setBookCodes] = React.useState<string[]>(['GEN']);
  const [bookTitleByCode, setBookTitleByCode] = React.useState<Record<string, string>>({});
  const [bookHeaderTitle, setBookHeaderTitle] = React.useState(() => getBookDisplayName(bookCode));

  useFocusEffect(
    React.useCallback(() => {
      setImmersion(false);
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.goBackOrBible();
        return true;
      });
      return () => {
        sub.remove();
        setImmersion(false);
      };
    }, [router, setImmersion]),
  );

  const onChooseTranslation = React.useCallback(
    async (newTranslationId: string) => {
      setTranslationPickerOpen(false);
      if (newTranslationId === translationId) return;

      const rows = await Library.listBooksForTranslation(newTranslationId);
      const codes = new Set(rows.map((book) => book.bookCode.toUpperCase()));
      const keepBook = codes.has(bookCode);
      const nextBook = (keepBook ? bookCode : rows[0]?.bookCode ?? 'GEN').toUpperCase().slice(0, 3);
      const nextChapter = keepBook ? chapter : 1;

      router.openRead(
        { translationId: newTranslationId, bookCode: nextBook, chapter: nextChapter },
        'replace',
      );
    },
    [bookCode, chapter, router, translationId],
  );

  React.useEffect(() => {
    setBookHeaderTitle(getBookDisplayName(bookCode));
  }, [bookCode]);

  React.useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const row = await Library.getBookRow(translationId, bookCode);
        if (cancelled) return;

        if (!row) {
          setBookMissing(true);
          setBlocks([]);
          setError(null);
          return;
        }

        setBookMissing(false);
        const displayTitle = row.title?.trim() && row.title.trim().length > 0
          ? row.title.trim()
          : getBookDisplayName(bookCode);
        setBookHeaderTitle(displayTitle);

        let scripture: ProcessedScripture | null = null;
        if (row.processedJson) {
          try {
            scripture = JSON.parse(row.processedJson) as ProcessedScripture;
          } catch {
            scripture = null;
          }
        }
        if (!scripture) {
          scripture = processUSFMSimple(row.usfmRaw, displayTitle);
        }

        setBlocks(paragraphBlocksForChapter(scripture, chapter));
        setError(null);

        const allBooks = await Library.listBooksForTranslation(translationId);
        if (cancelled) return;
        setBookCodes(allBooks.map((book) => book.bookCode));
        setBookTitleByCode(buildBookTitleMap(allBooks));
      } catch (caught) {
        if (cancelled) return;
        setBookMissing(false);
        setError(caught instanceof Error ? caught.message : String(caught));
        setBlocks([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [translationId, bookCode, chapter]);

  React.useEffect(() => {
    if (loading || bookMissing || blocks.length === 0 || !translationId) return;
    void LastRead.setLastRead({
      translationId,
      bookCode,
      chapter,
      verse: verseNum,
    });
  }, [blocks.length, bookCode, bookMissing, chapter, loading, translationId, verseNum]);

  const onScrollReader = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      const dy = y - scrollYRef.current;
      scrollYRef.current = y;
      if (y < 28) {
        setImmersion(false);
        return;
      }
      if (dy > 8) {
        setImmersion(true);
      } else if (dy < -8) {
        setImmersion(false);
      }
    },
    [setImmersion],
  );

  const chapterNeighbors = React.useMemo(() => {
    const prev = neighborChapter(bookCodes, bookCode, chapter, -1);
    const next = neighborChapter(bookCodes, bookCode, chapter, 1);
    return {
      prev,
      next,
      canPrev: prev != null,
      canNext: next != null,
    };
  }, [bookCodes, bookCode, chapter]);

  const goChapter = React.useCallback(
    (target: { book: string; chapter: number }) => {
      router.openRead(
        { translationId, bookCode: target.book, chapter: target.chapter },
        'replace',
      );
    },
    [router, translationId],
  );

  return {
    translationId,
    bookCode,
    chapter,
    verseNum,
    bottomPad,
    immersion,
    loading,
    blocks,
    error,
    bookMissing,
    bcvOpen,
    setBcvOpen,
    translationPickerOpen,
    setTranslationPickerOpen,
    bookCodes,
    bookTitleByCode,
    bookHeaderTitle,
    onChooseTranslation,
    onScrollReader,
    prev: chapterNeighbors.prev,
    next: chapterNeighbors.next,
    canPrev: chapterNeighbors.canPrev,
    canNext: chapterNeighbors.canNext,
    goChapter,
  };
}
