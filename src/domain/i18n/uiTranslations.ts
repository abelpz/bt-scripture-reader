export const UI_TRANSLATION_FILE_TYPE = 'bt-scripture-reader-ui-translation';
export const UI_TRANSLATION_VERSION = 1;

export const EN_UI_STRINGS = {
  'common.back': 'Back',
  'common.close': 'Close',
  'common.dismiss': 'Dismiss',
  'common.search': 'Search',
  'common.saved': 'Saved',
  'common.import': 'Import',
  'common.export': 'Export',
  'common.share': 'Share',
  'common.create': 'Create',
  'common.save': 'Save',
  'common.loadedCount': '{count} loaded',

  'tabs.bible': 'Bible',
  'tabs.settings': 'Settings',

  'bible.title': 'Bible',
  'bible.refresh': 'Check loaded Bibles',
  'bible.localFile': 'Local file',
  'bible.localFileSubtitle': 'USFM / ZIP',
  'bible.localFileA11y': 'Import a Bible archive or USFM file',
  'bible.door43': 'Door43',
  'bible.door43A11y': 'Search Door43 catalog',
  'bible.offline': 'Offline',
  'bible.searchLanguagesA11y': 'Filter Door43 languages',
  'bible.searchResultsA11y': 'Filter Door43 Bible results',

  'settings.title': 'Settings',
  'settings.readingText': 'Reading Text',
  'settings.interface': 'Interface',
  'settings.bibles': 'Bibles',
  'settings.sampleText': 'In the beginning',
  'settings.smallerBibleText': 'Smaller Bible text',
  'settings.largerBibleText': 'Larger Bible text',
  'settings.bibleFontA11y': '{label} Bible font',
  'settings.interfaceSizeA11y': '{label} interface size',
  'settings.importAllBiblesA11y': 'Import all Bibles from a backup or Bible archive',
  'settings.exportAllBiblesA11y': 'Export all Bibles as a backup archive',
  'settings.uiLanguage': 'Interface Language',
  'settings.uiLanguageA11y': 'Use {label} for the app interface',
  'settings.uiTranslations': 'UI Translations',
  'settings.importUiTranslation': 'Import',
  'settings.createUiTranslation': 'Create',
  'settings.shareUiTranslation': 'Share',
  'settings.importUiTranslationA11y': 'Import a UI translation file',
  'settings.createUiTranslationA11y': 'Create a UI translation in the app',
  'settings.shareUiTranslationA11y': 'Share the selected UI translation file',
  'settings.startupScreen': 'Startup Screen',
  'settings.startupScreenPlain': 'Plain background',
  'settings.startupScreenDefault': 'Default image',
  'settings.startupScreenCustom': 'Custom image',
  'settings.chooseStartupBackground': 'Choose Image',
  'settings.chooseStartupBackgroundA11y': 'Choose a startup screen background image',
  'settings.resetStartupBackground': 'Use Default',
  'settings.resetStartupBackgroundA11y': 'Use the default startup screen background',

  'font.system': 'System',
  'font.serif': 'Serif',
  'font.mono': 'Mono',
  'ui.small': 'Small',
  'ui.medium': 'Medium',
  'ui.big': 'Big',

  'reader.bookMissing': 'Book not imported for this translation',
  'reader.previousChapter': 'Previous chapter',
  'reader.nextChapter': 'Next chapter',
  'reader.chooseBookChapter': 'Choose book and chapter',
  'reader.changeTranslation': 'Change language or Bible translation',

  'picker.languages': 'Languages',
  'picker.bibles': 'Bibles',
  'picker.noTranslations': 'No translations yet.',
  'picker.noBiblesForLanguage': 'No bibles for this language on this device.',
  'picker.addBibleCatalog': 'Add a Bible from the Door43 catalog',
  'picker.backToLanguages': 'Back to languages',
  'picker.moreOptionsFor': 'More options for {title}',
  'picker.loadReplaceBook': 'Load or replace one book from a USFM file',
  'picker.saveBibleZip': 'Save this Bible ZIP archive to this device',
  'picker.exportBibleZip': 'Export this Bible as an importable ZIP archive',
  'picker.removeBible': 'Remove this Bible from the device',
  'picker.cancelKeepBible': 'Cancel, keep this Bible',
  'picker.deleteBible': 'Delete this Bible and all its books from the device',
  'picker.savedBibleZip': '{filename} was saved to the selected folder.',

  'bcv.books': 'Books',
  'bcv.chapters': 'Chapters',
  'bcv.goToReader': 'Go to reader',

  'alerts.importFailed': 'Import failed',
  'alerts.exportFailed': 'Export failed',
  'alerts.saveFailed': 'Save failed',
  'alerts.catalogError': 'Catalog error',
  'alerts.offline': 'Offline',
  'alerts.offlineMessage': 'Connect to the internet to scan the Door43 catalog.',
  'alerts.downloadImportFailed': 'Download/import failed',
  'alerts.noZipUrl': 'No zip URL for resource',
  'alerts.splashBackgroundFailed': 'Startup background failed',

  'i18n.english': 'English',
  'i18n.spanish': 'Spanish',
  'i18n.importedTitle': 'Translation imported',
  'i18n.importedMessage': '{name} is now available in Settings.',
  'i18n.templateSharedTitle': 'Template ready',
  'i18n.templateSharedMessage': 'Edit the shared JSON file, then import it here.',
  'i18n.importFailed': 'UI translation import failed',
  'i18n.shareFailed': 'UI translation share failed',
  'i18n.editorTitle': 'Create UI Translation',
  'i18n.sourceLanguage': 'Source',
  'i18n.languageId': 'Language ID',
  'i18n.languageName': 'Language name',
  'i18n.nativeName': 'Native name',
  'i18n.direction': 'Direction',
  'i18n.directionLtr': 'LTR',
  'i18n.directionRtl': 'RTL',
  'i18n.strings': 'Strings',
  'i18n.translatedCount': '{count}/{total}',
  'i18n.searchStrings': 'Search strings',
  'i18n.targetText': 'Translation',
  'i18n.fallbackNotice': 'Blank strings use the selected source.',
  'i18n.saveTranslation': 'Save translation',
  'i18n.translationSavedTitle': 'UI translation saved',
  'i18n.translationSavedMessage': '{name} is now selected.',
  'i18n.saveFailed': 'UI translation save failed',
  'i18n.missingLanguageId': 'Add a language id and name before saving.',
} as const;

export type UiStringKey = keyof typeof EN_UI_STRINGS;
export type UiStringTable = Record<UiStringKey, string>;
export const UI_STRING_KEYS = Object.keys(EN_UI_STRINGS) as UiStringKey[];

export type UiLanguagePack = {
  type: typeof UI_TRANSLATION_FILE_TYPE;
  version: typeof UI_TRANSLATION_VERSION;
  id: string;
  name: string;
  nativeName?: string;
  direction?: 'ltr' | 'rtl';
  sourceLanguageId?: string;
  translations: Partial<Record<UiStringKey, string>>;
};

export type UiLanguageOption = {
  id: string;
  name: string;
  nativeName?: string;
  direction: 'ltr' | 'rtl';
  bundled: boolean;
};

export const ES_UI_STRINGS: UiStringTable = {
  'common.back': 'Atrás',
  'common.close': 'Cerrar',
  'common.dismiss': 'Cerrar',
  'common.search': 'Buscar',
  'common.saved': 'Guardado',
  'common.import': 'Importar',
  'common.export': 'Exportar',
  'common.share': 'Compartir',
  'common.create': 'Crear',
  'common.save': 'Guardar',
  'common.loadedCount': '{count} cargadas',

  'tabs.bible': 'Biblia',
  'tabs.settings': 'Ajustes',

  'bible.title': 'Biblia',
  'bible.refresh': 'Revisar Biblias cargadas',
  'bible.localFile': 'Archivo local',
  'bible.localFileSubtitle': 'USFM / ZIP',
  'bible.localFileA11y': 'Importar una Biblia desde un archivo USFM o ZIP',
  'bible.door43': 'Door43',
  'bible.door43A11y': 'Buscar en el catálogo de Door43',
  'bible.offline': 'Sin conexión',
  'bible.searchLanguagesA11y': 'Filtrar idiomas de Door43',
  'bible.searchResultsA11y': 'Filtrar resultados de Biblias en Door43',

  'settings.title': 'Ajustes',
  'settings.readingText': 'Texto de lectura',
  'settings.interface': 'Interfaz',
  'settings.bibles': 'Biblias',
  'settings.sampleText': 'En el principio',
  'settings.smallerBibleText': 'Reducir texto bíblico',
  'settings.largerBibleText': 'Aumentar texto bíblico',
  'settings.bibleFontA11y': 'Fuente bíblica {label}',
  'settings.interfaceSizeA11y': 'Tamaño de interfaz {label}',
  'settings.importAllBiblesA11y': 'Importar todas las Biblias desde una copia o archivo bíblico',
  'settings.exportAllBiblesA11y': 'Exportar todas las Biblias como archivo de copia',
  'settings.uiLanguage': 'Idioma de interfaz',
  'settings.uiLanguageA11y': 'Usar {label} para la interfaz de la app',
  'settings.uiTranslations': 'Traducciones de UI',
  'settings.importUiTranslation': 'Importar',
  'settings.createUiTranslation': 'Crear',
  'settings.shareUiTranslation': 'Compartir',
  'settings.importUiTranslationA11y': 'Importar un archivo de traducción de UI',
  'settings.createUiTranslationA11y': 'Crear una traduccion de UI en la app',
  'settings.shareUiTranslationA11y': 'Compartir el archivo de traducción de UI seleccionado',

  'settings.startupScreen': 'Pantalla de inicio',
  'settings.startupScreenPlain': 'Fondo simple',
  'settings.startupScreenDefault': 'Imagen predeterminada',
  'settings.startupScreenCustom': 'Imagen personalizada',
  'settings.chooseStartupBackground': 'Elegir imagen',
  'settings.chooseStartupBackgroundA11y': 'Elegir una imagen de fondo para la pantalla de inicio',
  'settings.resetStartupBackground': 'Usar predeterminada',
  'settings.resetStartupBackgroundA11y': 'Usar el fondo predeterminado de la pantalla de inicio',

  'font.system': 'Sistema',
  'font.serif': 'Serif',
  'font.mono': 'Mono',
  'ui.small': 'Pequeño',
  'ui.medium': 'Mediano',
  'ui.big': 'Grande',

  'reader.bookMissing': 'Este libro no ha sido importado para esta traducción',
  'reader.previousChapter': 'Capítulo anterior',
  'reader.nextChapter': 'Capítulo siguiente',
  'reader.chooseBookChapter': 'Elegir libro y capítulo',
  'reader.changeTranslation': 'Cambiar idioma o traducción bíblica',

  'picker.languages': 'Idiomas',
  'picker.bibles': 'Biblias',
  'picker.noTranslations': 'Todavía no hay traducciones.',
  'picker.noBiblesForLanguage': 'No hay Biblias para este idioma en este dispositivo.',
  'picker.addBibleCatalog': 'Agregar una Biblia desde el catálogo de Door43',
  'picker.backToLanguages': 'Volver a idiomas',
  'picker.moreOptionsFor': 'Más opciones para {title}',
  'picker.loadReplaceBook': 'Cargar o reemplazar un libro desde un archivo USFM',
  'picker.saveBibleZip': 'Guardar esta Biblia ZIP en este dispositivo',
  'picker.exportBibleZip': 'Exportar esta Biblia como ZIP importable',
  'picker.removeBible': 'Quitar esta Biblia del dispositivo',
  'picker.cancelKeepBible': 'Cancelar y conservar esta Biblia',
  'picker.deleteBible': 'Eliminar esta Biblia y todos sus libros del dispositivo',
  'picker.savedBibleZip': '{filename} se guardó en la carpeta seleccionada.',

  'bcv.books': 'Libros',
  'bcv.chapters': 'Capítulos',
  'bcv.goToReader': 'Ir al lector',

  'alerts.importFailed': 'Error al importar',
  'alerts.exportFailed': 'Error al exportar',
  'alerts.saveFailed': 'Error al guardar',
  'alerts.catalogError': 'Error del catálogo',
  'alerts.offline': 'Sin conexión',
  'alerts.offlineMessage': 'Conéctate a internet para explorar el catálogo de Door43.',
  'alerts.downloadImportFailed': 'Error al descargar/importar',
  'alerts.noZipUrl': 'No hay URL ZIP para este recurso',

  'alerts.splashBackgroundFailed': 'Error con el fondo de inicio',

  'i18n.english': 'Inglés',
  'i18n.spanish': 'Español',
  'i18n.importedTitle': 'Traducción importada',
  'i18n.importedMessage': '{name} ya está disponible en Ajustes.',
  'i18n.templateSharedTitle': 'Plantilla lista',
  'i18n.templateSharedMessage': 'Edita el archivo JSON compartido y luego impórtalo aquí.',
  'i18n.importFailed': 'Error al importar la traducción de UI',
  'i18n.shareFailed': 'Error al compartir la traducción de UI',
  'i18n.editorTitle': 'Crear traduccion de UI',
  'i18n.sourceLanguage': 'Fuente',
  'i18n.languageId': 'ID de idioma',
  'i18n.languageName': 'Nombre del idioma',
  'i18n.nativeName': 'Nombre nativo',
  'i18n.direction': 'Direccion',
  'i18n.directionLtr': 'LTR',
  'i18n.directionRtl': 'RTL',
  'i18n.strings': 'Textos',
  'i18n.translatedCount': '{count}/{total}',
  'i18n.searchStrings': 'Buscar textos',
  'i18n.targetText': 'Traduccion',
  'i18n.fallbackNotice': 'Los textos vacios usan la fuente seleccionada.',
  'i18n.saveTranslation': 'Guardar traduccion',
  'i18n.translationSavedTitle': 'Traduccion de UI guardada',
  'i18n.translationSavedMessage': '{name} ya esta seleccionada.',
  'i18n.saveFailed': 'Error al guardar la traduccion de UI',
  'i18n.missingLanguageId': 'Agrega un ID y nombre de idioma antes de guardar.',
};

export const BUNDLED_UI_LANGUAGE_PACKS: UiLanguagePack[] = [
  {
    type: UI_TRANSLATION_FILE_TYPE,
    version: UI_TRANSLATION_VERSION,
    id: 'en',
    name: 'English',
    nativeName: 'English',
    direction: 'ltr',
    translations: EN_UI_STRINGS,
  },
  {
    type: UI_TRANSLATION_FILE_TYPE,
    version: UI_TRANSLATION_VERSION,
    id: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    direction: 'ltr',
    translations: ES_UI_STRINGS,
  },
];

export function interpolateUiString(
  template: string,
  values?: Record<string, string | number | undefined | null>
): string {
  if (!values) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => {
    const value = values[key];
    return value == null ? match : String(value);
  });
}

export function createUiTranslator(
  languageId: string,
  customPacks: UiLanguagePack[] = []
) {
  const pack = resolveUiLanguagePack(languageId, customPacks);
  const strings = resolveUiStringTable(languageId, customPacks);
  return {
    language: pack,
    t: (key: UiStringKey, values?: Record<string, string | number | undefined | null>) =>
      interpolateUiString(strings[key] ?? EN_UI_STRINGS[key], values),
  };
}

export function resolveUiLanguagePack(
  languageId: string,
  customPacks: UiLanguagePack[] = []
): UiLanguagePack {
  return (
    [...customPacks, ...BUNDLED_UI_LANGUAGE_PACKS].find((candidate) => candidate.id === languageId) ??
    BUNDLED_UI_LANGUAGE_PACKS[0]
  );
}

export function resolveUiStringTable(
  languageId: string,
  customPacks: UiLanguagePack[] = [],
  seenLanguageIds: Set<string> = new Set()
): UiStringTable {
  const pack = resolveUiLanguagePack(languageId, customPacks);
  const nextSeenLanguageIds = new Set(seenLanguageIds);
  nextSeenLanguageIds.add(pack.id);

  const fallbackStrings =
    pack.sourceLanguageId && pack.sourceLanguageId !== pack.id && !nextSeenLanguageIds.has(pack.sourceLanguageId)
      ? resolveUiStringTable(pack.sourceLanguageId, customPacks, nextSeenLanguageIds)
      : EN_UI_STRINGS;

  return { ...fallbackStrings, ...pack.translations } as UiStringTable;
}

export function uiLanguageOptions(customPacks: UiLanguagePack[]): UiLanguageOption[] {
  const bundled = BUNDLED_UI_LANGUAGE_PACKS.map((pack) => ({
    id: pack.id,
    name: pack.name,
    nativeName: pack.nativeName,
    direction: pack.direction ?? 'ltr',
    bundled: true,
  }));
  const custom = customPacks.map((pack) => ({
    id: pack.id,
    name: pack.name,
    nativeName: pack.nativeName,
    direction: pack.direction ?? 'ltr',
    bundled: false,
  }));
  return [...bundled, ...custom];
}

export function uiTranslationTemplate(): UiLanguagePack & { notes: string[] } {
  return {
    type: UI_TRANSLATION_FILE_TYPE,
    version: UI_TRANSLATION_VERSION,
    id: 'custom-ui-language',
    name: 'Custom UI Language',
    nativeName: 'Custom UI Language',
    direction: 'ltr',
    sourceLanguageId: 'en',
    notes: [
      'Edit id, name, nativeName, direction, and translations.',
      'Leave any translation value blank to fall back to sourceLanguageId.',
      'Import this JSON from Settings > UI Translations.',
    ],
    translations: Object.fromEntries(
      (Object.keys(EN_UI_STRINGS) as UiStringKey[]).map((key) => [key, EN_UI_STRINGS[key]])
    ) as Partial<Record<UiStringKey, string>>,
  };
}

const UI_LANGUAGE_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{1,38}$/;

export function normalizeUiLanguagePack(input: unknown): UiLanguagePack {
  if (!input || typeof input !== 'object') {
    throw new Error('Invalid UI translation file.');
  }

  const raw = input as Record<string, unknown>;
  if (raw.type !== UI_TRANSLATION_FILE_TYPE) {
    throw new Error('This is not a UI translation file for this app.');
  }
  if (raw.version !== UI_TRANSLATION_VERSION) {
    throw new Error('This UI translation file uses an unsupported version.');
  }

  const id = typeof raw.id === 'string' ? raw.id.trim().toLowerCase() : '';
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!id || !UI_LANGUAGE_ID_PATTERN.test(id)) {
    throw new Error('UI translation id must use letters, numbers, hyphens, or underscores.');
  }
  if (id === 'en' || id === 'es') {
    throw new Error('Custom UI translation ids cannot replace bundled languages.');
  }
  if (!name) throw new Error('UI translation name is required.');

  const rawSourceLanguageId =
    typeof raw.sourceLanguageId === 'string' ? raw.sourceLanguageId.trim().toLowerCase() : '';
  if (rawSourceLanguageId && !UI_LANGUAGE_ID_PATTERN.test(rawSourceLanguageId)) {
    throw new Error('UI translation source id must use letters, numbers, hyphens, or underscores.');
  }
  const sourceLanguageId = rawSourceLanguageId && rawSourceLanguageId !== id ? rawSourceLanguageId : 'en';

  const translationsRaw =
    raw.translations && typeof raw.translations === 'object'
      ? (raw.translations as Record<string, unknown>)
      : {};
  const translations: Partial<Record<UiStringKey, string>> = {};
  for (const key of Object.keys(EN_UI_STRINGS) as UiStringKey[]) {
    const value = translationsRaw[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      translations[key] = value;
    }
  }

  return {
    type: UI_TRANSLATION_FILE_TYPE,
    version: UI_TRANSLATION_VERSION,
    id,
    name,
    nativeName: typeof raw.nativeName === 'string' ? raw.nativeName.trim() || undefined : undefined,
    direction: raw.direction === 'rtl' ? 'rtl' : 'ltr',
    sourceLanguageId,
    translations,
  };
}
