/**
 * Offline bootstrap list for Door43 catalog language picker.
 * Mirrors common gateway / widely-used translation locales; online fetch replaces this via cache.
 */
export type CatalogLanguageFallbackEntry = {
  lc: string;
  ln: string;
  ang?: string;
  ld?: 'ltr' | 'rtl';
  gw?: boolean;
};

const rawFallback: CatalogLanguageFallbackEntry[] = [
  { lc: 'en', ln: 'English', ang: 'English', gw: true, ld: 'ltr' },
  { lc: 'es-419', ln: 'Español (Latinoamérica)', ang: 'Spanish (Latin America)', gw: true, ld: 'ltr' },
  { lc: 'fr', ln: 'Français', ang: 'French', gw: true, ld: 'ltr' },
  { lc: 'pt-br', ln: 'Português (Brasil)', ang: 'Portuguese (Brazil)', gw: true, ld: 'ltr' },
  { lc: 'hi', ln: 'हिन्दी', ang: 'Hindi', gw: true, ld: 'ltr' },
  { lc: 'id', ln: 'Bahasa Indonesia', ang: 'Indonesian', gw: true, ld: 'ltr' },
  { lc: 'sw', ln: 'Kiswahili', ang: 'Swahili', gw: true, ld: 'ltr' },
  { lc: 'ar', ln: 'العربية', ang: 'Arabic', gw: true, ld: 'rtl' },
  { lc: 'am', ln: 'አማርኛ', ang: 'Amharic', ld: 'ltr' },
  { lc: 'bn', ln: 'বাংলা', ang: 'Bengali', ld: 'ltr' },
  { lc: 'de', ln: 'Deutsch', ang: 'German', ld: 'ltr' },
  { lc: 'fa', ln: 'فارسی', ang: 'Persian', ld: 'rtl' },
  { lc: 'ha', ln: 'Hausa', ang: 'Hausa', ld: 'ltr' },
  { lc: 'ig', ln: 'Igbo', ang: 'Igbo', ld: 'ltr' },
  { lc: 'km', ln: 'ភាសាខ្មែរ', ang: 'Khmer', ld: 'ltr' },
  { lc: 'lo', ln: 'ລາວ', ang: 'Lao', ld: 'ltr' },
  { lc: 'ms', ln: 'Bahasa Melayu', ang: 'Malay', ld: 'ltr' },
  { lc: 'my', ln: 'မြန်မာစကား', ang: 'Burmese', ld: 'ltr' },
  { lc: 'ne', ln: 'नेपाली', ang: 'Nepali', ld: 'ltr' },
  { lc: 'om', ln: 'Afaan Oromoo', ang: 'Oromo', ld: 'ltr' },
  { lc: 'ru', ln: 'Русский', ang: 'Russian', ld: 'ltr' },
  { lc: 'sr-Latn', ln: 'Srpski (latinica)', ang: 'Serbian (Latin)', ld: 'ltr' },
  { lc: 'ceb', ln: 'Sinugboanong Binisaya', ang: 'Cebuano', ld: 'ltr' },
  { lc: 'ta', ln: 'தமிழ்', ang: 'Tamil', ld: 'ltr' },
  { lc: 'th', ln: 'ไทย', ang: 'Thai', ld: 'ltr' },
  { lc: 'tl', ln: 'Tagalog', ang: 'Tagalog', ld: 'ltr' },
  { lc: 'ur', ln: 'اردو', ang: 'Urdu', ld: 'rtl' },
  { lc: 'vi', ln: 'Tiếng Việt', ang: 'Vietnamese', ld: 'ltr' },
  { lc: 'yo', ln: 'Yorùbá', ang: 'Yoruba', ld: 'ltr' },
  { lc: 'zh', ln: '中文', ang: 'Chinese', ld: 'ltr' },
];

export const CATALOG_LANGUAGES_FALLBACK: CatalogLanguageFallbackEntry[] = [...rawFallback].sort((a, b) =>
  (a.ang ?? a.ln).localeCompare(b.ang ?? b.ln, undefined, { sensitivity: 'base' }),
);
