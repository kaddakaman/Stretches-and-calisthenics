import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';

import { CelebrationOverlay } from '@/components/CelebrationOverlay';
import { ToastHost } from '@/components/ui/ToastHost';
import { colors } from '@/constants/theme';
import { useHydrated } from '@/hooks/useHydrated';
import { useNotificationResponses } from '@/hooks/useNotificationResponses';
import { useNotificationSync } from '@/hooks/useNotificationSync';
import { configureNotifications } from '@/services/notifications';
import { useAppStore } from '@/store/useAppStore';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotifications();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.purple,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.border,
    notification: colors.red,
  },
};

export default function RootLayout() {
  const hydrated = useHydrated();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    useAppStore.getState().compact();
    SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);

  useNotificationSync(hydrated);
  useNotificationResponses(hydrated);

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="exercise/[id]" />
        <Stack.Screen name="posture" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="challenges" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="pick" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
      </Stack>
      {hydrated ? <CelebrationOverlay /> : null}
      <ToastHost />
    </ThemeProvider>
  );
}
