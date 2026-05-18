import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';

import type { UiLanguagePack } from '@/domain/i18n/uiTranslations';
import {
  fontFamilyForOption,
  type FontOption,
  type UiLanguageOption,
  type UiSizeOption,
} from '@/features/settings/useSettingsController';
import { useUiStrings } from '@/i18n/useUiStrings';
import { UiTranslationEditorModal } from '@/screens/settings/UiTranslationEditorModal';
import { splashBackgroundSourceForUri } from '@/services/SplashBackgroundService';
import type { ReaderFontFamily, UiSize } from '@/store/settingsStore';
import { useAppPalette } from '@/theme/palette';
import {
  AppScrollSurface,
  AppSurface,
  IconButton,
  IconFrame,
  type NativeIconName,
  ScreenTopBar,
  SectionHeader,
  SurfaceCard,
} from '@/ui/native/Primitives';
import { useUiMetrics } from '@/ui/native/useUiMetrics';

type SettingsPanel = 'home' | 'interface' | 'language' | 'startup';

export function SettingsView({
  bottomPad,
  fontScale,
  setFontScale,
  fontFamily,
  setFontFamily,
  uiSize,
  setUiSize,
  uiLanguageId,
  setUiLanguageId,
  splashBackgroundUri,
  defaultSplashBackgroundAvailable,
  chooseSplashBackground,
  resetSplashBackground,
  uiLanguageOptions,
  customUiLanguagePacks,
  translationEditorVisible,
  setTranslationEditorVisible,
  fontOptions,
  uiSizeOptions,
  importBackup,
  exportBackup,
  importUiTranslation,
  createUiTranslation,
  shareUiTranslation,
  saveUiTranslationDraft,
}: {
  bottomPad: number;
  fontScale: number;
  setFontScale: (value: number) => void | Promise<void>;
  fontFamily: ReaderFontFamily;
  setFontFamily: (value: ReaderFontFamily) => void | Promise<void>;
  uiSize: UiSize;
  setUiSize: (value: UiSize) => void | Promise<void>;
  uiLanguageId: string;
  setUiLanguageId: (value: string) => void | Promise<void>;
  splashBackgroundUri: string | null;
  defaultSplashBackgroundAvailable: boolean;
  chooseSplashBackground: () => void;
  resetSplashBackground: () => void;
  uiLanguageOptions: UiLanguageOption[];
  customUiLanguagePacks: UiLanguagePack[];
  translationEditorVisible: boolean;
  setTranslationEditorVisible: (visible: boolean) => void;
  fontOptions: FontOption[];
  uiSizeOptions: UiSizeOption[];
  importBackup: () => void;
  exportBackup: () => void;
  importUiTranslation: () => void;
  createUiTranslation: () => void;
  shareUiTranslation: () => void;
  saveUiTranslationDraft: (pack: UiLanguagePack) => void | Promise<void>;
}) {
  const { t } = useUiStrings();
  const [panel, setPanel] = React.useState<SettingsPanel>('home');

  const activeLanguage = uiLanguageOptions.find((item) => item.id === uiLanguageId);
  const activeLanguageLabel = activeLanguage?.nativeName || activeLanguage?.name || uiLanguageId.toUpperCase();
  const activeSizeLabel = uiSizeOptions.find((option) => option.id === uiSize)?.label ?? uiSize;
  const startupLabel = splashBackgroundUri
    ? t('settings.startupScreenCustom')
    : defaultSplashBackgroundAvailable
      ? t('settings.startupScreenDefault')
      : t('settings.startupScreenPlain');

  return (
    <>
      <AppSurface>
        {panel === 'home' ? (
          <AppScrollSurface bottomPadding={bottomPad + 28}>
            <ScreenTopBar title={t('settings.title')} icon="options-outline" />

            <ReadingTextSection
              fontScale={fontScale}
              setFontScale={setFontScale}
              fontFamily={fontFamily}
              setFontFamily={setFontFamily}
              fontOptions={fontOptions}
            />

            <View style={styles.navList}>
              <SettingsNavRow
                icon="phone-portrait-outline"
                title={t('settings.interface')}
                subtitle={activeSizeLabel}
                onPress={() => setPanel('interface')}
              />
              <SettingsNavRow
                icon="language-outline"
                title={t('settings.uiLanguage')}
                subtitle={activeLanguageLabel}
                onPress={() => setPanel('language')}
              />
              <SettingsNavRow
                icon="image-outline"
                title={t('settings.startupScreen')}
                subtitle={startupLabel}
                onPress={() => setPanel('startup')}
              />
            </View>

            <SurfaceCard>
              <SectionHeader title={t('settings.uiTranslations')} icon="document-text-outline" />
              <View style={styles.choiceStack}>
                <ActionRow
                  icon="cloud-upload-outline"
                  title={t('settings.importUiTranslation')}
                  accessibilityLabel={t('settings.importUiTranslationA11y')}
                  tone="success"
                  onPress={importUiTranslation}
                />
                <ActionRow
                  icon="create-outline"
                  title={t('settings.createUiTranslation')}
                  accessibilityLabel={t('settings.createUiTranslationA11y')}
                  tone="info"
                  onPress={createUiTranslation}
                />
                <ActionRow
                  icon="share-outline"
                  title={t('settings.shareUiTranslation')}
                  accessibilityLabel={t('settings.shareUiTranslationA11y')}
                  tone="info"
                  onPress={shareUiTranslation}
                />
              </View>
            </SurfaceCard>

            <SurfaceCard>
              <SectionHeader title={t('settings.bibles')} icon="library-outline" />
              <View style={styles.choiceStack}>
                <ActionRow
                  icon="cloud-upload-outline"
                  title={t('common.import')}
                  accessibilityLabel={t('settings.importAllBiblesA11y')}
                  tone="success"
                  onPress={importBackup}
                />
                <ActionRow
                  icon="archive-outline"
                  title={t('common.export')}
                  accessibilityLabel={t('settings.exportAllBiblesA11y')}
                  tone="info"
                  onPress={exportBackup}
                />
              </View>
            </SurfaceCard>
          </AppScrollSurface>
        ) : null}

        {panel === 'interface' ? (
          <FocusedPanel
            bottomPad={bottomPad}
            title={t('settings.interface')}
            icon="phone-portrait-outline"
            onBack={() => setPanel('home')}
          >
            <SurfaceCard>
              <View style={styles.choiceStack} accessibilityRole="radiogroup">
                {uiSizeOptions.map((option) => (
                  <ChoiceRow
                    key={option.id}
                    icon="phone-portrait-outline"
                    title={option.label}
                    selected={uiSize === option.id}
                    accessibilityLabel={t('settings.interfaceSizeA11y', { label: option.label })}
                    onPress={() => void setUiSize(option.id)}
                  />
                ))}
              </View>
            </SurfaceCard>
          </FocusedPanel>
        ) : null}

        {panel === 'language' ? (
          <FocusedPanel
            bottomPad={bottomPad}
            title={t('settings.uiLanguage')}
            icon="language-outline"
            onBack={() => setPanel('home')}
          >
            <SurfaceCard>
              <View style={styles.choiceStack} accessibilityRole="radiogroup">
                {uiLanguageOptions.map((option) => {
                  const active = uiLanguageId === option.id;
                  const label = option.nativeName || option.name;
                  return (
                    <ChoiceRow
                      key={option.id}
                      icon={option.bundled ? 'language-outline' : 'create-outline'}
                      title={label}
                      subtitle={option.name}
                      selected={active}
                      accessibilityLabel={t('settings.uiLanguageA11y', { label })}
                      onPress={() => void setUiLanguageId(option.id)}
                    />
                  );
                })}
              </View>
            </SurfaceCard>
          </FocusedPanel>
        ) : null}

        {panel === 'startup' ? (
          <FocusedPanel
            bottomPad={bottomPad}
            title={t('settings.startupScreen')}
            icon="image-outline"
            onBack={() => setPanel('home')}
          >
            <StartupScreenSection
              splashBackgroundUri={splashBackgroundUri}
              startupLabel={startupLabel}
              chooseSplashBackground={chooseSplashBackground}
              resetSplashBackground={resetSplashBackground}
            />
          </FocusedPanel>
        ) : null}

      </AppSurface>

      <UiTranslationEditorModal
        visible={translationEditorVisible}
        sourceOptions={uiLanguageOptions}
        customPacks={customUiLanguagePacks}
        initialSourceId={uiLanguageId}
        onClose={() => setTranslationEditorVisible(false)}
        onSave={saveUiTranslationDraft}
      />
    </>
  );
}

function StartupScreenSection({
  splashBackgroundUri,
  startupLabel,
  chooseSplashBackground,
  resetSplashBackground,
}: {
  splashBackgroundUri: string | null;
  startupLabel: string;
  chooseSplashBackground: () => void;
  resetSplashBackground: () => void;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const { t } = useUiStrings();
  const source = splashBackgroundSourceForUri(splashBackgroundUri);

  return (
    <SurfaceCard>
      <SectionHeader title={t('settings.startupScreen')} icon="image-outline" meta={startupLabel} />
      <View
        style={[
          styles.splashPreview,
          {
            backgroundColor: palette.elevated,
            borderColor: palette.border,
          },
        ]}
      >
        {source ? (
          <ImageBackground source={source} resizeMode="cover" style={styles.splashPreviewImage}>
            <View style={styles.splashPreviewScrim} />
          </ImageBackground>
        ) : (
          <Text
            style={[styles.splashPreviewText, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]}
            numberOfLines={1}
          >
            {t('settings.startupScreenPlain')}
          </Text>
        )}
      </View>
      <View style={styles.choiceStack}>
        <ActionRow
          icon="image-outline"
          title={t('settings.chooseStartupBackground')}
          accessibilityLabel={t('settings.chooseStartupBackgroundA11y')}
          tone="info"
          onPress={chooseSplashBackground}
        />
        <ActionRow
          icon="refresh-outline"
          title={t('settings.resetStartupBackground')}
          accessibilityLabel={t('settings.resetStartupBackgroundA11y')}
          tone="info"
          onPress={resetSplashBackground}
        />
      </View>
    </SurfaceCard>
  );
}

function ReadingTextSection({
  fontScale,
  setFontScale,
  fontFamily,
  setFontFamily,
  fontOptions,
}: {
  fontScale: number;
  setFontScale: (value: number) => void | Promise<void>;
  fontFamily: ReaderFontFamily;
  setFontFamily: (value: ReaderFontFamily) => void | Promise<void>;
  fontOptions: FontOption[];
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const { t } = useUiStrings();
  const selectedBg = palette.scheme === 'dark' ? `${palette.accent}20` : `${palette.accent}14`;

  return (
    <SurfaceCard>
      <SectionHeader title={t('settings.readingText')} icon="text-outline" meta={fontScale.toFixed(2)} />
      <View
        style={[
          styles.sampleRow,
          {
            minHeight: Math.max(86, Math.round(86 * ui.scale)),
            backgroundColor: palette.elevated,
            borderColor: palette.border,
          },
        ]}
      >
        <IconButton
          icon="remove"
          accessibilityLabel={t('settings.smallerBibleText')}
          tone="neutral"
          onPress={() => void setFontScale(fontScale - 0.05)}
        />
        <Text
          style={[
            styles.sampleText,
            {
              color: palette.fg,
              fontSize: ui.body * fontScale,
              lineHeight: ui.bodyLine * fontScale,
              fontFamily: fontFamilyForOption(fontFamily),
            },
          ]}
          numberOfLines={2}
        >
          {t('settings.sampleText')}
        </Text>
        <IconButton
          icon="add"
          accessibilityLabel={t('settings.largerBibleText')}
          tone="neutral"
          onPress={() => void setFontScale(fontScale + 0.05)}
        />
      </View>

      <View
        style={[styles.fontSegmentGroup, { backgroundColor: palette.elevated, borderColor: palette.border }]}
        accessibilityRole="radiogroup"
      >
        {fontOptions.map((option, index) => {
          const active = fontFamily === option.id;
          return (
            <View
              key={option.id}
              style={[styles.fontSegmentSlot, { marginRight: index === fontOptions.length - 1 ? 0 : 6 }]}
            >
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={t('settings.bibleFontA11y', { label: option.label })}
                onPress={() => void setFontFamily(option.id)}
                style={({ pressed }) => [styles.fontSegmentTouch, { opacity: pressed ? 0.84 : 1 }]}
              >
                <View
                  style={[
                    styles.fontSegment,
                    {
                      minHeight: Math.max(58, ui.controlHeight),
                      backgroundColor: active ? selectedBg : palette.surface,
                      borderColor: active ? palette.accentMuted : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.fontSegmentSample,
                      {
                        color: active ? palette.accentMuted : palette.fg,
                        fontSize: ui.body,
                        lineHeight: ui.bodyLine,
                        fontFamily: fontFamilyForOption(option.id),
                      },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {option.sample}
                  </Text>
                  <Text
                    style={[
                      styles.fontSegmentLabel,
                      {
                        color: active ? palette.accentMuted : palette.muted,
                        fontSize: ui.meta,
                        lineHeight: ui.metaLine,
                      },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {option.label}
                  </Text>
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
    </SurfaceCard>
  );
}

function FocusedPanel({
  bottomPad,
  title,
  icon,
  onBack,
  children,
}: {
  bottomPad: number;
  title: string;
  icon: NativeIconName;
  onBack: () => void;
  children: React.ReactNode;
}) {
  const { t } = useUiStrings();

  return (
    <AppScrollSurface bottomPadding={bottomPad + 28}>
      <ScreenTopBar
        title={title}
        icon={icon}
        leading={<IconButton icon="chevron-back" accessibilityLabel={t('common.back')} onPress={onBack} />}
      />
      {children}
    </AppScrollSurface>
  );
}

function SettingsNavRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: NativeIconName;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [{ opacity: pressed ? 0.84 : 1 }]}
    >
      <View
        style={[
          styles.navRow,
          {
            minHeight: Math.max(84, ui.rowMinHeight),
            backgroundColor: palette.surface,
            borderColor: palette.border,
            padding: ui.rowPadding,
          },
        ]}
      >
        <IconFrame icon={icon} size={46} />
        <View style={styles.rowText}>
          <Text style={[styles.rowTitle, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.rowSubtitle, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={Math.round(20 * ui.iconScale)} color={palette.muted} />
      </View>
    </Pressable>
  );
}

function ChoiceRow({
  icon,
  title,
  subtitle,
  selected,
  accessibilityLabel,
  onPress,
}: {
  icon: NativeIconName;
  title: string;
  subtitle?: string;
  selected: boolean;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const selectedBg = palette.scheme === 'dark' ? `${palette.accent}20` : `${palette.accent}14`;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [{ opacity: pressed ? 0.84 : 1 }]}
    >
      <View
        style={[
          styles.choiceRow,
          {
            minHeight: ui.rowMinHeight,
            backgroundColor: selected ? selectedBg : palette.elevated,
            borderColor: selected ? palette.accentMuted : palette.border,
            padding: ui.rowPadding,
          },
        ]}
      >
        <IconFrame icon={icon} tone={selected ? 'accent' : 'muted'} active={selected} size={46} />
        <View style={styles.rowText}>
          <Text style={[styles.rowTitle, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.rowSubtitle, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {selected ? (
          <Ionicons name="checkmark-circle" size={Math.round(22 * ui.iconScale)} color={palette.accentMuted} />
        ) : null}
      </View>
    </Pressable>
  );
}

function ActionRow({
  icon,
  title,
  accessibilityLabel,
  tone,
  onPress,
}: {
  icon: NativeIconName;
  title: string;
  accessibilityLabel: string;
  tone: 'success' | 'info';
  onPress: () => void;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [{ opacity: pressed ? 0.84 : 1 }]}
    >
      <View
        style={[
          styles.choiceRow,
          {
            minHeight: ui.rowMinHeight,
            backgroundColor: palette.elevated,
            borderColor: palette.border,
            padding: ui.rowPadding,
          },
        ]}
      >
        <IconFrame icon={icon} tone={tone} size={46} />
        <View style={styles.rowText}>
          <Text style={[styles.rowTitle, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={Math.round(20 * ui.iconScale)} color={palette.muted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  navList: {
    gap: 12,
  },
  navRow: {
    width: '100%',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
  },
  choiceStack: {
    gap: 12,
  },
  choiceRow: {
    width: '100%',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    marginLeft: 13,
    marginRight: 10,
    justifyContent: 'center',
  },
  rowTitle: {
    fontWeight: '900',
  },
  rowSubtitle: {
    marginTop: 4,
    fontWeight: '700',
  },
  sampleRow: {
    minHeight: 86,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sampleText: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 10,
    textAlign: 'center',
    fontWeight: '700',
  },
  fontSegmentGroup: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 14,
    padding: 4,
  },
  fontSegmentSlot: {
    flex: 1,
    minWidth: 0,
  },
  fontSegmentTouch: {
    width: '100%',
  },
  fontSegment: {
    width: '100%',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  fontSegmentSample: {
    fontWeight: '900',
  },
  fontSegmentLabel: {
    marginTop: 2,
    fontWeight: '800',
  },
  splashPreview: {
    height: 180,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashPreviewImage: {
    width: '100%',
    height: '100%',
  },
  splashPreviewScrim: {
    flex: 1,
    backgroundColor: 'rgba(18, 18, 18, 0.26)',
  },
  splashPreviewText: {
    fontWeight: '800',
  },
});
