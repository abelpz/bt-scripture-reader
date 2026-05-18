import { useMemo } from 'react';

import { type UiSize, useSettingsStore } from '@/store/settingsStore';

type UiMetrics = {
  size: UiSize;
  scale: number;
  iconScale: number;
  tap: number;
  title: number;
  titleLine: number;
  sectionTitle: number;
  body: number;
  bodyLine: number;
  label: number;
  labelLine: number;
  meta: number;
  metaLine: number;
  rowMinHeight: number;
  controlHeight: number;
  tileMinHeight: number;
  rowPadding: number;
  gap: number;
};

const SCALE_BY_SIZE: Record<UiSize, number> = {
  small: 1,
  medium: 1.12,
  big: 1.26,
};

export function useUiMetrics(): UiMetrics {
  const size = useSettingsStore((state) => state.uiSize);

  return useMemo(() => {
    const scale = SCALE_BY_SIZE[size];
    const round = (value: number) => Math.round(value * scale);

    return {
      size,
      scale,
      iconScale: size === 'big' ? 1.16 : size === 'medium' ? 1.08 : 1,
      tap: Math.max(44, round(44)),
      title: round(25),
      titleLine: round(31),
      sectionTitle: round(17),
      body: round(16),
      bodyLine: round(22),
      label: round(14),
      labelLine: round(19),
      meta: round(12),
      metaLine: round(16),
      rowMinHeight: Math.max(78, round(78)),
      controlHeight: Math.max(52, round(52)),
      tileMinHeight: Math.max(112, round(112)),
      rowPadding: round(14),
      gap: round(12),
    };
  }, [size]);
}
