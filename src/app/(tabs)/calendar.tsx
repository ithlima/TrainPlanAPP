import { router } from 'expo-router';

import { CalendarScreen } from '@/features';
import { useFocusRefreshTick } from '@/hooks/useFocusRefreshTick';

export default function CalendarTabRoute() {
  const refreshTick = useFocusRefreshTick();
  return (
    <CalendarScreen
      refreshTick={refreshTick}
      onOpenWeeklySchedule={() => router.push('/calendar/schedule')}
      onAddFreeWorkout={(date) =>
        router.push({ pathname: '/sessions/start', params: { date, flow: 'free' } })
      }
      onAddWorkout={(date, suggestedIds) =>
        router.push({
          pathname: '/sessions/start',
          params: {
            date,
            flow: 'template',
            ...(suggestedIds.length > 0 ? { suggestedTemplateIds: suggestedIds.join(',') } : {}),
          },
        })
      }
      onStartTemplateWorkout={(date, templateId) =>
        router.push({
          pathname: '/sessions/start',
          params: { date, flow: 'template', suggestedTemplateIds: templateId },
        })
      }
      onOpenSession={(sessionId) => router.push(`/sessions/${sessionId}`)}
    />
  );
}
