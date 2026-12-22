import { router } from 'expo-router';

import { SettingsScreen } from '@/features';

export default function SettingsTabRoute() {
  return (
    <SettingsScreen
      onOpenExercises={() => router.push('/exercises')}
      onOpenTemplates={() => router.push('/templates')}
      onOpenWeeklySchedule={() => router.push('/calendar/schedule')}
      onOpenAnalytics={() => router.push('/analytics')}
      onOpenBackup={() => router.push('/backup')}
    />
  );
}
