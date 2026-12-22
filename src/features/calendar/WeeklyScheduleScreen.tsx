import { useCallback, useEffect, useState, useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppCard, EmptyState, ScreenHeader } from '@/components';
import { WEEKDAY_NAMES_PT_BR, WEEKDAY_ORDER_MON_FIRST, isAppError, moveItem } from '@/domain';
import type { TemplateLibrarySummary, WeeklyScheduleDayView } from '@/domain';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export interface WeeklyScheduleScreenProps {
  readonly onBack?: () => void;
}

export function WeeklyScheduleScreen({ onBack }: WeeklyScheduleScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { calendarService, templateLibraryService } = useAppServices();
  const [days, setDays] = useState<WeeklyScheduleDayView[]>([]);
  const [templates, setTemplates] = useState<TemplateLibrarySummary[]>([]);
  const [pickerDay, setPickerDay] = useState<number | null>(null);
  const [moveScheduleId, setMoveScheduleId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackInfo, setFeedbackInfo] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [scheduleDays, activeTemplates] = await Promise.all([
      calendarService.getWeeklySchedule(),
      templateLibraryService.listTemplates({ status: 'ACTIVE' }),
    ]);
    setDays(scheduleDays);
    setTemplates(activeTemplates);
  }, [calendarService, templateLibraryService]);

  useEffect(() => {
    let active = true;
    Promise.all([
      calendarService.getWeeklySchedule(),
      templateLibraryService.listTemplates({ status: 'ACTIVE' }),
    ])
      .then(([scheduleDays, activeTemplates]) => {
        if (active) {
          setDays(scheduleDays);
          setTemplates(activeTemplates);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedbackError(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar a programação.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, [calendarService, templateLibraryService]);

  const handleAddModel = async (templateId: string) => {
    if (pickerDay === null) {
      return;
    }
    setPickerDay(null);
    setBusy(true);
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      await calendarService.addWeeklyWorkout(pickerDay, templateId);
      await reload();
      setFeedbackInfo('Modelo adicionado à programação semanal.');
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível adicionar o modelo.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSetRest = async (dayOfWeek: number) => {
    setBusy(true);
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      await calendarService.setWeeklyRestDay(dayOfWeek);
      await reload();
      setFeedbackInfo('Dia marcado como descanso na programação semanal.');
    } catch (error) {
      setFeedbackError(isAppError(error) ? error.userMessage : 'Não foi possível marcar descanso.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (scheduleId: string) => {
    setBusy(true);
    setFeedbackError(null);
    try {
      await calendarService.removeWeeklyScheduleEntry(scheduleId);
      await reload();
    } catch (error) {
      setFeedbackError(isAppError(error) ? error.userMessage : 'Não foi possível remover.');
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (targetDayOfWeek: number) => {
    if (!moveScheduleId) {
      return;
    }
    const id = moveScheduleId;
    setMoveScheduleId(null);
    setBusy(true);
    setFeedbackError(null);
    try {
      await calendarService.moveWeeklyScheduleEntry(id, targetDayOfWeek);
      await reload();
      setFeedbackInfo('Programação reorganizada sem alterar sessões antigas.');
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível mover a programação.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReorder = async (day: WeeklyScheduleDayView, fromIndex: number, toIndex: number) => {
    const orderedIds = moveItem(
      day.entries.map((item) => item.schedule.id),
      fromIndex,
      toIndex,
    );
    setBusy(true);
    try {
      await calendarService.reorderWeeklyDayEntries(day.dayOfWeek, orderedIds);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
        <ScreenHeader
          title="Programação semanal"
          subtitle="Associe modelos ou descanso a cada dia da semana. Alterar a agenda nunca modifica sessões antigas."
          onBack={onBack}
        />

        {feedbackError ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {feedbackError}
            </Text>
          </View>
        ) : null}

        {feedbackInfo ? (
          <View style={styles.infoBanner}>
            <Text style={styles.infoText}>{feedbackInfo}</Text>
          </View>
        ) : null}

        {days.map((day) => (
          <AppCard key={day.dayOfWeek}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayTitle}>{day.dayName}</Text>
              {day.isRestDay ? <Text style={styles.restBadge}>Descanso</Text> : null}
            </View>

            {day.entries.length === 0 ? (
              <Text style={styles.emptyText}>Sem programação definida.</Text>
            ) : (
              day.entries.map((entry, index) => (
                <View key={entry.schedule.id} style={styles.entryRow}>
                  <Text style={styles.entryTitle}>
                    {entry.schedule.entryType === 'REST'
                      ? 'Dia de descanso'
                      : `${index + 1}. ${entry.templateTitle ?? 'Modelo'}`}
                  </Text>
                  <View style={styles.entryActions}>
                    {entry.schedule.entryType === 'WORKOUT' && day.entries.length > 1 ? (
                      <>
                        <AppButton
                          label="↑"
                          accessibilityLabel={`Subir em ${day.dayName}`}
                          variant="secondary"
                          compact
                          disabled={busy || index === 0}
                          onPress={() => {
                            void handleReorder(day, index, index - 1);
                          }}
                        />
                        <AppButton
                          label="↓"
                          accessibilityLabel={`Descer em ${day.dayName}`}
                          variant="secondary"
                          compact
                          disabled={busy || index === day.entries.length - 1}
                          onPress={() => {
                            void handleReorder(day, index, index + 1);
                          }}
                        />
                      </>
                    ) : null}
                    <AppButton
                      label="Mover dia"
                      accessibilityLabel={`Mover item de ${day.dayName}`}
                      variant="secondary"
                      compact
                      disabled={busy}
                      onPress={() => setMoveScheduleId(entry.schedule.id)}
                    />
                    <AppButton
                      label="Remover"
                      accessibilityLabel={`Remover item de ${day.dayName}`}
                      variant="danger"
                      compact
                      disabled={busy}
                      onPress={() => {
                        void handleRemove(entry.schedule.id);
                      }}
                    />
                  </View>
                </View>
              ))
            )}

            <View style={styles.dayActions}>
              <AppButton
                label="+ Adicionar modelo"
                accessibilityLabel={`Adicionar modelo em ${day.dayName}`}
                variant="secondary"
                compact
                disabled={busy}
                onPress={() => setPickerDay(day.dayOfWeek)}
              />
              <AppButton
                label="Marcar descanso"
                accessibilityLabel={`Marcar descanso em ${day.dayName}`}
                variant="ghost"
                compact
                disabled={busy}
                onPress={() => {
                  void handleSetRest(day.dayOfWeek);
                }}
              />
            </View>
          </AppCard>
        ))}
      </ScrollView>

      <Modal
        visible={pickerDay !== null}
        animationType="slide"
        onRequestClose={() => setPickerDay(null)}
      >
        <SafeAreaView style={styles.safeArea}>
          <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
            <ScreenHeader
              title={
                pickerDay !== null
                  ? `Selecionar modelo — ${WEEKDAY_NAMES_PT_BR[pickerDay] ?? ''}`
                  : 'Selecionar modelo'
              }
              onBack={() => setPickerDay(null)}
              backLabel="Cancelar"
            />
            {templates.length === 0 ? (
              <EmptyState
                title="Nenhum modelo ativo"
                description="Crie um modelo de treino ativo antes de programá-lo na semana."
              />
            ) : (
              templates.map((item) => (
                <Pressable
                  key={item.template.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Programar ${item.template.title}`}
                  onPress={() => {
                    void handleAddModel(item.template.id);
                  }}
                  style={styles.modalItem}
                >
                  <Text style={styles.modalItemTitle}>{item.template.title}</Text>
                  <Text style={styles.modalItemMeta}>
                    {`${item.exerciseCount} exercício(s) · ${item.totalPlannedSets} série(s)`}
                  </Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <Modal
        visible={moveScheduleId !== null}
        animationType="slide"
        onRequestClose={() => setMoveScheduleId(null)}
      >
        <SafeAreaView style={styles.safeArea}>
          <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
            <ScreenHeader
              title="Mover para qual dia?"
              onBack={() => setMoveScheduleId(null)}
              backLabel="Cancelar"
            />
            {WEEKDAY_ORDER_MON_FIRST.map((dayIndex) => (
              <AppButton
                key={dayIndex}
                label={WEEKDAY_NAMES_PT_BR[dayIndex] ?? ''}
                variant="secondary"
                onPress={() => {
                  void handleMove(dayIndex);
                }}
                fullWidth
              />
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: spacing.md,
      gap: spacing.md,
      paddingBottom: spacing.xl,
    },
    dayHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    dayTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
      textTransform: 'uppercase',
    },
    restBadge: {
      backgroundColor: colors.warningSurface,
      color: colors.warning,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.full,
      fontSize: typography.captionSize - 1,
      fontWeight: '700',
      overflow: 'hidden',
    },
    emptyText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    entryRow: {
      backgroundColor: colors.inputBackground,
      borderColor: colors.surfaceBorder,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 2,
      gap: spacing.xs,
    },
    entryTitle: {
      color: colors.textPrimary,
      fontSize: typography.captionSize + 1,
      fontWeight: '700',
    },
    entryActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    dayActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    modalItem: {
      backgroundColor: colors.surface,
      borderColor: colors.surfaceBorder,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.md,
      gap: spacing.xs,
    },
    modalItemTitle: {
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    modalItemMeta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    errorBanner: {
      backgroundColor: colors.dangerSurface,
      borderColor: colors.danger,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 4,
    },
    errorText: {
      color: colors.danger,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    infoBanner: {
      backgroundColor: colors.successSurface,
      borderColor: colors.success,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 4,
    },
    infoText: {
      color: colors.success,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
  });
}
