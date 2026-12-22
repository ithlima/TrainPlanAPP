import { router } from 'expo-router';

import { WorkoutsHubScreen } from '@/features';
import { useFocusRefreshTick } from '@/hooks/useFocusRefreshTick';

export default function WorkoutsTabRoute() {
  const refreshTick = useFocusRefreshTick();
  return (
    <WorkoutsHubScreen
      refreshTick={refreshTick}
      onAddFreeWorkout={() =>
        router.push({ pathname: '/sessions/start', params: { flow: 'free' } })
      }
      onAddFromTemplate={() =>
        router.push({ pathname: '/sessions/start', params: { flow: 'template' } })
      }
      onOpenActiveSession={(sessionId) => router.push(`/sessions/${sessionId}`)}
      onCreateTemplate={() => router.push('/templates/create')}
      onOpenTemplatesLibrary={() => router.push('/templates')}
      onOpenTemplateDetail={(templateId) => router.push(`/templates/${templateId}`)}
      onOpenExercises={() => router.push('/exercises')}
      onOpenAnalytics={() => router.push('/analytics')}
    />
  );
}
