import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { initialsFromTitle } from '@/theme/streaming';
import { useAppPalette } from '@/theme/palette';
import { radii, spacing } from '@/ui/theme/tokens';
import { useUiMetrics } from '@/ui/native/useUiMetrics';

export type NativeIconName = keyof typeof Ionicons.glyphMap;

export function AppSurface({
  children,
  edges = ['top'],
  style,
}: {
  children: React.ReactNode;
  edges?: React.ComponentProps<typeof SafeAreaView>['edges'];
  style?: StyleProp<ViewStyle>;
}) {
  const palette = useAppPalette();
  return (
    <SafeAreaView edges={edges} style={[styles.surface, { backgroundColor: palette.canvas }, style]}>
      {children}
    </SafeAreaView>
  );
}

export function AppScrollSurface({
  children,
  bottomPadding,
  keyboardShouldPersistTaps,
}: {
  children: React.ReactNode;
  bottomPadding: number;
  keyboardShouldPersistTaps?: React.ComponentProps<typeof ScrollView>['keyboardShouldPersistTaps'];
}) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
    >
      {children}
    </ScrollView>
  );
}

export function SurfaceCard({
  children,
  compact = false,
  style,
}: {
  children: React.ReactNode;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = useAppPalette();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          padding: compact ? 14 : 18,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function IconFrame({
  icon,
  tone = 'accent',
  active = false,
  size = 38,
}: {
  icon: NativeIconName;
  tone?: 'accent' | 'success' | 'info' | 'danger' | 'muted';
  active?: boolean;
  size?: number;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const color = {
    accent: palette.accentMuted,
    success: palette.success,
    info: palette.info,
    danger: palette.danger,
    muted: palette.muted,
  }[tone];

  return (
    <View
      style={[
        styles.iconFrame,
        {
          width: size,
          height: size,
          borderRadius: radii.md,
          backgroundColor: active ? `${color}24` : palette.elevated,
          borderColor: active ? `${color}66` : palette.border,
        },
      ]}
    >
      <Ionicons name={icon} size={Math.round(20 * ui.iconScale)} color={color} />
    </View>
  );
}

export function SectionHeader({
  title,
  meta,
  icon,
  action,
  style,
}: {
  title: string;
  meta?: string | number;
  icon?: NativeIconName;
  action?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();

  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={styles.sectionTitleRow}>
        {icon ? <IconFrame icon={icon} /> : null}
        <Text style={[styles.sectionTitle, { color: palette.fg, fontSize: ui.sectionTitle, lineHeight: ui.bodyLine }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {action ?? (
        meta != null ? (
          <Text style={[styles.sectionMeta, { color: palette.muted, fontSize: ui.label, lineHeight: ui.labelLine }]} numberOfLines={1}>
            {meta}
          </Text>
        ) : null
      )}
    </View>
  );
}

export function ModalTopBar({
  title,
  subtitle,
  icon,
  left,
  right,
}: {
  title: string;
  subtitle?: string;
  icon: NativeIconName;
  left: React.ReactNode;
  right?: React.ReactNode;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();

  return (
    <View style={[styles.modalTopBar, { borderBottomColor: palette.border }]}>
      {left}
      <View style={styles.modalTitleCluster}>
        <IconFrame icon={icon} size={ui.tap} />
        <View style={styles.titleTextWrap}>
          <Text style={[styles.screenTitle, { color: palette.fg, fontSize: ui.title, lineHeight: ui.titleLine }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.screenCount, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {right ?? <View style={{ width: ui.tap }} />}
    </View>
  );
}

export function ScreenTopBar({
  title,
  count,
  icon,
  leading,
  action,
}: {
  title: string;
  count?: string | number;
  icon: NativeIconName;
  leading?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  return (
    <View style={[styles.topBar, { borderBottomColor: palette.border, minHeight: ui.rowMinHeight - 12 }]}>
      {leading}
      <View style={styles.titleCluster}>
        <View
          style={[
          styles.titleIcon,
          {
            width: ui.tap,
            height: ui.tap,
            borderRadius: radii.md,
            backgroundColor: palette.elevated,
            borderColor: palette.border,
          },
          ]}
        >
          <Ionicons name={icon} size={Math.round(22 * ui.iconScale)} color={palette.accentMuted} />
        </View>
        <View style={styles.titleTextWrap}>
          <Text style={[styles.screenTitle, { color: palette.fg, fontSize: ui.title, lineHeight: ui.titleLine }]} numberOfLines={1}>
            {title}
          </Text>
          {count != null ? (
            <Text style={[styles.screenCount, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]} numberOfLines={1}>
              {count}
            </Text>
          ) : null}
        </View>
      </View>
      {action ?? <View style={{ width: ui.tap }} />}
    </View>
  );
}

export function IconButton({
  icon,
  accessibilityLabel,
  size = 22,
  diameter = 44,
  tone = 'neutral',
  disabled,
  style,
  ...rest
}: PressableProps & {
  icon: NativeIconName;
  accessibilityLabel: string;
  size?: number;
  diameter?: number;
  tone?: 'neutral' | 'accent' | 'success' | 'danger' | 'warning';
  style?: StyleProp<ViewStyle>;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const resolvedDiameter = diameter === 44 ? ui.tap : Math.max(diameter, ui.tap);
  const resolvedSize = Math.round(size * ui.iconScale);
  const colors = {
    neutral: { bg: palette.elevated, fg: palette.fg, border: palette.border },
    accent: { bg: palette.accent, fg: palette.onAccent, border: palette.accent },
    success: { bg: palette.success, fg: palette.onSolid, border: palette.success },
    danger: { bg: palette.dangerSurface, fg: palette.danger, border: palette.dangerBorder },
    warning: { bg: palette.elevated, fg: palette.warn, border: palette.border },
  }[tone];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: resolvedDiameter,
          height: resolvedDiameter,
          borderRadius: radii.md,
          backgroundColor: colors.bg,
          borderColor: colors.border,
          opacity: disabled ? 0.42 : pressed ? 0.76 : 1,
        },
        style as StyleProp<ViewStyle>,
      ]}
      {...rest}
    >
      <Ionicons name={icon} size={resolvedSize} color={colors.fg} />
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  accessibilityLabel,
}: {
  value: T;
  options: Array<{ value: T; icon: NativeIconName; label: string; accessibilityLabel: string }>;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.segmentWrap, { backgroundColor: palette.elevated, borderColor: palette.border }]}
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.accessibilityLabel}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              { minHeight: ui.controlHeight },
              { backgroundColor: active ? palette.accent : palette.surface, opacity: pressed ? 0.82 : 1 },
            ]}
          >
            <Ionicons name={option.icon} size={Math.round(20 * ui.iconScale)} color={active ? palette.onAccent : palette.muted} />
            <Text style={[styles.segmentText, { color: active ? palette.onAccent : palette.fg, fontSize: ui.label, lineHeight: ui.labelLine }]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SearchBox(props: TextInputProps & { icon?: NativeIconName }) {
  const { icon = 'search-outline', style, ...rest } = props;
  const palette = useAppPalette();
  const ui = useUiMetrics();
  return (
    <View style={[styles.searchBox, { minHeight: ui.controlHeight, backgroundColor: palette.elevated, borderColor: palette.border }]}>
      <Ionicons name={icon} size={Math.round(19 * ui.iconScale)} color={palette.muted} />
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={palette.muted}
        style={[styles.searchInput, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }, style as StyleProp<TextStyle>]}
        {...rest}
      />
    </View>
  );
}

export function PosterTile({
  label,
  seed,
  width = 52,
  height = 68,
}: {
  label: string;
  seed: string;
  width?: number;
  height?: number;
}) {
  void seed;
  const palette = useAppPalette();
  const initials = initialsFromTitle(label, '?');
  const ui = useUiMetrics();
  return (
    <LinearGradient
      colors={[palette.elevated, palette.surface]}
      start={{ x: 0.08, y: 0 }}
      end={{ x: 0.92, y: 1 }}
      style={[styles.posterTile, { width, height }]}
    >
      <Text style={[styles.posterText, { color: palette.accentMuted, fontSize: Math.round(17 * ui.scale) }]}>{initials}</Text>
    </LinearGradient>
  );
}

export function DataRow({
  title,
  subtitle,
  poster,
  right,
  onPress,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string;
  poster?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel: string;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const content = (
    <>
      {poster}
      <View style={styles.rowTextWrap}>
        <Text style={[styles.rowTitle, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.rowSubtitle, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? <Ionicons name="chevron-forward" size={Math.round(20 * ui.iconScale)} color={palette.muted} />}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [
          styles.dataRow,
          {
            minHeight: ui.rowMinHeight,
            gap: ui.gap,
            padding: ui.rowPadding,
            backgroundColor: palette.surface,
            borderColor: palette.border,
            opacity: pressed ? 0.86 : 1,
          },
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.dataRow,
        {
          minHeight: ui.rowMinHeight,
          gap: ui.gap,
          padding: ui.rowPadding,
          backgroundColor: palette.surface,
          borderColor: palette.border,
        },
      ]}
    >
      {content}
    </View>
  );
}

export function ActionTile({
  icon,
  label,
  tone = 'accent',
  onPress,
  accessibilityLabel,
}: {
  icon: NativeIconName;
  label: string;
  tone?: 'accent' | 'success' | 'info' | 'danger';
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const bg = {
    accent: palette.accentMuted,
    success: palette.success,
    info: palette.info,
    danger: palette.danger,
  }[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionTile,
        {
          minHeight: ui.tileMinHeight,
          gap: ui.gap,
          backgroundColor: palette.surface,
          borderColor: palette.border,
          opacity: pressed ? 0.84 : 1,
        },
      ]}
    >
      <View style={[styles.actionIconFrame, { backgroundColor: `${bg}20`, borderColor: `${bg}55` }]}>
        <Ionicons name={icon} size={Math.round(28 * ui.iconScale)} color={bg} />
      </View>
      <Text style={[styles.actionLabel, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function EmptyStateIcon({ icon = 'albums-outline' }: { icon?: NativeIconName }) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  return (
    <View style={[styles.emptyIcon, { borderColor: palette.border, backgroundColor: palette.surface }]}>
      <Ionicons name={icon} size={Math.round(44 * ui.iconScale)} color={palette.border} />
    </View>
  );
}

export function MonoText({
  children,
  style,
  numberOfLines,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const ui = useUiMetrics();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        styles.mono,
        { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
        { fontSize: ui.meta, lineHeight: ui.metaLine },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  surface: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  card: {
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 18,
  },
  iconFrame: {
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    marginBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionTitle: {
    flex: 1,
    minWidth: 0,
    fontWeight: '900',
  },
  sectionMeta: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  modalTopBar: {
    minHeight: 72,
    paddingVertical: 12,
    marginBottom: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalTitleCluster: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  topBar: {
    minHeight: 58,
    paddingBottom: 16,
    marginBottom: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleCluster: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  titleIcon: {
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  screenTitle: {
    fontWeight: '800',
  },
  screenCount: {
    marginTop: 2,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  iconButton: {
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentWrap: {
    padding: 4,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 4,
    marginBottom: spacing.sectionGap,
  },
  segment: {
    flex: 1,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 8,
  },
  segmentText: {
    fontWeight: '800',
  },
  searchBox: {
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 15,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: Platform.OS === 'ios' ? 13 : 10,
  },
  posterTile: {
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  posterText: {
    fontWeight: '900',
  },
  dataRow: {
    width: '100%',
    alignSelf: 'stretch',
    display: 'flex',
    minHeight: 78,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    marginBottom: 12,
  },
  rowTextWrap: {
    flex: 1,
    minWidth: 0,
    alignSelf: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontWeight: '800',
  },
  rowSubtitle: {
    marginTop: 5,
    fontWeight: '600',
  },
  actionTile: {
    flex: 1,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 10,
  },
  actionIconFrame: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontWeight: '900',
  },
  emptyIcon: {
    alignSelf: 'center',
    width: 118,
    height: 118,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mono: {
    fontWeight: '700',
    letterSpacing: 0,
  },
});
