import { router } from 'expo-router';

import { SessionsHistoryScreen } from '@/features';

export default function HistoryTabRoute() {
  return (
    <SessionsHistoryScreen
      onOpenSession={(sessionId) => router.push(`/sessions/${sessionId}`)}
      onStartWorkout={() => router.push('/sessions/start')}
      onOpenAnalytics={() => router.push('/analytics')}
    />
  );
}
