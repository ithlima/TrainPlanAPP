import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatWeekdayWithDatePtBr, getDayOfWeekCivil, parseCivilDateParts } from '@/domain';
import { radii, spacing, touchTargets, typography, useThemeColors } from '@/theme';

import { AppIcon } from './AppIcon';

export type WeekStripDayState = 'done' | 'planned' | 'rest' | 'mixed';

export interface WeekStripDay {
  readonly date: string;
  readonly state: WeekStripDayState;
}

export interface WeekStripProps {
  readonly days: readonly WeekStripDay[];
  readonly today: string;
  readonly selectedDate?: string;
  readonly onSelectDate?: (date: string) => void;
}

const SHORT_LABELS: readonly string[] = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const SPOKEN_STATE: Readonly<Record<WeekStripDayState, string>> = {
  done: 'treino concluído',
  planned: 'treino programado',
  mixed: 'planejado e concluído',
  rest: 'descanso',
};

/**
 * Faixa semanal inspirada no design Lovable:
 * disco preenchido para concluído, anel verde para programado e neutro para descanso.
 */
export function WeekStrip({ days, today, selectedDate, onSelectDate }: WeekStripProps) {
  const colors = useThemeColors();

  return (
    <View style={styles.row} accessibilityLabel="Resumo da semana">
      {days.map((day) => {
        const weekday = SHORT_LABELS[getDayOfWeekCivil(day.date)] ?? '';
        const dayNum = parseCivilDateParts(day.date).day;
        const isToday = day.date === today;
        const isSelected = day.date === selectedDate;
        const isDone = day.state === 'done' || day.state === 'mixed';
        const isPlanned = day.state === 'planned' || day.state === 'mixed';

        return (
          <Pressable
            key={day.date}
            accessibilityRole="button"
            accessibilityLabel={`${formatWeekdayWithDatePtBr(day.date)}, ${SPOKEN_STATE[day.state]}${isToday ? ', hoje' : ''}`}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelectDate?.(day.date)}
            style={({ pressed }) => [
              styles.cell,
              isSelected ? { backgroundColor: colors.surfaceElevated } : null,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text
              style={[
                styles.weekday,
                {
                  color: isToday ? colors.textPrimary : colors.textSecondary,
                  fontWeight: isToday ? '700' : '500',
                },
              ]}
            >
              {weekday}
            </Text>
            <View
              style={[
                styles.disc,
                isDone ? { backgroundColor: colors.primary } : null,
                !isDone && isPlanned ? { borderWidth: 2, borderColor: colors.primary } : null,
                isDone && isPlanned ? { borderWidth: 2, borderColor: colors.textPrimary } : null,
              ]}
            >
              {isDone ? (
                <AppIcon name="check" size={16} color={colors.primaryText} />
              ) : (
                <Text
                  style={[
                    styles.dayNumber,
                    {
                      color: isToday || isPlanned ? colors.textPrimary : colors.textSecondary,
                    },
                  ]}
                >
                  {dayNum}
                </Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 2,
  },
  cell: {
    flex: 1,
    minHeight: touchTargets.minSize + 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.control,
  },
  weekday: {
    fontSize: typography.captionSize - 1,
  },
  disc: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumber: {
    fontSize: typography.bodySize + 1,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.72,
  },
});
