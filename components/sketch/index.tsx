import React, { useEffect } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Path, Rect } from 'react-native-svg';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SHAPE, TYPE, hardShadow, useSketchTheme } from '@/constants/theme';
import { Doodle, DoodleName } from './Doodle';

export * from './Doodle';

/* ---------------- text ---------------- */

type Variant = keyof typeof TYPE;
type ToneKey = 'ink' | 'faded' | 'marker' | 'ballpoint' | 'onBallpoint';

export function T({ v = 'body', tone = 'ink', style, ...rest }: TextProps & { v?: Variant; tone?: ToneKey; style?: StyleProp<TextStyle> }) {
  const { c } = useSketchTheme();
  const color: Record<ToneKey, string> = { ink: c.ink, faded: c.inkFaded, marker: c.markerText, ballpoint: c.ballpoint, onBallpoint: c.onBallpoint };
  return <Text maxFontSizeMultiplier={1.6} {...rest} style={[TYPE[v], { color: color[tone] }, style]} />;
}

/* ---------------- surfaces ---------------- */

/** Dotted notebook page behind a screen. */
export function PaperDots() {
  const { c } = useSketchTheme();
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id="dots" width={20} height={20} patternUnits="userSpaceOnUse">
          <Circle cx={2} cy={2} r={1.1} fill={c.dots} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#dots)" />
    </Svg>
  );
}

/** Full-screen paper with the top safe-area inset applied. */
export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useSketchTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[{ flex: 1, backgroundColor: c.paper, paddingTop: insets.top + 12 }, style]}>
      <PaperDots />
      {children}
    </View>
  );
}

export function Card({ children, style, tilt = 0, raised = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tilt?: number; raised?: boolean }) {
  const { c } = useSketchTheme();
  return (
    <View
      style={[
        { backgroundColor: c.card, borderWidth: 2, borderColor: c.ink, paddingHorizontal: 14, paddingVertical: 10 },
        SHAPE.card,
        raised && hardShadow(c.shadow, 3),
        tilt ? { transform: [{ rotate: `${tilt}deg` }] } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function StickyNote({ children, style, tilt = -1.2 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tilt?: number }) {
  const { c } = useSketchTheme();
  return (
    <View style={[{ backgroundColor: c.postit, padding: 16, paddingTop: 20, borderRadius: 3, transform: [{ rotate: `${tilt}deg` }] }, hardShadow(c.dim, 4), style]}>
      <View style={[styles.tape, { backgroundColor: c.tape }]} />
      {children}
    </View>
  );
}

/* ---------------- controls ---------------- */

type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'plain' | 'danger';
  icon?: DoodleName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  accessibilityHint?: string;
};

/** Presses down into its own shadow, like pushing a card flat onto the page. */
export function SketchButton({ label, onPress, kind = 'plain', icon, disabled, style, compact, accessibilityHint }: ButtonProps) {
  const { c } = useSketchTheme();
  const bg = kind === 'primary' ? c.ballpoint : c.card;
  const fg = kind === 'primary' ? c.onBallpoint : kind === 'danger' ? c.markerText : c.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.button,
        SHAPE.button,
        { backgroundColor: bg, borderColor: kind === 'danger' ? c.marker : c.ink, minHeight: compact ? 44 : 52, opacity: disabled ? 0.45 : 1 },
        pressed && !disabled ? { transform: [{ translateX: 4 }, { translateY: 4 }] } : hardShadow(c.shadow, 4),
        style,
      ]}
    >
      <Text style={[TYPE.heading, { color: fg, fontSize: compact ? 16 : 18 }]}>{label}</Text>
      {icon ? <Doodle name={icon} color={fg} size={22} /> : null}
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, size = 24 }: { icon: DoodleName; label: string; onPress: () => void; size?: number }) {
  const { c } = useSketchTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={10} style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }]}>
      <Doodle name={icon} color={c.ink} size={size} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, color, icon }: { label: string; selected?: boolean; onPress: () => void; color?: string; icon?: DoodleName }) {
  const { c } = useSketchTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        SHAPE.pill,
        { borderColor: c.ink, backgroundColor: selected ? c.postit : c.card },
        selected && hardShadow(c.shadow, 2),
        pressed && { opacity: 0.7 },
      ]}
    >
      {color ? <View style={[styles.chipDot, { backgroundColor: color }]} /> : null}
      {icon ? <Doodle name={icon} color={c.ink} size={16} /> : null}
      <Text style={[TYPE.body, { color: c.ink, fontSize: 16 }]}>{label}</Text>
    </Pressable>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** A drawn box; ticking it draws a red marker tick over 250 ms and gives a light buzz. */
export function Checkbox({ checked, onToggle, label, size = 26 }: { checked: boolean; onToggle: () => void; label: string; size?: number }) {
  const { c } = useSketchTheme();
  const reduce = useReducedMotion();
  const progress = useSharedValue(checked ? 1 : 0);
  useEffect(() => {
    progress.set(reduce ? (checked ? 1 : 0) : withTiming(checked ? 1 : 0, { duration: checked ? 250 : 120 }));
  }, [checked, reduce, progress]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: 34 * (1 - progress.get()) }));

  return (
    <Pressable
      onPress={() => {
        if (!checked) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onToggle();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      hitSlop={12}
      style={{ width: size + 10, height: size + 10, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={[{ width: size, height: size, borderWidth: 2, borderColor: c.ink, backgroundColor: c.card }, styles.box]} />
      <Svg width={size + 10} height={size + 6} viewBox="0 0 24 22" style={{ position: 'absolute', top: -4, left: 2 }} pointerEvents="none">
        <AnimatedPath d="M3 12 L8.5 17.5 L21 2.5" fill="none" stroke={c.marker} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={34} animatedProps={animatedProps} />
      </Svg>
    </Pressable>
  );
}

/* ---------------- progress ---------------- */

/** A drawn bar filled with ballpoint hatching. `value` is 0 to 1. */
export function HatchBar({ value, height = 14 }: { value: number; height?: number }) {
  const { c } = useSketchTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={[{ height, borderWidth: 2, borderColor: c.ink, backgroundColor: c.card, overflow: 'hidden' }, SHAPE.small]}
    >
      <View style={{ width: `${pct * 100}%`, height: '100%', borderRightWidth: pct > 0 && pct < 1 ? 2 : 0, borderColor: c.ink }}>
        <Svg width="100%" height="100%">
          <Defs>
            <Pattern id="hatch" width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <Line x1={0} y1={0} x2={0} y2={6} stroke={c.ballpoint} strokeWidth={3} />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#hatch)" />
        </Svg>
      </View>
    </View>
  );
}

/** A small label followed by a dashed rule, used above each group of tasks. */
export function SectionLabel({ children, right }: { children: string; right?: React.ReactNode }) {
  const { c } = useSketchTheme();
  return (
    <View style={styles.sectionLabel} accessibilityRole="header">
      <Text style={[TYPE.label, { color: c.inkFaded }]}>{children}</Text>
      <View style={[styles.dashed, { borderColor: c.inkFaded }]} />
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  tape: { position: 'absolute', top: -9, alignSelf: 'center', width: 64, height: 18, transform: [{ rotate: '-3deg' }] },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 2, paddingHorizontal: 18 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 2, paddingHorizontal: 14, minHeight: 44 },
  chipDot: { width: 10, height: 10, borderRadius: 5 },
  box: { borderTopLeftRadius: 4, borderTopRightRadius: 7, borderBottomRightRadius: 3, borderBottomLeftRadius: 6 },
  sectionLabel: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18, marginBottom: 8 },
  dashed: { flex: 1, borderTopWidth: 1.5, borderStyle: 'dashed', opacity: 0.5 },
});
