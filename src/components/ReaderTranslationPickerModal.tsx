import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconActionSheet } from '@/components/IconActionSheet';
import { useReaderTranslationPickerController } from '@/features/reader/useReaderTranslationPickerController';
import { useUiStrings } from '@/i18n/useUiStrings';
import { useAppPalette } from '@/theme/palette';
import { IconButton, IconFrame, ModalTopBar, MonoText } from '@/ui/native/Primitives';
import { useUiMetrics } from '@/ui/native/useUiMetrics';

export interface ReaderTranslationPickerModalProps {
  visible: boolean;
  onClose: () => void;
  currentTranslationId: string;
  onSelectTranslation: (translationId: string) => void | Promise<void>;
  onCurrentTranslationRemoved?: () => void;
  onOpenDoor43Catalog: (language?: { code: string; name: string }) => void;
  feedback: {
    alert: (title: string, message: string) => void;
  };
}

export function ReaderTranslationPickerModal(props: ReaderTranslationPickerModalProps) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const { t } = useUiStrings();
  const activeBg = palette.scheme === 'dark' ? `${palette.accent}22` : `${palette.accent}14`;
  const controller = useReaderTranslationPickerController({
    visible: props.visible,
    currentTranslationId: props.currentTranslationId,
    onClose: props.onClose,
    onSelectTranslation: props.onSelectTranslation,
    onCurrentTranslationRemoved: props.onCurrentTranslationRemoved,
    openDoor43Catalog: props.onOpenDoor43Catalog,
    feedback: props.feedback,
  });

  return (
    <>
      <Modal visible={props.visible} animationType="slide" presentationStyle="fullScreen">
        <SafeAreaView style={[styles.root, { backgroundColor: palette.canvas }]} edges={['top', 'left', 'right']}>
          <View style={styles.content}>
            <ModalTopBar
              title={controller.step === 'language' ? t('picker.languages') : t('picker.bibles')}
              subtitle={controller.step === 'language'
                ? t('common.loadedCount', { count: controller.languages.length })
                : controller.langName || controller.langCode.toUpperCase()}
              icon={controller.step === 'language' ? 'language-outline' : 'book-outline'}
              left={
                <IconButton
                  icon={controller.step === 'language' ? 'close' : 'chevron-back'}
                  accessibilityLabel={controller.step === 'language' ? t('common.close') : t('picker.backToLanguages')}
                  onPress={() => {
                    if (controller.step === 'language') {
                      props.onClose();
                    } else {
                      controller.setStep('language');
                    }
                  }}
                />
              }
              right={
                <IconButton
                  icon="add"
                  accessibilityLabel={t('picker.addBibleCatalog')}
                  onPress={() => void controller.goToDoor43Catalog()}
                />
              }
            />

            {controller.step === 'language' ? (
              <FlatList
                data={controller.languages}
                keyExtractor={(item) => item.code}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.listContent}
                ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
                ListEmptyComponent={
                  <View style={[styles.emptyCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                    <Ionicons name="library-outline" size={Math.round(34 * ui.iconScale)} color={palette.border} />
                    <Text style={[styles.emptyText, { color: palette.muted, fontSize: ui.label, lineHeight: ui.labelLine }]}>
                      {t('picker.noTranslations')}
                    </Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => controller.pickLanguage(item.code, item.name)}
                    style={[
                      styles.cardRow,
                      {
                        minHeight: ui.rowMinHeight,
                        paddingHorizontal: ui.rowPadding,
                        paddingVertical: ui.rowPadding,
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <View style={[styles.rowLeading, { marginRight: ui.gap }]}>
                      <View style={[styles.languageBadge, { width: ui.tap, height: ui.tap, backgroundColor: palette.elevated, borderColor: palette.border }]}>
                        <Text style={[styles.badgeText, { color: palette.accentMuted, fontSize: ui.meta, lineHeight: ui.metaLine }]} numberOfLines={1}>
                          {item.code.toUpperCase().slice(0, 3)}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.rowText}>
                      <Text style={[styles.rowTitle, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }]} numberOfLines={2}>
                        {item.name}
                      </Text>
                      <MonoText style={{ color: palette.muted }}>{item.code.toUpperCase()}</MonoText>
                    </View>
                    <View style={[styles.rowTrailing, { marginLeft: ui.gap }]}>
                      <Ionicons name="chevron-forward" size={Math.round(20 * ui.iconScale)} color={palette.muted} />
                    </View>
                  </Pressable>
                )}
              />
            ) : (
              <FlatList
                data={controller.translations}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.listContent}
                ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
                ListEmptyComponent={
                  <View style={[styles.emptyCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                    <Ionicons name="book-outline" size={Math.round(34 * ui.iconScale)} color={palette.border} />
                    <Text style={[styles.emptyText, { color: palette.muted, fontSize: ui.label, lineHeight: ui.labelLine }]}>
                      {t('picker.noBiblesForLanguage')}
                    </Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const active = item.id === props.currentTranslationId;
                  const revision = item.bookContentRevision ?? 0;
                  const sub = [item.identifier, item.version, revision > 0 ? `r${revision}` : null]
                    .filter(Boolean)
                    .join(' - ');
                  const busy = controller.busyTranslationId === item.id;
                  return (
                    <View
                      style={[
                        styles.cardRow,
                        {
                          minHeight: ui.rowMinHeight,
                          gap: ui.gap,
                          paddingHorizontal: ui.rowPadding,
                          paddingVertical: ui.rowPadding,
                          backgroundColor: active ? activeBg : palette.surface,
                          borderColor: active ? palette.accentMuted : palette.border,
                        },
                      ]}
                    >
                      <View style={[styles.rowLeading, { marginRight: ui.gap }]}>
                        <IconFrame icon="book-outline" tone={active ? 'accent' : 'muted'} active={active} size={ui.tap} />
                      </View>
                      <Pressable
                        onPress={() => void controller.pickTranslation(item.id)}
                        style={styles.translationPress}
                        disabled={busy}
                      >
                        <View style={styles.rowText}>
                          <Text style={[styles.rowTitle, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }]} numberOfLines={2}>
                            {item.title}
                          </Text>
                          {sub ? (
                            <Text style={[styles.rowSub, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]} numberOfLines={2}>
                              {sub}
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>

                      <View style={[styles.rowTrailing, { marginLeft: ui.gap }]}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('picker.moreOptionsFor', { title: item.title })}
                          hitSlop={10}
                          onPress={() => controller.setOptionsForTranslation(item)}
                          disabled={busy}
                          style={[
                            styles.moreButton,
                            {
                              width: ui.tap - 4,
                              height: ui.tap - 4,
                              borderRadius: 8,
                              backgroundColor: palette.elevated,
                              borderColor: palette.border,
                            },
                          ]}
                        >
                          {busy ? (
                            <ActivityIndicator size="small" color={palette.accentMuted} />
                          ) : (
                            <Ionicons name="ellipsis-vertical" size={Math.round(22 * ui.iconScale)} color={palette.muted} />
                          )}
                        </Pressable>
                        {active ? <Ionicons name="checkmark-circle" size={Math.round(25 * ui.iconScale)} color={palette.accentMuted} /> : null}
                      </View>
                    </View>
                  );
                }}
              />
            )}
          </View>
        </SafeAreaView>
      </Modal>

      <IconActionSheet
        visible={controller.optionsForTranslation != null}
        onClose={() => controller.setOptionsForTranslation(null)}
        contextTitle={controller.optionsForTranslation?.title}
        bookContentRevision={controller.optionsForTranslation?.bookContentRevision ?? 0}
        actions={controller.bibleOptionActions}
      />

      <IconActionSheet
        visible={controller.confirmDeleteTranslation != null}
        onClose={() => controller.setConfirmDeleteTranslation(null)}
        contextTitle={controller.confirmDeleteTranslation?.title}
        bookContentRevision={controller.confirmDeleteTranslation?.bookContentRevision ?? 0}
        actions={controller.deleteConfirmActions}
      />
    </>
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
  listContent: {
    paddingBottom: 52,
  },
  cardRow: {
    width: '100%',
    alignSelf: 'stretch',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowLeading: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTrailing: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  languageBadge: {
    width: 52,
    height: 52,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontWeight: '900',
    letterSpacing: 0,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    alignSelf: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontWeight: '900',
  },
  rowSub: {
    marginTop: 4,
    fontWeight: '600',
  },
  emptyText: {
    textAlign: 'center',
    fontWeight: '800',
  },
  emptyCard: {
    minHeight: 160,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  translationPress: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  moreButton: {
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
});
