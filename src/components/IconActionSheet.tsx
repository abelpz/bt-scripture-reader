import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useUiStrings } from '@/i18n/useUiStrings';
import { useAppPalette } from '@/theme/palette';
import { useUiMetrics } from '@/ui/native/useUiMetrics';

/**
 * Bottom-anchored overlay with icon-only actions (accessibility labels required).
 * Add new entries via the `actions` array from the caller.
 */
export type IconSheetAction = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  accessibilityLabel: string;
  destructive?: boolean;
  disabled?: boolean;
};

export type IconActionSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Optional one-line context (e.g. translation title from data — not a canned UI string). */
  contextTitle?: string;
  /** Shown as a small badge when &gt; 0 (merge revision). */
  bookContentRevision?: number;
  actions: IconSheetAction[];
};

export function IconActionSheet(props: IconActionSheetProps) {
  const { visible, onClose, contextTitle, bookContentRevision, actions } = props;
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const { t } = useUiStrings();
  const { width: winW } = useWindowDimensions();
  const cardW = Math.min(winW - 32, 420);
  const hasHeader =
    (contextTitle != null && contextTitle.length > 0) || (bookContentRevision ?? 0) > 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.container} accessibilityViewIsModal>
        <Pressable
          style={[StyleSheet.absoluteFillObject, { backgroundColor: palette.scrim }]}
          accessibilityRole="button"
          accessibilityLabel={t('common.dismiss')}
          onPress={onClose}
        />
        <View style={styles.bottomAnchor} pointerEvents="box-none">
          <SafeAreaView edges={['bottom']} style={{ paddingHorizontal: 18, paddingBottom: 12 }}>
            <View
              style={[
                styles.card,
                {
                  width: cardW,
                  alignSelf: 'center',
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
            {(contextTitle != null && contextTitle.length > 0) || (bookContentRevision ?? 0) > 0 ? (
              <View style={styles.headerRow}>
                {contextTitle != null && contextTitle.length > 0 ? (
                  <Text style={[styles.contextTitle, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }]} numberOfLines={2}>
                    {contextTitle}
                  </Text>
                ) : null}
                {(bookContentRevision ?? 0) > 0 ? (
                  <View
                    style={[
                      styles.revBadge,
                      { backgroundColor: palette.elevated, borderColor: palette.border },
                    ]}
                  >
                    <Ionicons name="layers-outline" size={Math.round(14 * ui.iconScale)} color={palette.muted} />
                    <Text style={[styles.revText, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]}>{bookContentRevision}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            <View
              style={[
                styles.iconRow,
                {
                  borderTopColor: palette.border,
                  borderTopWidth: hasHeader ? StyleSheet.hairlineWidth : 0,
                },
              ]}
            >
              {actions.map((a) => (
                <Pressable
                  key={a.id}
                  accessibilityRole="button"
                  accessibilityLabel={a.accessibilityLabel}
                  disabled={a.disabled}
                  onPress={() => {
                    a.onPress();
                  }}
                  style={({ pressed }) => [
                    styles.iconBtn,
                    pressed && !a.disabled && { opacity: 0.85 },
                    a.disabled && { opacity: 0.35 },
                  ]}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      {
                        width: Math.round(56 * ui.scale),
                        height: Math.round(56 * ui.scale),
                        borderRadius: 8,
                        backgroundColor: a.destructive
                          ? palette.dangerSurface
                          : palette.elevated,
                        borderColor: a.destructive
                          ? palette.dangerBorder
                          : palette.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={a.icon}
                      size={Math.round(26 * ui.iconScale)}
                      color={a.destructive ? palette.danger : palette.accentMuted}
                    />
                  </View>
                </Pressable>
              ))}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={14}
              onPress={onClose}
              style={[
                styles.closeFab,
                {
                  width: ui.tap,
                  height: ui.tap,
                  borderRadius: 8,
                  borderColor: palette.border,
                  backgroundColor: palette.elevated,
                },
              ]}
            >
              <Ionicons name="close" size={Math.round(22 * ui.iconScale)} color={palette.muted} />
            </Pressable>
          </View>
        </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bottomAnchor: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
  },
  card: {
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingBottom: 18,
    paddingTop: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  contextTitle: {
    flex: 1,
    fontWeight: '600',
  },
  revBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  revText: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  iconRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  iconBtn: {
    minWidth: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  closeFab: {
    alignSelf: 'center',
    marginTop: 4,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
