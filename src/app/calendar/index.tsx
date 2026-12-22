import { router } from 'expo-router';

import { useAppServices } from '@/bootstrap';
import { CalendarScreen } from '@/features';

export default function CalendarIndexRoute() {
  const { workoutSessionService } = useAppServices();

  return (
    <CalendarScreen
      onBack={() => router.back()}
      onOpenWeeklySchedule={() => router.push('/calendar/schedule')}
      onAddFreeWorkout={(date) => {
        void workoutSessionService
          .startFreeSession({ sessionDate: date })
          .then((started) => router.push(`/sessions/${started.session.id}`))
          .catch(() => router.push({ pathname: '/sessions/start', params: { date } }));
      }}
      onAddWorkout={(date) => router.push({ pathname: '/sessions/start', params: { date } })}
      onStartTemplateWorkout={(date, templateId) => {
        void workoutSessionService
          .startSessionFromTemplate({ templateId, sessionDate: date })
          .then((started) => router.push(`/sessions/${started.session.id}`))
          .catch(() => router.push({ pathname: '/sessions/start', params: { date } }));
      }}
      onOpenSession={(sessionId) => router.push(`/sessions/${sessionId}`)}
    />
  );
}
