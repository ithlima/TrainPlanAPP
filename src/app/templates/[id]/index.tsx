import { router, useLocalSearchParams } from 'expo-router';

import { useAppServices } from '@/bootstrap';
import { TemplateDetailScreen } from '@/features';

export default function TemplateDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const templateId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  const { workoutSessionService } = useAppServices();

  return (
    <TemplateDetailScreen
      templateId={templateId}
      onBack={() => router.back()}
      onEdit={(targetId) => router.push(`/templates/${targetId}/edit`)}
      onDuplicated={(newId) => router.push(`/templates/${newId}`)}
      onStartSession={(targetId) => {
        void workoutSessionService
          .startSessionFromTemplate({ templateId: targetId })
          .then((started) => router.push(`/sessions/${started.session.id}`))
          .catch(() => router.push('/sessions/start'));
      }}
    />
  );
}
