import { router } from 'expo-router';

import { AnalyticsOverviewScreen } from '@/features';

export default function AnalyticsIndexRoute() {
  return (
    <AnalyticsOverviewScreen
      onBack={() => router.back()}
      onOpenExercise={(exerciseId) => router.push(`/analytics/${exerciseId}`)}
    />
  );
}
