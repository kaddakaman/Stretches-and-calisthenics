import { Redirect, Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/ui/Icon';
import { colors, TAB_BAR_HEIGHT } from '@/constants/theme';
import { useHydrated } from '@/hooks/useHydrated';
import { useAppStore } from '@/store/useAppStore';

const TAB_ICON: Record<string, [IconName, IconName]> = {
  index: ['fire', 'fire'],
  library: ['book-open-variant', 'book-open-variant'],
  progress: ['chart-bar', 'chart-bar'],
  settings: ['tune-variant', 'tune-variant'],
};

export default function TabLayout() {
  const hydrated = useHydrated();
  const hasOnboarded = useAppStore((s) => s.hasOnboarded);
  const insets = useSafeAreaInsets();

  if (!hydrated) return null;
  if (!hasOnboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textDim,
        tabBarLabelStyle: styles.label,
        tabBarStyle: [
          styles.bar,
          { height: TAB_BAR_HEIGHT + insets.bottom, paddingBottom: Math.max(insets.bottom, 8) },
        ],
        sceneStyle: { backgroundColor: colors.bg },
        tabBarIcon: ({ focused, size }) => {
          const [on, off] = TAB_ICON[route.name] ?? ['circle', 'circle-outline'];
          return <Icon name={focused ? on : off} size={size - 2} color={focused ? colors.purpleBright : colors.textDim} />;
        },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="library" options={{ title: 'Library' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
      <Tabs.Screen name="settings" options={{ title: 'Reminders' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: '#0F0D15',
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
  },
  label: { fontSize: 11, fontWeight: '700' },
});
