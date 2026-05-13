import { router, type Href } from 'expo-router';
import React from 'react';
import { Modal, Pressable, ScrollView, Text, View, useColorScheme } from 'react-native';

import { getBookDisplayName } from '@/data/bibleBooks';
import { getStandardVerseCount } from '@/lib/versification';

type Step = 'book' | 'chapter' | 'verse';

export interface BcvNavigatorModalProps {
  visible: boolean;
  onClose: () => void;
  translationId: string;
  bookCodes: string[];
  initialBook?: string;
  initialChapter?: number;
}

export function BcvNavigatorModal(props: BcvNavigatorModalProps) {
  const {
    visible,
    onClose,
    translationId,
    bookCodes,
    initialBook = 'GEN',
    initialChapter = 1,
  } = props;

  const scheme = useColorScheme();
  const bg = scheme === 'dark' ? '#020617' : '#f8fafc';
  const fg = scheme === 'dark' ? '#f1f5f9' : '#0f172a';
  const chip = scheme === 'dark' ? '#1e293b' : '#e2e8f0';

  const [step, setStep] = React.useState<Step>('book');
  const [book, setBook] = React.useState(initialBook.toUpperCase());
  const [chapter, setChapter] = React.useState(initialChapter);

  React.useEffect(() => {
    if (!visible) return;
    setBook(initialBook.toUpperCase());
    setChapter(initialChapter);
    setStep('book');
  }, [visible, initialBook, initialChapter]);

  const goRead = (verse?: number) => {
    const v = verse ?? 1;
    onClose();
    router.replace(
      `/read/${encodeURIComponent(translationId)}/${encodeURIComponent(book.toUpperCase())}/${encodeURIComponent(String(chapter))}?verse=${encodeURIComponent(String(v))}` as Href
    );
  };

  const bookLower = book.toLowerCase().trim();
  const counts = getStandardVerseCount(bookLower) ?? [];
  const maxChapters = Math.max(counts.length || 40, 1);
  const verseCount = counts[chapter - 1] ?? 20;

  return (
    <Modal visible={visible} animationType="slide">
      <View style={{ flex: 1, paddingTop: 48, paddingHorizontal: 12, backgroundColor: bg }}>
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <Pressable
            onPress={() => {
              if (step === 'book') {
                onClose();
              } else if (step === 'chapter') {
                setStep('book');
              } else {
                setStep('chapter');
              }
            }}
          >
            <Text style={{ color: '#2563eb', fontSize: 17 }}>{step === 'book' ? 'Close' : 'Back'}</Text>
          </Pressable>
          <Text style={{ color: fg, fontWeight: '700' }}>
            {step === 'book' ? 'Books' : step === 'chapter' ? 'Chapter' : 'Verse'}
          </Text>
          <Pressable onPress={() => goRead()}>
            <Text style={{ color: '#2563eb', fontWeight: '700', fontSize: 17 }}>
              Go
            </Text>
          </Pressable>
        </View>

        <Text style={{ marginVertical: 10, color: fg }}>
          {getBookDisplayName(book)} - Chapter {chapter}
        </Text>

        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {step === 'book' &&
              bookCodes.map((code) => (
                <Pressable
                  key={code}
                  onPress={() => {
                    setBook(code.toUpperCase());
                    setStep('chapter');
                  }}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    backgroundColor: chip,
                    borderRadius: 10,
                  }}
                >
                  <Text style={{ color: fg }}>{getBookDisplayName(code)}</Text>
                </Pressable>
              ))}

            {step === 'chapter' &&
              Array.from({ length: maxChapters }, (_, idx) => idx + 1).map((ch) => (
                <Pressable
                  key={ch}
                  onPress={() => {
                    setChapter(ch);
                    setStep('verse');
                  }}
                  style={{
                    width: '22%',
                    marginBottom: 8,
                    paddingVertical: 10,
                    backgroundColor: chip,
                    alignItems: 'center',
                    borderRadius: 8,
                  }}
                >
                  <Text style={{ color: fg, fontWeight: '700' }}>{ch}</Text>
                </Pressable>
              ))}

            {step === 'verse' &&
              Array.from({ length: verseCount }, (_, idx) => idx + 1).map((v) => (
                <Pressable
                  key={v}
                  onPress={() => goRead(v)}
                  style={{
                    width: '18%',
                    marginBottom: 8,
                    paddingVertical: 8,
                    borderRadius: 8,
                    backgroundColor: chip,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: fg, fontVariant: ['tabular-nums'], fontWeight: '600' }}>{v}</Text>
                </Pressable>
              ))}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
