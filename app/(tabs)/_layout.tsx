import Feather from '@expo/vector-icons/Feather';
import { router, Tabs, useSegments, type Href } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useUiStrings } from '@/i18n/useUiStrings';
import { biblePath, readPath } from '@/navigation/paths';
import { resolveBibleStart } from '@/services/BibleStartupService';
import { useReaderChromeStore } from '@/store/readerChromeStore';
import { useAppPalette } from '@/theme/palette';

function TabIcon({
  focused,
  size,
  color,
  name,
}: {
  focused: boolean;
  size: number;
  color: string;
  name: keyof typeof Feather.glyphMap;
}) {
  return <Feather name={name} size={focused ? size + 5 : size + 3} color={color} />;
}

export default function TabsLayout() {
  const palette = useAppPalette();
  const { t } = useUiStrings();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 6 : 8);
  const immersion = useReaderChromeStore((state) => state.immersion);
  const segments = useSegments();
  const segmentsRef = React.useRef(segments);
  segmentsRef.current = segments;

  const tabBarBase = {
    position: 'absolute' as const,
    left: 18,
    right: 18,
    bottom: bottomInset,
    height: 58,
    borderRadius: 8,
    backgroundColor: palette.chrome,
    borderTopWidth: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.border,
    elevation: 16,
    shadowColor: palette.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: palette.scheme === 'dark' ? 0.36 : 0.12,
    shadowRadius: 20,
    paddingHorizontal: 8,
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.muted,
        tabBarStyle: immersion
          ? {
              ...tabBarBase,
              transform: [{ translateY: 110 }],
              opacity: 0,
              pointerEvents: 'none',
            }
          : tabBarBase,
        tabBarItemStyle: { paddingVertical: 6 },
      }}
    >
      <Tabs.Screen
        name="bible"
        options={{
          title: '',
          tabBarAccessibilityLabel: t('tabs.bible'),
          tabBarIcon: ({ color, focused, size }) => (
            <TabIcon focused={focused} size={size} color={color} name="book-open" />
          ),
        }}
        listeners={{
          tabPress: (event) => {
            const segs = segmentsRef.current;
            const onReader = segs.includes('read');
            const onBible = segs.includes('bible');
            if (onReader || onBible) return;

            event.preventDefault();
            void (async () => {
              const resolution = await resolveBibleStart();
              if (resolution.kind === 'read') {
                router.push(readPath(resolution.target) as Href);
              } else {
                router.push(biblePath() as Href);
              }
            })();
          },
        }}
      />
      <Tabs.Screen
        name="read"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: '',
          tabBarAccessibilityLabel: t('tabs.settings'),
          tabBarIcon: ({ color, focused, size }) => (
            <TabIcon focused={focused} size={size} color={color} name="settings" />
          ),
        }}
      />
    </Tabs>
  );
}
