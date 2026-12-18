import React, { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Kalam_400Regular, Kalam_700Bold } from '@expo-google-fonts/kalam';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getTimeLogs, initDataBase } from '@/database/db';
import { useTaskStore } from '@/store/tasksStore';
import { useFocusStore } from '@/store/focusStore';
import { useCalendarStore } from '@/store/calendarStore';
import { configureNotifications } from '@/services/notifications';
import { useSketchTheme } from '@/constants/theme';
import TaskSheet from '@/components/TaskSheet';
import { ToastHost } from '@/components/sketch/Toast';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { c, dark } = useSketchTheme();
  const ready = useTaskStore((s) => s.ready);
  const [fontsLoaded, fontError] = useFonts({ Kalam_400Regular, Kalam_700Bold, PatrickHand_400Regular });

  useEffect(() => {
    const setup = async () => {
      try {
        await initDataBase();
        // Permission, channel and exact-alarm access must be in place before loadAll() schedules reminders.
        await configureNotifications();
        await useTaskStore.getState().loadAll();
        await useFocusStore.getState().restore();
        await useCalendarStore.getState().restore();
      } catch (error) {
        console.error('[SETUP] Could not load data:', error);
        useTaskStore.setState({ ready: true });
      }
    };
    setup();

    // Refresh once a minute so "Live now" and "missed" stay current, and whenever the app comes back.
    const refresh = () => {
      useTaskStore.getState().refreshTasks();
      useCalendarStore.getState().loadEvents();
    };
    // The widget can start or stop the timer (and log time) while the app is in the background.
    const onActive = async () => {
      refresh();
      await useFocusStore.getState().restore();
      useTaskStore.setState({ timeLogs: await getTimeLogs() });
    };
    const interval = setInterval(refresh, 60000);
    const sub = AppState.addEventListener('change', (state) => state === 'active' && onActive());
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, []);

  const loaded = (fontsLoaded || !!fontError) && ready;
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  if (!loaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: c.paper }}>
          <StatusBar style={dark ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper } }}>
            <Stack.Screen name="(root)" />
            <Stack.Screen name="index" />
          </Stack>
          <TaskSheet />
          <ToastHost />
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
