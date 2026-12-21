import { router } from 'expo-router';

import { ExercisesScreen } from '@/features';

export default function ExercisesRoute() {
  return <ExercisesScreen onBack={() => router.back()} />;
}
