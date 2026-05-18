import React from 'react';

import {
  catalogRowRepositoryLabel,
  catalogRowTitle,
  catalogImportFilename,
  normalizeBibleLoadMode,
  rowMatchesScriptureSearch,
  type CatalogListSource,
} from '@/domain/catalog/catalogModels';
import { usePickAndImport } from '@/hooks/usePickAndImport';
import { useUiStrings } from '@/i18n/useUiStrings';
import { dispatchFileImport } from '@/import/ImportDispatcher';
import type { ReadTarget } from '@/navigation/paths';
import { resolveBibleStart } from '@/services/BibleStartupService';
import type { Door43CatalogLanguage } from '@/services/CatalogLanguageService';
import {
  languageMatchesSearch,
  loadCatalogLanguagesForPicker,
} from '@/services/CatalogLanguageService';
import type { Door43CatalogRow } from '@/services/Door43CatalogService';
import * as Door43 from '@/services/Door43CatalogService';
import * as Library from '@/services/LibraryService';
import { useLibraryRefresh, useSettingsStore } from '@/store/settingsStore';

type FeedbackPort = {
  alert: (title: string, message: string) => void;
  notifySuccess?: () => void;
};

export type BibleController = ReturnType<typeof useBibleController>;
export type BibleAddStep = 'sources' | 'languages' | 'resources';

export function useBibleController({
  modeParam,
  forceLoad,
  feedback,
  openRead,
}: {
  modeParam?: string | string[] | null;
  forceLoad: boolean;
  feedback: FeedbackPort;
  openRead: (target: ReadTarget, mode?: 'push' | 'replace') => void;
}) {
  const { t } = useUiStrings();
  const { pickAndImport } = usePickAndImport();
  const tick = useLibraryRefresh((state) => state.tick);
  const bumpLibraryRefresh = useLibraryRefresh((state) => state.bump);
  const catalogLangCode = useSettingsStore((state) => state.catalogDoor43LanguageCode);
  const catalogLangLabel = useSettingsStore((state) => state.catalogDoor43LanguageLabel);
  const setCatalogLang = useSettingsStore((state) => state.setCatalogDoor43Language);

  const [booting, setBooting] = React.useState(true);
  const requestedLoadMode = normalizeBibleLoadMode(modeParam);
  const [online, setOnline] = React.useState(true);
  const [langsLoading, setLangsLoading] = React.useState(true);
  const [catalogBusy, setCatalogBusy] = React.useState(false);
  const [langQuery, setLangQuery] = React.useState('');
  const [resourceQuery, setResourceQuery] = React.useState('');
  const [catalogLangs, setCatalogLangs] = React.useState<Door43CatalogLanguage[]>([]);
  const [langListSource, setLangListSource] = React.useState<CatalogListSource>('fallback');
  const [results, setResults] = React.useState<Door43CatalogRow[]>([]);
  const [addStep, setAddStep] = React.useState<BibleAddStep>(
    requestedLoadMode === 'catalog' ? 'resources' : 'sources',
  );

  const openImportedTranslation = React.useCallback(
    async (translationId: string) => {
      const books = await Library.listBooksForTranslation(translationId);
      const firstBook = books[0]?.bookCode?.toUpperCase().slice(0, 3);
      if (!firstBook) return;
      openRead({ translationId, bookCode: firstBook, chapter: 1 }, 'replace');
    },
    [openRead],
  );

  React.useEffect(() => {
    let cancelled = false;

    (async () => {
      if (forceLoad) {
        setBooting(false);
        return;
      }

      const resolution = await resolveBibleStart();
      if (cancelled) return;

      if (resolution.kind === 'read') {
        openRead(resolution.target, 'replace');
      } else {
        setBooting(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [forceLoad, openRead, tick]);

  React.useEffect(() => {
    Door43.isOnline().then(setOnline);
  }, []);

  const loadLanguages = React.useCallback(
    async (forceRefresh = false) => {
      setLangsLoading(true);
      try {
        const { languages, source } = await loadCatalogLanguagesForPicker({ forceRefresh });
        setCatalogLangs(languages);
        setLangListSource(source);
        if (forceRefresh) {
          feedback.notifySuccess?.();
        }
      } finally {
        setLangsLoading(false);
      }
    },
    [feedback],
  );

  React.useEffect(() => {
    void loadLanguages(false);
  }, [loadLanguages]);

  const selectedLang = React.useMemo(() => {
    const code = catalogLangCode.trim().toLowerCase() || 'en';
    return catalogLangs.find((lang) => lang.lc.toLowerCase() === code) ?? null;
  }, [catalogLangCode, catalogLangs]);

  const selectedLangName = selectedLang?.ln ?? catalogLangLabel;

  const filteredLanguages = React.useMemo(
    () => catalogLangs.filter((language) => languageMatchesSearch(language, langQuery)).slice(0, 80),
    [catalogLangs, langQuery],
  );

  const filteredResults = React.useMemo(
    () => results.filter((row) => rowMatchesScriptureSearch(row, resourceQuery)),
    [results, resourceQuery],
  );

  const catalogResultItems = React.useMemo(
    () =>
      filteredResults.map((row, index) => ({
        id: row.name ?? row.identifier ?? String(index),
        row,
        title: catalogRowTitle(row),
        repositoryLabel: catalogRowRepositoryLabel(row),
        seed: row.name ?? row.identifier ?? String(index),
      })),
    [filteredResults],
  );

  const importLocal = React.useCallback(async () => {
    try {
      const output = await pickAndImport('duplicate');
      if (output.ok) {
        await openImportedTranslation(output.translationId);
      }
    } catch (error) {
      feedback.alert(t('alerts.importFailed'), error instanceof Error ? error.message : String(error));
    }
  }, [feedback, openImportedTranslation, pickAndImport, t]);

  const searchCatalog = React.useCallback(async (languageOverride?: string) => {
    if (!online) {
      feedback.alert(t('alerts.offline'), t('alerts.offlineMessage'));
      return;
    }

    setCatalogBusy(true);
    try {
      const rows = await Door43.searchScriptureCatalog(languageOverride?.trim() || catalogLangCode.trim() || 'en');
      setResults(rows.slice(0, 200));
      setAddStep('resources');
    } catch (error) {
      feedback.alert(t('alerts.catalogError'), error instanceof Error ? error.message : String(error));
    } finally {
      setCatalogBusy(false);
    }
  }, [catalogLangCode, feedback, online, t]);

  React.useEffect(() => {
    if (requestedLoadMode !== 'catalog' || langsLoading) return;
    void searchCatalog();
  }, [requestedLoadMode, langsLoading, searchCatalog]);

  const pickLanguage = React.useCallback(
    async (lang: Door43CatalogLanguage) => {
      const label =
        lang.ang && lang.ang.trim() && lang.ang.trim().toLowerCase() !== lang.ln.toLowerCase()
          ? `${lang.ang.trim()} (${lang.ln})`
          : lang.ln;
      await setCatalogLang(lang.lc, label);
      setLangQuery('');
      setResourceQuery('');
      setResults([]);
      setAddStep('resources');
      void searchCatalog(lang.lc);
    },
    [searchCatalog, setCatalogLang],
  );

  const downloadResource = React.useCallback(
    async (row: Door43CatalogRow) => {
      try {
        setCatalogBusy(true);
        const url = await Door43.resolveZipballForRow(row);
        if (!url) throw new Error(t('alerts.noZipUrl'));
        const uri = await Door43.downloadZipToCache(url);
        const output = await dispatchFileImport({
          uri,
          filename: catalogImportFilename(row),
          conflict: 'duplicate',
          source: 'door43',
          door43CatalogContext: {
            languageCode: catalogLangCode.trim() || 'en',
            languageName: selectedLangName,
          },
        });

        bumpLibraryRefresh();
        feedback.notifySuccess?.();

        if ('translationId' in output) {
          await openImportedTranslation(output.translationId);
        }
      } catch (error) {
        feedback.alert(t('alerts.downloadImportFailed'), error instanceof Error ? error.message : String(error));
      } finally {
        setCatalogBusy(false);
      }
    },
    [bumpLibraryRefresh, catalogLangCode, feedback, openImportedTranslation, selectedLangName, t],
  );

  return {
    booting,
    online,
    langsLoading,
    catalogBusy,
    langQuery,
    setLangQuery,
    resourceQuery,
    setResourceQuery,
    catalogLangCode,
    selectedLangName,
    selectedLang,
    filteredLanguages,
    catalogResultItems,
    langListSource,
    addStep,
    setAddStep,
    importLocal,
    searchCatalog,
    loadLanguages,
    pickLanguage,
    downloadResource,
    refreshStartup: () => {
      setBooting(true);
      bumpLibraryRefresh();
    },
  };
}
