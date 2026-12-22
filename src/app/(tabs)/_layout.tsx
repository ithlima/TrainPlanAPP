import { Tabs } from 'expo-router';

import { AppIcon, FloatingTabBar } from '@/components';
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
        tabBarInactiveTintColor: colors.textPrimary,
      }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hoje',
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="dumbbell" size={size - 2} color={resolveIconColor(color)} />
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
            <AppIcon name="list" size={size - 2} color={resolveIconColor(color)} />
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
