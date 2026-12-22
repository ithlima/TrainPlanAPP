import { Tabs } from 'expo-router';

import { AppIcon } from '@/components';
import { useThemeColors } from '@/theme';

function resolveIconColor(color: unknown): string | undefined {
  return typeof color === 'string' ? color : undefined;
}

export default function TabsLayout() {
  const colors = useThemeColors();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.surfaceBorder,
          borderTopWidth: 1,
          minHeight: 62,
          paddingBottom: 6,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Início',
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="home" size={size - 2} color={resolveIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendário',
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="calendar" size={size - 2} color={resolveIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="workouts"
        options={{
          title: 'Treinos',
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="dumbbell" size={size - 2} color={resolveIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Histórico',
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="history" size={size - 2} color={resolveIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="settings" size={size - 2} color={resolveIconColor(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
