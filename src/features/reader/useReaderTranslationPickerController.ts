import * as DocumentPicker from 'expo-document-picker';
import React from 'react';

import type { IconSheetAction } from '@/components/IconActionSheet';
import type { TranslationRow } from '@/db/schema';
import { saveTranslationZipToDevice, shareTranslationZip } from '@/export/ExportService';
import { useUiStrings } from '@/i18n/useUiStrings';
import { mergeSingleUsfmFileIntoTranslation } from '@/services/mergeBookIntoTranslation';
import * as Library from '@/services/LibraryService';
import * as LastRead from '@/services/LastReadService';
import { useLibraryRefresh, useSettingsStore } from '@/store/settingsStore';

type Step = 'language' | 'translations';

type FeedbackPort = {
  alert: (title: string, message: string) => void;
};

export function useReaderTranslationPickerController({
  visible,
  currentTranslationId,
  onClose,
  onSelectTranslation,
  onCurrentTranslationRemoved,
  openDoor43Catalog,
  feedback,
}: {
  visible: boolean;
  currentTranslationId: string;
  onClose: () => void;
  onSelectTranslation: (translationId: string) => void | Promise<void>;
  onCurrentTranslationRemoved?: () => void;
  openDoor43Catalog: (language?: { code: string; name: string }) => void;
  feedback: FeedbackPort;
}) {
  const { t } = useUiStrings();
  const bump = useLibraryRefresh((state) => state.bump);
  const setCatalogDoor43Language = useSettingsStore((state) => state.setCatalogDoor43Language);

  const [step, setStep] = React.useState<Step>('language');
  const [langCode, setLangCode] = React.useState('');
  const [langName, setLangName] = React.useState('');
  const [languages, setLanguages] = React.useState<Awaited<ReturnType<typeof Library.listLanguagesWithTranslations>>>([]);
  const [translations, setTranslations] = React.useState<TranslationRow[]>([]);
  const [busyTranslationId, setBusyTranslationId] = React.useState<string | null>(null);
  const [optionsForTranslation, setOptionsForTranslation] = React.useState<TranslationRow | null>(null);
  const [confirmDeleteTranslation, setConfirmDeleteTranslation] = React.useState<TranslationRow | null>(null);

  const loadLanguages = React.useCallback(async () => {
    const rows = await Library.listLanguagesWithTranslations();
    setLanguages(rows);
  }, []);

  React.useEffect(() => {
    if (!visible) return;
    setStep('language');
    setLangCode('');
    setLangName('');
    setOptionsForTranslation(null);
    setConfirmDeleteTranslation(null);
    void loadLanguages();
  }, [loadLanguages, visible]);

  React.useEffect(() => {
    if (!visible || step !== 'translations' || !langCode) return;
    void (async () => {
      const rows = await Library.listTranslationsForLanguage(langCode);
      setTranslations(rows);
    })();
  }, [langCode, step, visible]);

  const refreshTranslationsList = React.useCallback(async () => {
    if (!langCode) return;
    const rows = await Library.listTranslationsForLanguage(langCode);
    setTranslations(rows);
  }, [langCode]);

  const pickLanguage = React.useCallback((code: string, name: string) => {
    setLangCode(code);
    setLangName(name);
    setStep('translations');
  }, []);

  const loadBookForTranslation = React.useCallback(
    async (item: TranslationRow) => {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
        type: ['application/octet-stream', 'text/plain', '*/*'],
      });
      if (result.canceled) return;
      const uri = result.assets[0]?.uri;
      if (!uri) return;

      try {
        setBusyTranslationId(item.id);
        await mergeSingleUsfmFileIntoTranslation(item.id, uri);
        bump();
        await refreshTranslationsList();
      } catch (error) {
        feedback.alert('', error instanceof Error ? error.message : String(error));
      } finally {
        setBusyTranslationId(null);
      }
    },
    [bump, feedback, refreshTranslationsList],
  );

  const runDeleteTranslation = React.useCallback(
    async (item: TranslationRow) => {
      try {
        setBusyTranslationId(item.id);
        await Library.deleteTranslationCascade(item.id);
        await LastRead.clearLastReadIfTranslation(item.id);
        bump();
        await refreshTranslationsList();
        await loadLanguages();

        if (item.id === currentTranslationId) {
          onClose();
          onCurrentTranslationRemoved?.();
        }
      } catch (error) {
        feedback.alert('', error instanceof Error ? error.message : String(error));
      } finally {
        setBusyTranslationId(null);
      }
    },
    [bump, currentTranslationId, feedback, loadLanguages, onClose, onCurrentTranslationRemoved, refreshTranslationsList],
  );

  const exportTranslation = React.useCallback(
    async (item: TranslationRow) => {
      try {
        setBusyTranslationId(item.id);
        await shareTranslationZip(item);
      } catch (error) {
        feedback.alert('', error instanceof Error ? error.message : String(error));
      } finally {
        setBusyTranslationId(null);
      }
    },
    [feedback],
  );

  const saveTranslation = React.useCallback(
    async (item: TranslationRow) => {
      try {
        setBusyTranslationId(item.id);
        const result = await saveTranslationZipToDevice(item);
        if (result.saved) {
          feedback.alert(t('common.saved'), t('picker.savedBibleZip', { filename: result.filename }));
        }
      } catch (error) {
        feedback.alert(t('alerts.saveFailed'), error instanceof Error ? error.message : String(error));
      } finally {
        setBusyTranslationId(null);
      }
    },
    [feedback, t],
  );

  const goToDoor43Catalog = React.useCallback(async () => {
    onClose();
    if (step === 'translations' && langCode.trim() && langName.trim()) {
      await setCatalogDoor43Language(langCode.trim().toLowerCase(), langName.trim());
      openDoor43Catalog({ code: langCode.trim().toLowerCase(), name: langName.trim() });
      return;
    }
    openDoor43Catalog();
  }, [langCode, langName, onClose, openDoor43Catalog, setCatalogDoor43Language, step]);

  const bibleOptionActions = React.useMemo((): IconSheetAction[] => {
    const item = optionsForTranslation;
    if (!item) return [];
    return [
      {
        id: 'loadBook',
        icon: 'document-attach-outline',
        accessibilityLabel: t('picker.loadReplaceBook'),
        onPress: () => {
          setOptionsForTranslation(null);
          void loadBookForTranslation(item);
        },
      },
      {
        id: 'save',
        icon: 'download-outline',
        accessibilityLabel: t('picker.saveBibleZip'),
        onPress: () => {
          setOptionsForTranslation(null);
          void saveTranslation(item);
        },
      },
      {
        id: 'export',
        icon: 'share-outline',
        accessibilityLabel: t('picker.exportBibleZip'),
        onPress: () => {
          setOptionsForTranslation(null);
          void exportTranslation(item);
        },
      },
      {
        id: 'delete',
        icon: 'trash-outline',
        accessibilityLabel: t('picker.removeBible'),
        destructive: true,
        onPress: () => {
          setOptionsForTranslation(null);
          setConfirmDeleteTranslation(item);
        },
      },
    ];
  }, [exportTranslation, loadBookForTranslation, optionsForTranslation, saveTranslation, t]);

  const deleteConfirmActions = React.useMemo((): IconSheetAction[] => {
    const item = confirmDeleteTranslation;
    if (!item) return [];
    return [
      {
        id: 'cancelDelete',
        icon: 'arrow-undo-outline',
        accessibilityLabel: t('picker.cancelKeepBible'),
        onPress: () => setConfirmDeleteTranslation(null),
      },
      {
        id: 'confirmDelete',
        icon: 'trash-outline',
        accessibilityLabel: t('picker.deleteBible'),
        destructive: true,
        onPress: () => {
          setConfirmDeleteTranslation(null);
          void runDeleteTranslation(item);
        },
      },
    ];
  }, [confirmDeleteTranslation, runDeleteTranslation, t]);

  return {
    step,
    setStep,
    langCode,
    langName,
    languages,
    translations,
    busyTranslationId,
    optionsForTranslation,
    setOptionsForTranslation,
    confirmDeleteTranslation,
    setConfirmDeleteTranslation,
    pickLanguage,
    pickTranslation: onSelectTranslation,
    goToDoor43Catalog,
    bibleOptionActions,
    deleteConfirmActions,
  };
}
