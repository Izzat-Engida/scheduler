import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { FONT, hardShadow, useSketchTheme } from '@/constants/theme';

/** The Ticked Clock app icon: a hand-drawn clock whose hands are a red marker tick. */
export function TickedClock({ size, dark = false }: { size: number; dark?: boolean }) {
  const ink = dark ? '#ECE7DC' : '#2B2B2B';
  const face = dark ? '#252A38' : '#FDFBF7';
  const red = dark ? '#FF7A6B' : '#E0453A';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect width={100} height={100} rx={23} fill={dark ? '#4D4626' : '#FFF4A8'} />
      <Path d="M51 15 C 71 14, 86 29, 86 50 C 86 71, 71 86, 50 86 C 29 86, 14 71, 15 49 C 16 30, 30 16, 47 15" fill={face} stroke={ink} strokeWidth={5} strokeLinecap="round" />
      <Path d="M50 22 V28 M78 50 H72 M50 78 V72 M22 50 H28" stroke={ink} strokeWidth={4} strokeLinecap="round" />
      <Path d="M35 51 L46 62 L67 35" fill="none" stroke={red} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** App icon plus the "izzat.time" wordmark, unless compact. */
export default function BrandMark({ compact = false }: { compact?: boolean }) {
  const { c, dark } = useSketchTheme();
  const size = compact ? 42 : 54;
  return (
    <View style={styles.row} accessible accessibilityLabel="izzat.time">
      <View style={[styles.mark, { borderColor: c.ink, borderRadius: size * 0.25 }, hardShadow(c.shadow, 2)]}>
        <TickedClock size={size} dark={dark} />
      </View>
      {!compact && (
        <Text style={{ fontFamily: FONT.head, fontSize: 24, color: c.ink }}>
          izzat<Text style={{ color: c.markerText }}>.time</Text>
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { borderWidth: 2, overflow: 'hidden', transform: [{ rotate: '-3deg' }] },
});
