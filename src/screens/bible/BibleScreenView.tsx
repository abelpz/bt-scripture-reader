import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import type { BibleController } from '@/features/bible/useBibleController';
import { useAppPalette } from '@/theme/palette';
import {
  AppScrollSurface,
  AppSurface,
  EmptyStateIcon,
  IconFrame,
  IconButton,
  MonoText,
  ScreenTopBar,
  SearchBox,
  SurfaceCard,
} from '@/ui/native/Primitives';
import { useUiStrings } from '@/i18n/useUiStrings';
import { useUiMetrics } from '@/ui/native/useUiMetrics';

type Props = BibleController & {
  bottomPad: number;
  canGoBack?: boolean;
  onBack?: () => void;
};

function sourceIcon(source: Props['langListSource']) {
  if (source === 'network') return 'radio-outline' as const;
  if (source === 'cache') return 'sync-outline' as const;
  return 'phone-portrait-outline' as const;
}

export function BibleScreenView(props: Props) {
  const palette = useAppPalette();
  const { t } = useUiStrings();
  const canStepBack = props.addStep !== 'sources';
  const canLeaveAddFlow = Boolean(props.canGoBack && props.onBack);
  const showBack = canStepBack || canLeaveAddFlow;

  const goBack = () => {
    if (props.addStep === 'resources') {
      props.setAddStep('languages');
      return;
    }
    if (props.addStep === 'languages') {
      props.setAddStep('sources');
      return;
    }
    props.onBack?.();
  };

  if (props.booting) {
    return (
      <AppSurface>
        <ActivityIndicator style={{ flex: 1 }} size="large" color={palette.accent} />
      </AppSurface>
    );
  }

  return (
    <AppSurface>
      <AppScrollSurface bottomPadding={props.bottomPad + 28} keyboardShouldPersistTaps="handled">
        <ScreenTopBar
          title={t('bible.title')}
          icon="book-outline"
          leading={
            showBack ? (
              <IconButton
                icon="chevron-back"
                accessibilityLabel={t('common.back')}
                onPress={goBack}
              />
            ) : undefined
          }
          action={
            <IconButton
              icon="refresh"
              accessibilityLabel={t('bible.refresh')}
              onPress={props.refreshStartup}
            />
          }
        />

        {props.addStep === 'sources' ? <SourceStep {...props} /> : null}
        {props.addStep === 'languages' ? <LanguageStep {...props} /> : null}
        {props.addStep === 'resources' ? <ResourceStep {...props} /> : null}
      </AppScrollSurface>
    </AppSurface>
  );
}

function SourceStep(props: Props) {
  const { t } = useUiStrings();
  return (
      <SurfaceCard compact>
        <SourceRow
          icon="folder-open-outline"
          title={t('bible.localFile')}
          subtitle={t('bible.localFileSubtitle')}
          accessibilityLabel={t('bible.localFileA11y')}
          tone="success"
          onPress={props.importLocal}
          style={styles.sourceRowGap}
        />
        <SourceRow
          icon="cloud-download-outline"
          title={t('bible.door43')}
          subtitle={props.online ? props.selectedLangName : t('bible.offline')}
          accessibilityLabel={t('bible.door43A11y')}
          tone="accent"
          onPress={() => props.setAddStep('languages')}
        />
    </SurfaceCard>
  );
}

function LanguageStep(props: Props) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const { t } = useUiStrings();

  return (
    <View style={styles.stack}>
      <SearchBox
        value={props.langQuery}
        onChangeText={props.setLangQuery}
        placeholder={t('common.search')}
        accessibilityLabel={t('bible.searchLanguagesA11y')}
        style={styles.searchField}
      />

      <SurfaceCard compact>
        {props.langsLoading ? (
          <ActivityIndicator color={palette.accent} style={styles.inlineLoader} />
        ) : null}

        {props.filteredLanguages.length === 0 && !props.langsLoading ? (
          <View style={styles.emptyWrap}>
            <EmptyStateIcon icon={props.online ? 'language-outline' : 'cloud-offline-outline'} />
          </View>
        ) : null}

        {props.filteredLanguages.map((item) => {
          const active = item.lc.toLowerCase() === props.catalogLangCode.toLowerCase();
          return (
            <CommandRow
              key={item.lc}
              onPress={() => void props.pickLanguage(item)}
              accessibilityLabel={`${item.ln}${item.ang ? `, ${item.ang}` : ''}`}
              title={item.ln}
              subtitle={item.ang}
              height={ui.rowMinHeight}
              backgroundColor={active ? `${palette.accent}18` : palette.surface}
              borderColor={active ? palette.accentMuted : palette.border}
              leading={
                <IconFrame icon={item.gw ? 'ribbon-outline' : 'globe-outline'} tone={item.gw ? 'success' : 'accent'} />
              }
              trailing={
                <MonoText style={{ color: palette.muted }}>{item.lc.toUpperCase()}</MonoText>
              }
              trailingWidth={60}
              style={styles.commandRowGap}
            />
          );
        })}
      </SurfaceCard>
    </View>
  );
}

function ResourceStep(props: Props) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const { t } = useUiStrings();

  return (
    <View style={styles.stack}>
      <CommandRow
        accessibilityLabel={`${props.selectedLangName}, ${props.catalogLangCode.toUpperCase()}`}
        onPress={() => props.setAddStep('languages')}
        title={props.selectedLangName}
        subtitle={props.catalogLangCode.toUpperCase()}
        height={ui.rowMinHeight}
        backgroundColor={palette.surface}
        borderColor={palette.border}
        leading={<IconFrame icon="language-outline" />}
        trailing={
          <Ionicons
            name={sourceIcon(props.langListSource)}
            size={Math.round(19 * ui.iconScale)}
            color={props.online ? palette.success : palette.warn}
          />
        }
        style={styles.selectionRow}
      />

      <SurfaceCard compact>
        <SearchBox
          value={props.resourceQuery}
          onChangeText={props.setResourceQuery}
          placeholder={t('common.search')}
          accessibilityLabel={t('bible.searchResultsA11y')}
          style={styles.searchField}
        />

        {props.catalogBusy ? (
          <ActivityIndicator color={palette.accent} style={styles.inlineLoader} />
        ) : null}

        {props.catalogResultItems.length === 0 && !props.catalogBusy ? (
          <View style={styles.emptyWrap}>
            <EmptyStateIcon icon={props.online ? 'albums-outline' : 'cloud-offline-outline'} />
          </View>
        ) : null}

        <View style={styles.resultStack}>
          {props.catalogResultItems.map((item) => (
            <CommandRow
              key={item.id}
              accessibilityLabel={item.title}
              onPress={() => props.downloadResource(item.row)}
              title={item.title}
              subtitle={item.repositoryLabel}
              titleLines={2}
              height={Math.max(ui.rowMinHeight, 98)}
              leadingWidth={Math.round(54 * ui.scale)}
              trailingWidth={ui.tap}
              backgroundColor={palette.surface}
              borderColor={palette.border}
              leading={
                <CatalogBadge label={item.title} />
              }
              trailing={
                <IconFrame icon="download-outline" size={42} />
              }
              style={styles.resultRowGap}
            />
          ))}
        </View>
      </SurfaceCard>
    </View>
  );
}

function SourceRow({
  icon,
  tone,
  title,
  subtitle,
  accessibilityLabel,
  onPress,
  style,
}: {
  icon: React.ComponentProps<typeof IconFrame>['icon'];
  tone: React.ComponentProps<typeof IconFrame>['tone'];
  title: string;
  subtitle: string;
  accessibilityLabel: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  return (
    <CommandRow
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      title={title}
      subtitle={subtitle}
      height={ui.rowMinHeight}
      backgroundColor={palette.surface}
      borderColor={palette.border}
      leading={
        <IconFrame icon={icon} tone={tone} size={ui.tap} />
      }
      trailing={
        <Ionicons name="chevron-forward" size={Math.round(22 * ui.iconScale)} color={palette.muted} />
      }
      style={style}
    />
  );
}

function CommandRow({
  accessibilityLabel,
  onPress,
  title,
  subtitle,
  leading,
  trailing,
  height,
  leadingWidth,
  trailingWidth = 32,
  titleLines = 1,
  backgroundColor,
  borderColor,
  style,
}: {
  accessibilityLabel: string;
  onPress: () => void;
  title: string;
  subtitle?: string;
  leading: React.ReactNode;
  trailing: React.ReactNode;
  height: number;
  leadingWidth?: number;
  trailingWidth?: number;
  titleLines?: number;
  backgroundColor: string;
  borderColor: string;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const resolvedLeading = leadingWidth ?? ui.tap;
  const left = ui.rowPadding;

  return (
    <View
      style={[
        styles.commandRow,
        {
          height,
          backgroundColor,
          borderColor,
          paddingLeft: left,
          paddingRight: ui.rowPadding,
        },
        style,
      ]}
    >
      <View style={[styles.commandLeading, { width: resolvedLeading, marginRight: ui.gap }]}>
        {leading}
      </View>
      <View style={styles.commandContent}>
        <Text style={[styles.rowTitle, { color: palette.fg, fontSize: ui.body, lineHeight: ui.bodyLine }]} numberOfLines={titleLines}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.rowSub, { color: palette.muted, fontSize: ui.meta, lineHeight: ui.metaLine }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.commandTrailing, { width: trailingWidth, marginLeft: ui.gap }]}>
        {trailing}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

function CatalogBadge({ label }: { label: string }) {
  const palette = useAppPalette();
  const ui = useUiMetrics();
  const initials = label
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'B';

  return (
    <View
      style={[
        styles.catalogBadge,
        {
          width: Math.round(54 * ui.scale),
          height: Math.round(64 * ui.scale),
          backgroundColor: palette.elevated,
          borderColor: palette.border,
        },
      ]}
    >
      <Text style={[styles.catalogBadgeText, { color: palette.accentMuted, fontSize: ui.label, lineHeight: ui.labelLine }]} numberOfLines={1}>
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    marginBottom: 16,
  },
  sourceRowGap: {
    marginBottom: 12,
  },
  resultRowGap: {
    marginBottom: 12,
  },
  commandRowGap: {
    marginBottom: 12,
  },
  commandRow: {
    width: '100%',
    alignSelf: 'stretch',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
  },
  commandLeading: {
    flexShrink: 0,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commandContent: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  commandTrailing: {
    flexShrink: 0,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catalogBadge: {
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catalogBadgeText: {
    fontWeight: '900',
    letterSpacing: 0,
  },
  selectionRow: {
    marginBottom: 16,
  },
  searchField: {
    marginBottom: 8,
  },
  rowTitle: {
    fontWeight: '900',
  },
  rowSub: {
    marginTop: 4,
    fontWeight: '600',
  },
  inlineLoader: {
    marginVertical: 18,
  },
  emptyWrap: {
    paddingVertical: 34,
  },
  resultStack: {
    marginTop: 18,
  },
});
