import { router } from 'expo-router';

import { SettingsScreen } from '@/features';
import { useFocusRefreshTick } from '@/hooks/useFocusRefreshTick';

export default function SettingsTabRoute() {
  const refreshTick = useFocusRefreshTick();
  return (
    <SettingsScreen
      refreshTick={refreshTick}
      onOpenExercises={() => router.push('/exercises')}
      onOpenTemplates={() => router.push('/templates')}
      onOpenWeeklySchedule={() => router.push('/calendar/schedule')}
      onOpenAnalytics={() => router.push('/analytics')}
      onOpenBackup={() => router.push('/backup')}
    />
  );
}
