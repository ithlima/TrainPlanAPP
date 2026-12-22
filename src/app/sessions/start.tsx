import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';

import { useAppServices } from '@/bootstrap';
import { StartWorkoutScreen } from '@/features';

export default function StartWorkoutRoute() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const initialDate = Array.isArray(date) ? date[0] : date;
  const { calendarService } = useAppServices();
  const [suggestedTemplateIds, setSuggestedTemplateIds] = useState<string[]>([]);

  useEffect(() => {
    if (!initialDate) {
      return;
    }
    let active = true;
    calendarService
      .getDayDetail(initialDate)
      .then((detail) => {
        if (active) {
          setSuggestedTemplateIds(detail.plannedWorkouts.map((item) => item.templateId));
        }
      })
      .catch(() => {
        // Sugestões são opcionais; não bloqueiam o registro.
      });
    return () => {
      active = false;
    };
  }, [calendarService, initialDate]);

  return (
    <StartWorkoutScreen
      initialDate={initialDate}
      suggestedTemplateIds={suggestedTemplateIds}
      onBack={() => router.back()}
      onSessionStarted={(id) => router.replace(`/sessions/${id}`)}
      onResumeSession={(id) => router.replace(`/sessions/${id}`)}
      onCreateTemplate={() => router.push('/templates/create')}
    />
  );
}
