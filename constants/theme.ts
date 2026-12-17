import { useMemo } from 'react';
import { ImageStyle, StyleSheet, TextStyle, useColorScheme, ViewStyle } from 'react-native';

export type Palette = {
  paper: string;
  dots: string;
  card: string;
  ink: string;
  inkFaded: string;
  ballpoint: string;
  onBallpoint: string;
  marker: string;
  markerText: string;
  postit: string;
  highlight: string;
  tape: string;
  shadow: string;
  dim: string;
  calendar: string;
};

export const PAPER: Palette = {
  paper: '#FDFBF7',
  dots: '#E2DDD0',
  card: '#FFFFFF',
  ink: '#2B2B2B',
  inkFaded: '#5C5A55',
  ballpoint: '#2D5DA1',
  onBallpoint: '#FFFFFF',
  marker: '#E0453A',
  markerText: '#B8342A',
  postit: '#FFF4A8',
  highlight: 'rgba(255,226,80,0.75)',
  tape: 'rgba(246,222,140,0.75)',
  shadow: '#2B2B2B',
  dim: 'rgba(43,43,43,0.35)',
  calendar: '#EEF2F8',
};

export const NIGHT: Palette = {
  paper: '#1C1F2A',
  dots: '#2E3346',
  card: '#252A38',
  ink: '#ECE7DC',
  inkFaded: '#ABA79C',
  ballpoint: '#8FB4FF',
  onBallpoint: '#141722',
  marker: '#FF7A6B',
  markerText: '#FF9285',
  postit: '#4D4626',
  highlight: 'rgba(190,160,40,0.45)',
  tape: 'rgba(246,222,140,0.28)',
  shadow: '#4A5068',
  dim: 'rgba(0,0,0,0.55)',
  calendar: '#222838',
};

/** Colours a tag can take. Each pair is [paper, night]. */
export const TAG_COLORS: Record<string, [string, string]> = {
  blue: ['#2D5DA1', '#8FB4FF'],
  red: ['#C0392B', '#FF8E80'],
  green: ['#2E7D4F', '#7FD8A4'],
  purple: ['#6B4FA8', '#C3AEFF'],
  orange: ['#B8621B', '#FFB86B'],
  teal: ['#16707A', '#6FD6DF'],
};

export const FONT = {
  head: 'Kalam_700Bold',
  label: 'Kalam_400Regular',
  body: 'PatrickHand_400Regular',
};

export const TYPE = {
  display: { fontFamily: FONT.head, fontSize: 34, lineHeight: 40 },
  title: { fontFamily: FONT.head, fontSize: 24, lineHeight: 30 },
  heading: { fontFamily: FONT.head, fontSize: 19, lineHeight: 24 },
  label: { fontFamily: FONT.label, fontSize: 14, lineHeight: 18 },
  body: { fontFamily: FONT.body, fontSize: 17, lineHeight: 22 },
  small: { fontFamily: FONT.body, fontSize: 14, lineHeight: 18 },
} as const;

/** Uneven corners: no two match, like a hand-drawn box. */
export const SHAPE = {
  card: { borderTopLeftRadius: 15, borderTopRightRadius: 25, borderBottomRightRadius: 20, borderBottomLeftRadius: 10 },
  button: { borderTopLeftRadius: 25, borderTopRightRadius: 10, borderBottomRightRadius: 15, borderBottomLeftRadius: 20 },
  small: { borderTopLeftRadius: 10, borderTopRightRadius: 20, borderBottomRightRadius: 12, borderBottomLeftRadius: 18 },
  pill: { borderTopLeftRadius: 30, borderTopRightRadius: 22, borderBottomRightRadius: 28, borderBottomLeftRadius: 24 },
} satisfies Record<string, ViewStyle>;

export const hardShadow = (color: string, offset = 4): ViewStyle => ({
  boxShadow: `${offset}px ${offset}px 0px ${color}`,
});

export const tagColor = (color: string | undefined, dark: boolean) => {
  const pair = TAG_COLORS[color ?? 'blue'] ?? TAG_COLORS.blue;
  return dark ? pair[1] : pair[0];
};

/** Paper by day, Night notebook when the phone is in dark mode. */
export function useSketchTheme() {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';
  return { c: dark ? NIGHT : PAPER, dark };
}

/** Builds a StyleSheet from the current palette and rebuilds it only when the mode changes. */
export function useThemedStyles<T extends Record<string, ViewStyle | TextStyle | ImageStyle>>(factory: (c: Palette, dark: boolean) => T) {
  const { c, dark } = useSketchTheme();
  return useMemo(() => StyleSheet.create(factory(c, dark)), [c, dark, factory]);
}
