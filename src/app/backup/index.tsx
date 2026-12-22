import { router } from 'expo-router';

import { BackupScreen } from '@/features';

export default function BackupRoute() {
  return <BackupScreen onBack={() => router.back()} />;
}
