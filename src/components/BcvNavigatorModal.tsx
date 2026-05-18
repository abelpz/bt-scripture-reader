import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getBookDisplayName } from '@/data/bibleBooks';
import { useUiStrings } from '@/i18n/useUiStrings';
import { getStandardVerseCount } from '@/lib/versification';
import { useAppPalette } from '@/theme/palette';
import { IconButton, ModalTopBar } from '@/ui/native/Primitives';
import { useUiMetrics } from '@/ui/native/useUiMetrics';

type Step = 'book' | 'chapter';

export interface BcvNavigatorModalProps {
  visible: boolean;
  onClose: () => void;
  bookCodes: string[];
  /** DB/manifest titles keyed by uppercased book code; fallback to bundled names when missing. */
  bookTitleByCode?: Record<string, string>;
  initialBook?: string;
  initialChapter?: number;
  onNavigate: (bookCode: string, chapter: number) => void;
}

function labelForBook(code: string, map?: Record<string, string>): string {
  const u = code.toUpperCase();
  const fromDb = map?.[u]?.trim();
  if (fromDb) return fromDb;
  return getBookDisplayName(code);
}

export function BcvNavigatorModal(props: BcvNavigatorModalProps) {
  const {
    visible,
    onClose,
    bookCodes,
    bookTitleByCode,
    initialBook = 'GEN',
    initialChapter = 1,
    onNavigate,
  } = props;

  const palette = useAppPalette();
  const ui = useUiMetrics();
  const { t } = useUiStrings();
  const chip = palette.elevated;

  const [step, setStep] = React.useState<Step>('book');
  const [book, setBook] = React.useState(initialBook.toUpperCase());
  const [chapter, setChapter] = React.useState(initialChapter);

  React.useEffect(() => {
    if (!visible) return;
    setBook(initialBook.toUpperCase());
    setChapter(initialChapter);
    setStep('book');
  }, [visible, initialBook, initialChapter]);

  const navigateToRead = (targetBook: string, targetChapter: number) => {
    onClose();
    onNavigate(targetBook.toUpperCase(), targetChapter);
  };

  const goRead = () => navigateToRead(book, chapter);

  const bookLower = book.toLowerCase().trim();
  const counts = getStandardVerseCount(bookLower) ?? [];
  const maxChapters = Math.max(counts.length || 40, 1);

  const stepIcon =
    step === 'book' ? ('albums-outline' as const) : ('layers-outline' as const);

  const currentBookLabel = labelForBook(book, bookTitleByCode);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <SafeAreaView style={{ flex: 1, backgroundColor: palette.canvas }} edges={['top', 'left', 'right']}>
        <View style={{ flex: 1, paddingHorizontal: 18 }}>
          <ModalTopBar
            title={step === 'book' ? t('bcv.books') : t('bcv.chapters')}
            subtitle={`${currentBookLabel} ${chapter}`}
            icon={stepIcon}
            left={
              <IconButton
                icon={step === 'book' ? 'close' : 'chevron-back'}
                accessibilityLabel={step === 'book' ? t('common.close') : t('common.back')}
                onPress={() => {
                  if (step === 'book') {
                    onClose();
                  } else {
                    setStep('book');
                  }
                }}
              />
            }
            right={
              <IconButton
                icon="arrow-forward"
                accessibilityLabel={t('bcv.goToReader')}
                tone="accent"
                onPress={() => goRead()}
              />
            }
          />

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: ui.gap + 2, paddingBottom: 52 }}>
              {step === 'book' &&
                bookCodes.map((code) => (
                  <Pressable
                    key={code}
                    onPress={() => {
                      setBook(code.toUpperCase());
                      setStep('chapter');
                    }}
                    style={{
                      minHeight: ui.controlHeight,
                      paddingHorizontal: ui.rowPadding + 2,
                      paddingVertical: Math.max(10, Math.round(ui.rowPadding * 0.8)),
                      backgroundColor: chip,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: palette.border,
                    }}
                  >
                    <Text style={{ color: palette.fg, fontWeight: '800', fontSize: ui.label, lineHeight: ui.labelLine }} numberOfLines={2}>
                      {labelForBook(code, bookTitleByCode)}
                    </Text>
                  </Pressable>
                ))}

              {step === 'chapter' &&
                Array.from({ length: maxChapters }, (_, idx) => idx + 1).map((ch) => (
                  <Pressable
                    key={ch}
                    onPress={() => {
                      setChapter(ch);
                      navigateToRead(book, ch);
                    }}
                    style={{
                      width: '22%',
                      marginBottom: 10,
                      minHeight: ui.controlHeight,
                      paddingVertical: Math.max(12, Math.round(ui.rowPadding * 0.9)),
                      backgroundColor: chip,
                      alignItems: 'center',
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: palette.border,
                    }}
                  >
                    <Text style={{ color: palette.fg, fontWeight: '800', fontVariant: ['tabular-nums'], fontSize: ui.label, lineHeight: ui.labelLine }}>{ch}</Text>
                  </Pressable>
                ))}
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
