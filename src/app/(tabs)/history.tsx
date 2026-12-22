import { router } from 'expo-router';

import { SessionsHistoryScreen } from '@/features';
import { useFocusRefreshTick } from '@/hooks/useFocusRefreshTick';

export default function HistoryTabRoute() {
  const refreshTick = useFocusRefreshTick();
  return (
    <SessionsHistoryScreen
      refreshTick={refreshTick}
      onOpenSession={(sessionId) => router.push(`/sessions/${sessionId}`)}
      onStartWorkout={() => router.push('/sessions/start')}
      onOpenAnalytics={() => router.push('/analytics')}
    />
  );
}
