import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT, useSketchTheme } from '@/constants/theme';
import { Doodle, DoodleName, MarkerCircle } from '@/components/sketch';

const ICONS: Record<string, DoodleName> = { home: 'sun', calendar: 'grid', focus: 'bolt', stats: 'chart', past: 'archive' };

/** Kalam labels on paper; the active tab gets a marker circle around it. */
function SketchTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { c } = useSketchTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { backgroundColor: c.paper, borderTopColor: c.ink, paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const label = (descriptors[route.key].options.title ?? route.name) as string;
        const color = focused ? c.ink : c.inkFaded;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            }}
            style={styles.tab}
          >
            <View style={styles.inner}>
              {focused && (
                <View style={styles.circle} pointerEvents="none">
                  <MarkerCircle color={c.marker} width={66} height={54} />
                </View>
              )}
              <Doodle name={ICONS[route.name] ?? 'sun'} color={color} size={22} strokeWidth={focused ? 2.4 : 2} />
              <Text style={{ fontFamily: focused ? FONT.head : FONT.label, fontSize: 13, color }} numberOfLines={1}>
                {label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function AppTabs() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <SketchTabBar {...props} />}>
      <Tabs.Screen name="home" options={{ title: 'Today' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Plan' }} />
      <Tabs.Screen name="focus" options={{ title: 'Focus' }} />
      <Tabs.Screen name="stats" options={{ title: 'Stats' }} />
      <Tabs.Screen name="past" options={{ title: 'Archive' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 2, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 56 },
  inner: { alignItems: 'center', justifyContent: 'center', width: 66, height: 54 },
  circle: { position: 'absolute', top: 0, left: 0 },
});
