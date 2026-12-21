import { router } from 'expo-router';

import { StartWorkoutScreen } from '@/features';

export default function StartWorkoutRoute() {
  return (
    <StartWorkoutScreen
      onBack={() => router.back()}
      onSessionStarted={(id) => router.replace(`/sessions/${id}`)}
      onResumeSession={(id) => router.replace(`/sessions/${id}`)}
      onCreateTemplate={() => router.push('/templates/create')}
    />
  );
}
