import { router } from 'expo-router';

import { DashboardScreen } from '@/features';
import { useFocusRefreshTick } from '@/hooks/useFocusRefreshTick';

export default function HomeTabRoute() {
  const refreshTick = useFocusRefreshTick();
  return (
    <DashboardScreen
      refreshTick={refreshTick}
      onOpenCalendar={() => router.navigate('/calendar')}
      onOpenStartWorkout={(options) => {
        if (options?.date || options?.templateId) {
          router.push({
            pathname: '/sessions/start',
            params: {
              ...(options.date ? { date: options.date } : {}),
              ...(options.templateId ? { suggestedTemplateIds: options.templateId } : {}),
            },
          });
        } else {
          router.push('/sessions/start');
        }
      }}
      onOpenActiveSession={(sessionId) => router.push(`/sessions/${sessionId}`)}
      onOpenSessionDetail={(sessionId) => router.push(`/sessions/${sessionId}`)}
      onOpenHistory={() => router.navigate('/history')}
      onOpenAnalytics={() => router.push('/analytics')}
      onOpenSettings={() => router.navigate('/settings')}
    />
  );
}
