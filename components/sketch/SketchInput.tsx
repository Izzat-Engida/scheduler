import React, { forwardRef, useEffect } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { FONT, TYPE, useSketchTheme } from '@/constants/theme';

type Props = TextInputProps & {
  label: string;
  error?: string | null;
  /** Bump this number to jiggle the field once, e.g. on a failed save. */
  shake?: number;
  hint?: React.ReactNode;
  big?: boolean;
};

/** A line you write on, with the label always above it and any error right below. */
export const SketchInput = forwardRef<React.ComponentRef<typeof TextInput>, Props>(function SketchInput({ label, error, shake = 0, hint, big, style, ...rest }, ref) {
  const { c } = useSketchTheme();
  const reduce = useReducedMotion();
  const [focused, setFocused] = React.useState(false);
  const rot = useSharedValue(0);

  useEffect(() => {
    if (!shake || reduce) return;
    rot.set(withSequence(withTiming(-1.5, { duration: 80 }), withTiming(1.5, { duration: 80 }), withTiming(-1, { duration: 80 }), withTiming(0, { duration: 80 })));
  }, [shake, reduce, rot]);

  const animated = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.get()}deg` }] }));
  const lineColor = error ? c.marker : focused ? c.ballpoint : c.ink;

  return (
    <View style={styles.wrap}>
      <Text style={[TYPE.label, { color: c.inkFaded }]}>{label}</Text>
      <Animated.View style={animated}>
        <TextInput
          ref={ref}
          placeholderTextColor={c.inkFaded}
          accessibilityLabel={label}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[
            styles.input,
            { color: c.ink, borderBottomColor: lineColor, fontFamily: big ? FONT.head : FONT.body, fontSize: big ? 22 : 18, borderBottomWidth: focused || error ? 2.5 : 2 },
            rest.multiline && { minHeight: 72, textAlignVertical: 'top' },
            style,
          ]}
        />
      </Animated.View>
      {error ? <Text style={[TYPE.small, { color: c.markerText }]}>{error}</Text> : hint}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 2 },
  input: { minHeight: 48, paddingVertical: 8, paddingHorizontal: 2, borderBottomLeftRadius: 8, borderBottomRightRadius: 3 },
});
