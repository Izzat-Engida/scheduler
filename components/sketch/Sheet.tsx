import React, { useEffect, useState } from 'react';
import { Keyboard, Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSketchTheme } from '@/constants/theme';
import { PaperDots } from './index';

type Props = {
  visible: boolean;
  /** Called on backdrop tap, Android back, or dragging the sheet down. */
  onRequestClose: () => void;
  header: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  overlay?: React.ReactNode;
};

/** Bottom sheet that fits its content up to 90% of the screen and springs up from the bottom. */
export function Sheet({ visible, onRequestClose, header, children, footer, overlay }: Props) {
  const { c } = useSketchTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [rootHeight, setRootHeight] = useState(height);
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);
  const y = useSharedValue(height);
  const fade = useSharedValue(0);

  // Mount as soon as it should show; unmount only after the closing animation ends.
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      fade.set(withTiming(1, { duration: reduce ? 0 : 180 }));
      y.set(reduce ? 0 : withSpring(0, { damping: 18, stiffness: 180 }));
    } else {
      fade.set(withTiming(0, { duration: reduce ? 0 : 160 }));
      y.set(
        withTiming(height, { duration: reduce ? 0 : 200 }, (finished) => {
          if (finished) runOnJS(setMounted)(false);
        })
      );
    }
  }, [visible, reduce, height, y, fade]);

  // Track where the keyboard's top edge is, so the sheet can sit just above it.
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (e) => setKeyboardTop(e.endCoordinates.screenY));
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardTop(null));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Only lift by the part the keyboard really covers. If Android already shrank the window, this is 0,
  // which is what stopped the sheet from being pushed up twice.
  const covered = keyboardTop === null ? 0 : Math.max(0, rootHeight - keyboardTop);

  const drag = Gesture.Pan()
    .onUpdate((e) => {
      y.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) runOnJS(onRequestClose)();
      else y.set(withSpring(0, { damping: 18, stiffness: 220 }));
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: fade.get() }));

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onRequestClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={{ flex: 1 }} onLayout={(e) => setRootHeight(e.nativeEvent.layout.height)}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.dim }, backdropStyle]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={onRequestClose} accessibilityLabel="Close" accessibilityRole="button" />
          </Animated.View>
          <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: covered }} pointerEvents="box-none">
            <Animated.View
              style={[
                styles.sheet,
                { backgroundColor: c.paper, borderColor: c.ink, maxHeight: Math.min(rootHeight * 0.9, rootHeight - covered - insets.top - 12), paddingBottom: covered ? 12 : Math.max(insets.bottom, 12) },
                sheetStyle,
              ]}
            >
              <PaperDots />
              <GestureDetector gesture={drag}>
                <View style={styles.dragZone}>
                  <View style={[styles.grab, { backgroundColor: c.ink }]} />
                  {header}
                </View>
              </GestureDetector>
              <View style={{ flexShrink: 1 }}>{children}</View>
              {footer ? <View style={styles.footer}>{footer}</View> : null}
              {overlay}
            </Animated.View>
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 34,
    overflow: 'hidden',
  },
  dragZone: { paddingTop: 10, paddingHorizontal: 20 },
  grab: { width: 44, height: 5, borderRadius: 3, alignSelf: 'center', opacity: 0.45, marginBottom: 6 },
  footer: { paddingHorizontal: 20, paddingTop: 10 },
});
