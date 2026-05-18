import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  UI_STRING_KEYS,
  UI_TRANSLATION_FILE_TYPE,
  UI_TRANSLATION_VERSION,
  normalizeUiLanguagePack,
  resolveUiStringTable,
  type UiLanguageOption,
  type UiLanguagePack,
  type UiStringKey,
} from '@/domain/i18n/uiTranslations';
import { useUiStrings } from '@/i18n/useUiStrings';
import { useAppPalette } from '@/theme/palette';
import {
  IconButton,
  ModalTopBar,
  MonoText,
  SearchBox,
  SectionHeader,
  SurfaceCard,
} from '@/ui/native/Primitives';
import { useUiMetrics } from '@/ui/native/useUiMetrics';

type DraftStrings = Partial<Record<UiStringKey, string>>;

export function UiTranslationEditorModal({
  visible,
  sourceOptions,
  customPacks,
  initialSourceId,
  onClose,
  onSave,
}: {
  visible: boolean;
  sourceOptions: UiLanguageOption[];
  customPacks: UiLanguagePack[];
  initialSourceId: string;
  onClose: () => void;
  onSave: (pack: UiLanguagePack) => void | Promise<void>;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const { t } = useUiStrings();

  const [sourceId, setSourceId] = React.useState(initialSourceId || 'en');
  const [targetId, setTargetId] = React.useState('');
  const [targetName, setTargetName] = React.useState('');
  const [nativeName, setNativeName] = React.useState('');
  const [direction, setDirection] = React.useState<'ltr' | 'rtl'>('ltr');
  const [query, setQuery] = React.useState('');
  const [draft, setDraft] = React.useState<DraftStrings>({});
  const [formError, setFormError] = React.useState('');

  React.useEffect(() => {
    if (!visible) return;
    setSourceId(initialSourceId || 'en');
    setTargetId('');
    setTargetName('');
    setNativeName('');
    setDirection('ltr');
    setQuery('');
    setDraft({});
    setFormError('');
  }, [initialSourceId, visible]);

  const sourceStrings = React.useMemo(
    () => resolveUiStringTable(sourceId, customPacks),
    [customPacks, sourceId],
  );

  const translatedCount = React.useMemo(
    () => UI_STRING_KEYS.filter((key) => draft[key]?.trim()).length,
    [draft],
  );

  const filteredKeys = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return UI_STRING_KEYS;
    return UI_STRING_KEYS.filter((key) => {
      const source = sourceStrings[key].toLowerCase();
      const target = (draft[key] ?? '').toLowerCase();
      return key.toLowerCase().includes(needle) || source.includes(needle) || target.includes(needle);
    });
  }, [draft, query, sourceStrings]);

  const updateDraft = React.useCallback((key: UiStringKey, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }, []);

  const save = React.useCallback(async () => {
    if (!targetId.trim() || !targetName.trim()) {
      setFormError(t('i18n.missingLanguageId'));
      return;
    }

    const pack = normalizeUiLanguagePack({
      type: UI_TRANSLATION_FILE_TYPE,
      version: UI_TRANSLATION_VERSION,
      id: targetId,
      name: targetName,
      nativeName,
      direction,
      sourceLanguageId: sourceId,
      translations: draft,
    });
    setFormError('');
    await onSave(pack);
  }, [direction, draft, nativeName, onSave, sourceId, t, targetId, targetName]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: palette.canvas }]} edges={['top', 'left', 'right']}>
        <View style={styles.content}>
          <ModalTopBar
            title={t('i18n.editorTitle')}
            subtitle={t('i18n.translatedCount', {
              count: translatedCount,
              total: UI_STRING_KEYS.length,
            })}
            icon="language-outline"
            left={
              <IconButton
                icon="close"
                accessibilityLabel={t('common.close')}
                onPress={onClose}
              />
            }
            right={
              <IconButton
                icon="checkmark"
                accessibilityLabel={t('i18n.saveTranslation')}
                tone="accent"
                onPress={() => {
                  void save().catch((error) => {
                    setFormError(error instanceof Error ? error.message : String(error));
                  });
                }}
              />
            }
          />

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <SurfaceCard>
              <SectionHeader title={t('i18n.sourceLanguage')} icon="copy-outline" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={styles.sourceRow}>
                  {sourceOptions.map((option) => {
                    const active = option.id === sourceId;
                    const label = option.nativeName || option.name;
                    return (
                      <Pressable
                        key={option.id}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        accessibilityLabel={label}
                        onPress={() => setSourceId(option.id)}
                        style={({ pressed }) => [
                          styles.sourceChip,
                          {
                            minHeight: ui.controlHeight,
                            backgroundColor: active ? `${palette.accent}22` : palette.elevated,
                            borderColor: active ? palette.accentMuted : palette.border,
                            opacity: pressed ? 0.82 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.sourceChipText,
                            {
                              color: active ? palette.accentMuted : palette.fg,
                              fontSize: ui.label,
                              lineHeight: ui.labelLine,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
              <Text
                style={[
                  styles.sourceHint,
                  { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine },
                ]}
              >
                {t('i18n.fallbackNotice')}
              </Text>
            </SurfaceCard>

            <SurfaceCard>
              <SectionHeader title={t('i18n.languageName')} icon="create-outline" />
              <View style={styles.inputStack}>
                <LabeledInput
                  label={t('i18n.languageId')}
                  value={targetId}
                  onChangeText={setTargetId}
                  placeholder="es-mx"
                />
                <LabeledInput
                  label={t('i18n.languageName')}
                  value={targetName}
                  onChangeText={setTargetName}
                  placeholder="Spanish (Mexico)"
                />
                <LabeledInput
                  label={t('i18n.nativeName')}
                  value={nativeName}
                  onChangeText={setNativeName}
                  placeholder="Espanol (Mexico)"
                />
                <View>
                  <Text style={[styles.fieldLabel, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]}>
                    {t('i18n.direction')}
                  </Text>
                  <View style={styles.directionRow}>
                    {(['ltr', 'rtl'] as const).map((value) => {
                      const active = direction === value;
                      return (
                        <Pressable
                          key={value}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          accessibilityLabel={value === 'ltr' ? t('i18n.directionLtr') : t('i18n.directionRtl')}
                          onPress={() => setDirection(value)}
                          style={({ pressed }) => [
                            styles.directionButton,
                            {
                              minHeight: ui.controlHeight,
                              backgroundColor: active ? `${palette.accent}22` : palette.elevated,
                              borderColor: active ? palette.accentMuted : palette.border,
                              opacity: pressed ? 0.82 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.directionText,
                              {
                                color: active ? palette.accentMuted : palette.fg,
                                fontSize: ui.label,
                                lineHeight: ui.labelLine,
                              },
                            ]}
                          >
                            {value === 'ltr' ? t('i18n.directionLtr') : t('i18n.directionRtl')}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                {formError ? (
                  <Text style={[styles.formError, { color: palette.danger, fontSize: ui.meta, lineHeight: ui.metaLine }]}>
                    {formError}
                  </Text>
                ) : null}
              </View>
            </SurfaceCard>

            <SurfaceCard>
              <SectionHeader
                title={t('i18n.strings')}
                icon="text-outline"
                meta={t('i18n.translatedCount', { count: translatedCount, total: UI_STRING_KEYS.length })}
              />
              <SearchBox
                value={query}
                onChangeText={setQuery}
                placeholder={t('i18n.searchStrings')}
                accessibilityLabel={t('i18n.searchStrings')}
                style={styles.searchInput}
              />
              <View style={styles.stringList}>
                {filteredKeys.map((key) => (
                  <View key={key} style={[styles.stringRow, { backgroundColor: palette.elevated, borderColor: palette.border }]}>
                    <View style={styles.stringHeader}>
                      <MonoText style={{ color: palette.muted }} numberOfLines={1}>
                        {key}
                      </MonoText>
                      {draft[key]?.trim() ? (
                        <Ionicons name="checkmark-circle" size={Math.round(18 * ui.iconScale)} color={palette.success} />
                      ) : null}
                    </View>
                    <Text style={[styles.sourceText, { color: palette.fg, fontSize: ui.label, lineHeight: ui.labelLine }]}>
                      {sourceStrings[key]}
                    </Text>
                    <TextInput
                      multiline
                      value={draft[key] ?? ''}
                      onChangeText={(value) => updateDraft(key, value)}
                      placeholder={t('i18n.targetText')}
                      placeholderTextColor={palette.muted}
                      style={[
                        styles.translationInput,
                        {
                          color: palette.fg,
                          borderColor: palette.border,
                          backgroundColor: palette.surface,
                          fontSize: ui.body,
                          lineHeight: ui.bodyLine,
                        },
                      ]}
                    />
                  </View>
                ))}
              </View>
            </SurfaceCard>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function LabeledInput({
  label,
  value,
  onChangeText,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  return (
    <View>
      <Text style={[styles.fieldLabel, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]}>
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={placeholder}
        placeholderTextColor={palette.muted}
        style={[
          styles.textInput,
          {
            minHeight: ui.controlHeight,
            color: palette.fg,
            borderColor: palette.border,
            backgroundColor: palette.elevated,
            fontSize: ui.body,
            lineHeight: ui.bodyLine,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  sourceRow: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 2,
  },
  sourceChip: {
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  sourceChipText: {
    fontWeight: '900',
  },
  sourceHint: {
    marginTop: 10,
    fontWeight: '700',
  },
  inputStack: {
    gap: 14,
  },
  fieldLabel: {
    marginBottom: 6,
    fontWeight: '800',
  },
  textInput: {
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontWeight: '700',
  },
  directionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  directionButton: {
    flex: 1,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  directionText: {
    fontWeight: '900',
  },
  formError: {
    fontWeight: '800',
  },
  searchInput: {
    marginBottom: 14,
  },
  stringList: {
    gap: 12,
  },
  stringRow: {
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  stringHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  sourceText: {
    fontWeight: '800',
    marginBottom: 10,
  },
  translationInput: {
    minHeight: 72,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlignVertical: 'top',
    fontWeight: '600',
  },
});
