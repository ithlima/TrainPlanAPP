import { router, useLocalSearchParams } from 'expo-router';

import { ExerciseAnalyticsScreen } from '@/features';

export default function ExerciseAnalyticsRoute() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  return <ExerciseAnalyticsScreen exerciseId={exerciseId ?? ''} onBack={() => router.back()} />;
}
