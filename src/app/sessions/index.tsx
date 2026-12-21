import { router } from 'expo-router';

import { SessionsHistoryScreen } from '@/features';

export default function SessionsIndexRoute() {
  return (
    <SessionsHistoryScreen
      onBack={() => router.back()}
      onStartWorkout={() => router.push('/sessions/start')}
      onOpenSession={(id) => router.push(`/sessions/${id}`)}
    />
  );
}
