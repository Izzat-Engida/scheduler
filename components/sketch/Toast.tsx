import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TYPE, hardShadow, useSketchTheme } from '@/constants/theme';
import { useUiStore } from '@/store/uiStore';

/** A sticky note at the bottom of the screen: "Added …" or "Deleted …", with Undo for 5 seconds. */
export function ToastHost() {
  const { c } = useSketchTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const toast = useUiStore((s) => s.toast);
  const hide = useUiStore((s) => s.hideToast);
  if (!toast) return null;

  return (
    <Animated.View
      key={toast.key}
      entering={reduce ? undefined : FadeInDown.duration(180)}
      exiting={reduce ? undefined : FadeOutDown.duration(140)}
      style={[styles.wrap, { bottom: insets.bottom + 92 }]}
      pointerEvents="box-none"
    >
      <View style={[styles.note, { backgroundColor: c.postit }, hardShadow(c.dim, 3)]} accessibilityLiveRegion="polite" accessibilityRole="alert">
        <Text style={[TYPE.body, { color: c.ink, flex: 1 }]} numberOfLines={2}>
          {toast.message}
        </Text>
        {toast.actionLabel ? (
          <Pressable
            onPress={() => {
              toast.onAction?.();
              hide(toast.key);
            }}
            accessibilityRole="button"
            hitSlop={10}
            style={styles.action}
          >
            <Text style={[TYPE.heading, { color: c.ballpoint }]}>{toast.actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 3, transform: [{ rotate: '-0.8deg' }] },
  action: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
});
