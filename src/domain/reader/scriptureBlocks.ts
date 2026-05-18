import type { ProcessedScripture, ProcessedVerse } from '@bt-toolkit/usfm-processor';

export type ScriptureParagraphBlock = {
  id: string;
  verses: ProcessedVerse[];
  indentLevel: number;
  variant: 'paragraph' | 'quote';
};

export function paragraphBlocksForChapter(
  scripture: ProcessedScripture,
  chapterOnly: number,
): ScriptureParagraphBlock[] {
  const chapter = scripture.chapters.find((candidate) => candidate.number === chapterOnly);
  if (!chapter) {
    return [];
  }

  if (chapter.paragraphs?.length) {
    return chapter.paragraphs.map((paragraph) => ({
      id: paragraph.id,
      verses: paragraph.verses,
      indentLevel: Math.min(5, Math.max(0, paragraph.indentLevel)),
      variant: paragraph.type === 'quote' ? 'quote' : 'paragraph',
    }));
  }

  const verseGroups = new Map<string, ProcessedVerse[]>();
  for (const verse of chapter.verses) {
    const key = verse.paragraphId ?? `v-${verse.number}`;
    const group = verseGroups.get(key);
    if (group) {
      group.push(verse);
    } else {
      verseGroups.set(key, [verse]);
    }
  }

  return Array.from(verseGroups.entries()).map(([id, verses]) => ({
    id,
    verses: [...verses].sort((a, b) => a.number - b.number),
    indentLevel: 0,
    variant: 'paragraph',
  }));
}
