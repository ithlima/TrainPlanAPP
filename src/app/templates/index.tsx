import { router } from 'expo-router';

import { useAppServices } from '@/bootstrap';
import { TemplatesLibraryScreen } from '@/features';

export default function TemplatesIndexRoute() {
  const { workoutSessionService } = useAppServices();

  return (
    <TemplatesLibraryScreen
      onBack={() => router.back()}
      onCreateTemplate={() => router.push('/templates/create')}
      onOpenTemplate={(id) => router.push(`/templates/${id}`)}
      onEditTemplate={(id) => router.push(`/templates/${id}/edit`)}
      onStartSession={(id) => {
        void workoutSessionService
          .startSessionFromTemplate({ templateId: id })
          .then((started) => router.push(`/sessions/${started.session.id}`))
          .catch(() => router.push('/sessions/start'));
      }}
    />
  );
}
