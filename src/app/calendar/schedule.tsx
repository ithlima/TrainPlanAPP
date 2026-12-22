import { router } from 'expo-router';

import { WeeklyScheduleScreen } from '@/features';

export default function WeeklyScheduleRoute() {
  return <WeeklyScheduleScreen onBack={() => router.back()} />;
}
