import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { useAppServices } from '@/bootstrap';
import type { WorkoutSessionStatus } from '@/domain';
import { ActiveSessionScreen, SessionDetailScreen } from '@/features';
import { colors } from '@/theme';

export default function SessionByIdRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  const { workoutSessionService } = useAppServices();
  const [status, setStatus] = useState<WorkoutSessionStatus | 'MISSING' | null>(null);

  useEffect(() => {
    let active = true;
    workoutSessionService.getSessionView(sessionId).then((loaded) => {
      if (active) {
        setStatus(loaded ? loaded.session.status : 'MISSING');
      }
    });
    return () => {
      active = false;
    };
  }, [workoutSessionService, sessionId]);

  if (status === null) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (status === 'IN_PROGRESS') {
    return (
      <ActiveSessionScreen
        sessionId={sessionId}
        onBack={() => router.back()}
        onCompleted={() => setStatus('COMPLETED')}
        onInterrupted={() => setStatus('INTERRUPTED')}
      />
    );
  }

  return (
    <SessionDetailScreen
      sessionId={sessionId}
      onBack={() => router.back()}
      onTemplateCreated={(templateId) => router.push(`/templates/${templateId}`)}
    />
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
});
