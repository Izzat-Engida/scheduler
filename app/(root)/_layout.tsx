import React from 'react';
import { Stack } from 'expo-router';
import { useSketchTheme } from '@/constants/theme';

export default function MainLayout() {
  const { c } = useSketchTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper } }}>
      <Stack.Screen name="(sides)" />
      <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}
