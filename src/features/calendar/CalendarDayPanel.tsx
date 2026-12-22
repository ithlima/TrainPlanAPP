import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton, AppCard, SetTokens } from '@/components';
import { formatLoadValue, formatWeekdayWithDatePtBr } from '@/domain';
import type { CalendarDayDetailView, SessionExecutionView } from '@/domain';
import { fonts, hairline, radii, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export interface CalendarDayPanelProps {
  readonly detail: CalendarDayDetailView;
  readonly busy: boolean;
  readonly onAddFreeWorkout: (date: string) => void;
  readonly onAddWorkout: (date: string, suggestedTemplateIds: readonly string[]) => void;
  readonly onStartTemplateWorkout: (date: string, templateId: string) => void;
  readonly onToggleRestDay: (date: string, currentlyOverrideRest: boolean) => void;
  readonly onOpenSession: (sessionId: string) => void;
}

function renderSessionDetails(
  sessionView: SessionExecutionView,
  badgeLabel: string,
  badgeColor: 'success' | 'warning' | 'primary',
  onOpenSession: (sessionId: string) => void,
  styles: ReturnType<typeof createStyles>,
) {
  return (
    <View key={sessionView.session.id} style={styles.sessionBox}>
      <View style={styles.sessionHeader}>
        <Text style={styles.sessionTitle}>{sessionView.session.workoutTitleSnapshot}</Text>
        <Text
          style={[
            styles.badge,
            badgeColor === 'success'
              ? styles.badgeSuccess
              : badgeColor === 'warning'
                ? styles.badgeWarning
                : styles.badgePrimary,
          ]}
        >
          {badgeLabel}
        </Text>
      </View>

      <Text style={styles.meta}>
        {`Horário: ${sessionView.session.localStartTime} · ${sessionView.completedSetsCount}/${sessionView.totalSetsCount} séries concluídas`}
      </Text>

      {sessionView.exercises.map((entry, exIndex) => (
        <View key={entry.exercise.id} style={styles.exerciseBlock}>
          <Text style={styles.exerciseName}>
            {`${exIndex + 1}. ${entry.exercise.exerciseNameSnapshot}`}
          </Text>
          <SetTokens
            sets={entry.sets
              .filter(
                (sv) =>
                  sv.set.completionStatus === 'COMPLETED' &&
                  sv.set.executedLoad !== null &&
                  sv.set.executedReps !== null,
              )
              .map((sv) => ({
                reps: sv.set.executedReps ?? 0,
                load: sv.set.executedLoad ?? 0,
                unit: sv.set.loadUnit,
              }))}
          />
          {entry.sets.map((setView, setIndex) => {
            const { set } = setView;
            const summary =
              set.completionStatus === 'COMPLETED' &&
              set.executedLoad !== null &&
              set.executedReps !== null
                ? `${formatLoadValue(set.executedLoad, set.loadUnit)} × ${set.executedReps} reps`
                : set.plannedLoad !== null && set.plannedReps !== null
                  ? `Planejado: ${formatLoadValue(set.plannedLoad, set.loadUnit)} × ${set.plannedReps} (${set.completionStatus})`
                  : set.completionStatus;
            return (
              <Text key={set.id} style={styles.setLine}>
                {`Série ${setIndex + 1}: ${summary}`}
              </Text>
            );
          })}
        </View>
      ))}

      <AppButton
        label="Abrir detalhes"
        accessibilityLabel={`Abrir detalhes de ${sessionView.session.workoutTitleSnapshot}`}
        variant="secondary"
        compact
        onPress={() => onOpenSession(sessionView.session.id)}
      />
    </View>
  );
}

export function CalendarDayPanel({
  detail,
  busy,
  onAddFreeWorkout,
  onAddWorkout,
  onStartTemplateWorkout,
  onToggleRestDay,
  onOpenSession,
}: CalendarDayPanelProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const suggestedTemplateIds = detail.plannedWorkouts.map((item) => item.templateId);
  const hasRestOverride = detail.restDayOverrideId !== null;

  return (
    <AppCard highlighted>
      <View style={styles.header}>
        <Text style={styles.dateTitle}>{formatWeekdayWithDatePtBr(detail.date)}</Text>
        {detail.isRestDay ? (
          <Text style={[styles.badge, styles.badgeWarning]}>Descanso</Text>
        ) : null}
      </View>

      {detail.hasRestDayOverlap ? (
        <View style={styles.overlapBanner}>
          <Text style={styles.overlapText}>
            Treino concluído em um dia marcado como descanso. O registro realizado foi preservado.
          </Text>
        </View>
      ) : null}

      <View style={styles.actionsColumn}>
        <AppButton
          label="Adicionar novo treino"
          variant="secondary"
          disabled={busy}
          onPress={() => onAddFreeWorkout(detail.date)}
          fullWidth
        />
        <AppButton
          label="Adicionar treino"
          disabled={busy}
          onPress={() => onAddWorkout(detail.date, suggestedTemplateIds)}
          fullWidth
        />
        <AppButton
          label={hasRestOverride ? 'Remover dia de descanso' : 'Marcar dia de descanso'}
          variant="ghost"
          compact
          disabled={busy}
          onPress={() => onToggleRestDay(detail.date, hasRestOverride)}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Modelos planejados</Text>
        {detail.plannedWorkouts.length === 0 ? (
          <Text style={styles.emptyLine}>
            {detail.isRestDay
              ? 'Dia planejado para descanso.'
              : 'Nenhum modelo programado para esta data.'}
          </Text>
        ) : (
          detail.plannedWorkouts.map((item) => (
            <View key={item.entryId} style={styles.plannedRow}>
              <View style={styles.plannedInfo}>
                <Text style={styles.plannedTitle}>{item.templateTitle}</Text>
                <Text style={styles.meta}>
                  {item.source === 'WEEKLY_SCHEDULE'
                    ? 'Programação semanal (sugestão)'
                    : 'Agendamento nesta data'}
                </Text>
              </View>
              <AppButton
                label="Iniciar"
                accessibilityLabel={`Iniciar ${item.templateTitle}`}
                variant="primary"
                compact
                disabled={busy}
                onPress={() => onStartTemplateWorkout(detail.date, item.templateId)}
              />
            </View>
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {`Sessões concluídas (${detail.completedSessions.length})`}
        </Text>
        {detail.completedSessions.length === 0 ? (
          <Text style={styles.emptyLine}>Nenhuma sessão concluída nesta data.</Text>
        ) : (
          detail.completedSessions.map((sessionView) =>
            renderSessionDetails(sessionView, 'Concluído', 'success', onOpenSession, styles),
          )
        )}
      </View>

      {detail.interruptedSessions.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {`Sessões interrompidas (${detail.interruptedSessions.length})`}
          </Text>
          {detail.interruptedSessions.map((sessionView) =>
            renderSessionDetails(sessionView, 'Interrompido', 'warning', onOpenSession, styles),
          )}
        </View>
      ) : null}

      {detail.inProgressSessions.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {`Em andamento (${detail.inProgressSessions.length})`}
          </Text>
          {detail.inProgressSessions.map((sessionView) =>
            renderSessionDetails(sessionView, 'Em andamento', 'primary', onOpenSession, styles),
          )}
        </View>
      ) : null}
    </AppCard>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    dateTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 24,
      lineHeight: 28,
      textTransform: 'uppercase',
    },
    actionsColumn: {
      gap: spacing.xs + 2,
    },
    overlapBanner: {
      backgroundColor: colors.warningSurface,
      borderColor: colors.warning,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm,
    },
    overlapText: {
      color: colors.warning,
      fontSize: typography.captionSize - 1,
      fontWeight: '600',
    },
    section: {
      gap: spacing.xs + 2,
      marginTop: spacing.xs,
      borderTopWidth: hairline,
      borderTopColor: colors.surfaceBorder,
      paddingTop: spacing.sm,
    },
    sectionTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 18,
      textTransform: 'uppercase',
    },
    emptyLine: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    plannedRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.inputBackground,
      borderColor: colors.surfaceBorder,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 2,
    },
    plannedInfo: {
      flex: 1,
      gap: 2,
    },
    plannedTitle: {
      color: colors.textPrimary,
      fontSize: typography.captionSize + 1,
      fontWeight: '700',
    },
    sessionBox: {
      backgroundColor: colors.inputBackground,
      borderColor: colors.surfaceBorder,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 2,
      gap: spacing.xs + 2,
    },
    sessionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    sessionTitle: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    exerciseBlock: {
      gap: 2,
    },
    exerciseName: {
      color: colors.textPrimary,
      fontSize: typography.captionSize,
      fontWeight: '700',
    },
    setLine: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
    },
    meta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
    },
    badge: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.full,
      fontSize: typography.captionSize - 2,
      fontWeight: '700',
      overflow: 'hidden',
    },
    badgeSuccess: {
      backgroundColor: colors.successSurface,
      color: colors.success,
    },
    badgeWarning: {
      backgroundColor: colors.warningSurface,
      color: colors.warning,
    },
    badgePrimary: {
      backgroundColor: colors.accentSoft,
      color: colors.primary,
    },
  });
}
