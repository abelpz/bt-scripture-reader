import React from 'react';

import {
  type UiLanguagePack,
  type UiLanguageOption,
  uiLanguageOptions as buildUiLanguageOptions,
} from '@/domain/i18n/uiTranslations';
import { shareAllTranslationsZip } from '@/export/ExportService';
import { usePickAndImport } from '@/hooks/usePickAndImport';
import { useUiStrings } from '@/i18n/useUiStrings';
import {
  pickAndImportUiLanguagePack,
  saveCustomUiLanguagePack,
  shareUiLanguagePack,
} from '@/services/UiTranslationService';
import {
  defaultSplashBackgroundAvailable,
  deleteSavedSplashBackground,
  pickAndSaveSplashBackground,
} from '@/services/SplashBackgroundService';
import { type ReaderFontFamily, type UiSize, useSettingsStore } from '@/store/settingsStore';
import { useUiTranslationStore } from '@/store/uiTranslationStore';

type FeedbackPort = {
  alert: (title: string, message: string) => void;
};

export type FontOption = { id: ReaderFontFamily; label: string; sample: string };
export type UiSizeOption = { id: UiSize; label: string };
export type { UiLanguageOption };

export function fontFamilyForOption(id: ReaderFontFamily) {
  if (id === 'serif') return 'serif';
  if (id === 'mono') return 'monospace';
  return undefined;
}

export function useSettingsController({ feedback }: { feedback: FeedbackPort }) {
  const { t } = useUiStrings();
  const { pickAndImport } = usePickAndImport();
  const fontScale = useSettingsStore((state) => state.fontScale);
  const setFontScale = useSettingsStore((state) => state.setFontScale);
  const fontFamily = useSettingsStore((state) => state.fontFamily);
  const setFontFamily = useSettingsStore((state) => state.setFontFamily);
  const uiSize = useSettingsStore((state) => state.uiSize);
  const setUiSize = useSettingsStore((state) => state.setUiSize);
  const uiLanguageId = useSettingsStore((state) => state.uiLanguageId);
  const setUiLanguageId = useSettingsStore((state) => state.setUiLanguageId);
  const splashBackgroundUri = useSettingsStore((state) => state.splashBackgroundUri);
  const setSplashBackgroundUri = useSettingsStore((state) => state.setSplashBackgroundUri);
  const customUiLanguagePacks = useUiTranslationStore((state) => state.customPacks);
  const reloadUiLanguages = useUiTranslationStore((state) => state.reload);
  const [translationEditorVisible, setTranslationEditorVisible] = React.useState(false);

  const fontOptions = React.useMemo<FontOption[]>(
    () => [
      { id: 'system', label: t('font.system'), sample: 'Aa' },
      { id: 'serif', label: t('font.serif'), sample: 'Aa' },
      { id: 'mono', label: t('font.mono'), sample: 'Aa' },
    ],
    [t],
  );

  const uiSizeOptions = React.useMemo<UiSizeOption[]>(
    () => [
      { id: 'small', label: t('ui.small') },
      { id: 'medium', label: t('ui.medium') },
      { id: 'big', label: t('ui.big') },
    ],
    [t],
  );

  const uiLanguageOptions = React.useMemo(
    () => buildUiLanguageOptions(customUiLanguagePacks),
    [customUiLanguagePacks],
  );

  const importBackup = React.useCallback(async () => {
    try {
      await pickAndImport('duplicate');
    } catch (error) {
      feedback.alert(t('alerts.importFailed'), error instanceof Error ? error.message : String(error));
    }
  }, [feedback, pickAndImport, t]);

  const exportBackup = React.useCallback(async () => {
    try {
      await shareAllTranslationsZip();
    } catch (error) {
      feedback.alert(t('alerts.exportFailed'), error instanceof Error ? error.message : String(error));
    }
  }, [feedback, t]);

  const importUiTranslation = React.useCallback(async () => {
    try {
      const pack = await pickAndImportUiLanguagePack();
      if (!pack) return;
      await reloadUiLanguages();
      await setUiLanguageId(pack.id);
      feedback.alert(
        t('i18n.importedTitle'),
        t('i18n.importedMessage', { name: pack.nativeName || pack.name }),
      );
    } catch (error) {
      feedback.alert(t('i18n.importFailed'), error instanceof Error ? error.message : String(error));
    }
  }, [feedback, reloadUiLanguages, setUiLanguageId, t]);

  const createUiTranslation = React.useCallback(async () => {
    setTranslationEditorVisible(true);
  }, []);

  const shareUiTranslation = React.useCallback(async () => {
    try {
      await shareUiLanguagePack(uiLanguageId, customUiLanguagePacks);
    } catch (error) {
      feedback.alert(t('i18n.shareFailed'), error instanceof Error ? error.message : String(error));
    }
  }, [customUiLanguagePacks, feedback, t, uiLanguageId]);

  const chooseSplashBackground = React.useCallback(async () => {
    try {
      const previousUri = splashBackgroundUri;
      const nextUri = await pickAndSaveSplashBackground();
      if (!nextUri) return;
      await setSplashBackgroundUri(nextUri);
      await deleteSavedSplashBackground(previousUri);
    } catch (error) {
      feedback.alert(t('alerts.splashBackgroundFailed'), error instanceof Error ? error.message : String(error));
    }
  }, [feedback, setSplashBackgroundUri, splashBackgroundUri, t]);

  const resetSplashBackground = React.useCallback(async () => {
    try {
      const previousUri = splashBackgroundUri;
      await setSplashBackgroundUri(null);
      await deleteSavedSplashBackground(previousUri);
    } catch (error) {
      feedback.alert(t('alerts.splashBackgroundFailed'), error instanceof Error ? error.message : String(error));
    }
  }, [feedback, setSplashBackgroundUri, splashBackgroundUri, t]);

  const saveUiTranslationDraft = React.useCallback(
    async (pack: UiLanguagePack) => {
      try {
        await saveCustomUiLanguagePack(pack);
        await reloadUiLanguages();
        await setUiLanguageId(pack.id);
        setTranslationEditorVisible(false);
        feedback.alert(
          t('i18n.translationSavedTitle'),
          t('i18n.translationSavedMessage', { name: pack.nativeName || pack.name }),
        );
      } catch (error) {
        feedback.alert(t('i18n.saveFailed'), error instanceof Error ? error.message : String(error));
      }
    },
    [feedback, reloadUiLanguages, setUiLanguageId, t],
  );

  return {
    fontScale,
    setFontScale,
    fontFamily,
    setFontFamily,
    uiSize,
    setUiSize,
    uiLanguageId,
    setUiLanguageId,
    splashBackgroundUri,
    defaultSplashBackgroundAvailable: defaultSplashBackgroundAvailable(),
    chooseSplashBackground,
    resetSplashBackground,
    uiLanguageOptions,
    customUiLanguagePacks,
    translationEditorVisible,
    setTranslationEditorVisible,
    importBackup,
    exportBackup,
    importUiTranslation,
    createUiTranslation,
    shareUiTranslation,
    saveUiTranslationDraft,
    fontOptions,
    uiSizeOptions,
  };
}
