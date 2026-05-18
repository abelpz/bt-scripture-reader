import { useMemo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TABBAR_HEIGHT = 62;

/** Extra space so scroll content clears the floating tab bar plus safe area. */
export function useStreamingBottomPad(): number {
  const insets = useSafeAreaInsets();
  return useMemo(() => TABBAR_HEIGHT + Math.max(insets.bottom, 10) + 14, [insets.bottom]);
}

/** Legacy poster helper kept on the custom warm palette. */
export function posterGradientForKey(key: string): { from: string; to: string } {
  void key;
  return { from: '#2A2A2A', to: '#1E1E1E' };
}

export function initialsFromTitle(title: string, fallback: string): string {
  const t = title.trim();
  if (!t) return fallback.slice(0, 2).toUpperCase();
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0]![0] + words[1]![0]).toUpperCase().slice(0, 2);
  }
  return t.slice(0, 2).toUpperCase();
}

export const STREAMING = {
  radiusLg: 8,
  radiusMd: 8,
  radiusSm: 6,
  cardShadow: {
    shadowColor: '#050505',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 12,
  },
  softShadow: {
    shadowColor: '#050505',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;
