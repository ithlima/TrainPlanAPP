import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';

import type { ChartDataPoint } from '@/domain';
import { spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export interface SvgBarChartProps {
  readonly title: string;
  readonly points: readonly ChartDataPoint[];
  readonly unitLabel?: string;
  readonly barColor?: string;
  readonly height?: number;
  readonly width?: number;
  readonly testID?: string;
}

export function SvgBarChart({
  title,
  points,
  unitLabel = '',
  barColor,
  height = 180,
  width = 320,
  testID,
}: SvgBarChartProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const effectiveBarColor = barColor ?? colors.warning;
  const paddingLeft = 48;
  const paddingRight = 14;
  const paddingTop = 16;
  const paddingBottom = 28;
  const plotWidth = Math.max(1, width - paddingLeft - paddingRight);
  const plotHeight = Math.max(1, height - paddingTop - paddingBottom);

  const values = points.map((p) => p.value);
  const maxRaw = values.length > 0 ? Math.max(...values, 1) : 1;
  const totalRaw = Math.round(values.reduce((acc, v) => acc + v, 0) * 100) / 100;
  const avgRaw = points.length > 0 ? Math.round((totalRaw / points.length) * 100) / 100 : 0;

  const slotWidth = points.length > 0 ? plotWidth / points.length : plotWidth;
  const barWidth = Math.max(6, Math.min(32, slotWidth * 0.62));
  const suffix = unitLabel ? ` ${unitLabel}` : '';

  const summaryLabel =
    points.length === 0
      ? `${title}: sem sessões concluídas no período.`
      : `${title}: ${points.length} sessão(ões), total ${totalRaw}${suffix}, média ${avgRaw}${suffix}, pico ${maxRaw}${suffix}.`;

  const xLabelIndices = new Set<number>();
  if (points.length > 0) {
    xLabelIndices.add(0);
    xLabelIndices.add(points.length - 1);
    const step = Math.max(1, Math.floor((points.length - 1) / 3));
    for (let i = step; i < points.length - 1; i += step) {
      xLabelIndices.add(i);
    }
  }

  return (
    <View style={styles.container} testID={testID}>
      <Text style={styles.title}>{title}</Text>

      {points.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Nenhum dado concluído neste período para exibir o gráfico.
          </Text>
        </View>
      ) : (
        <View accessible accessibilityRole="image" accessibilityLabel={summaryLabel}>
          <Svg
            width="100%"
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            testID={testID ? `${testID}-svg` : undefined}
          >
            <G>
              {[0, 0.5, 1].map((ratio) => {
                const y = paddingTop + plotHeight - ratio * plotHeight;
                const labelValue = Math.round(maxRaw * ratio);
                return (
                  <G key={`bar-grid-${ratio}`}>
                    <Line
                      x1={paddingLeft}
                      y1={y}
                      x2={width - paddingRight}
                      y2={y}
                      stroke={colors.surfaceBorder}
                      strokeWidth={1}
                      strokeDasharray="4,4"
                    />
                    <SvgText
                      x={paddingLeft - 6}
                      y={y + 4}
                      fill={colors.textSecondary}
                      fontSize={10}
                      textAnchor="end"
                    >
                      {labelValue}
                    </SvgText>
                  </G>
                );
              })}

              {points.map((pt, index) => {
                const barHeight = Math.max(2, (pt.value / maxRaw) * plotHeight);
                const centerX = paddingLeft + slotWidth * index + slotWidth / 2;
                const x = centerX - barWidth / 2;
                const y = paddingTop + plotHeight - barHeight;
                return (
                  <G key={`bar-${pt.sessionId}-${index}`}>
                    <Rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx={3}
                      ry={3}
                      fill={effectiveBarColor}
                    />
                    {xLabelIndices.has(index) ? (
                      <SvgText
                        x={centerX}
                        y={height - 8}
                        fill={colors.textSecondary}
                        fontSize={10}
                        textAnchor="middle"
                      >
                        {pt.label}
                      </SvgText>
                    ) : null}
                  </G>
                );
              })}
            </G>
          </Svg>

          <View style={styles.footerRow}>
            <Text style={styles.metaText}>
              Total: {totalRaw}
              {suffix}
            </Text>
            <Text style={styles.metaText}>
              Média: {avgRaw}
              {suffix}
            </Text>
            <Text style={styles.metaText}>
              Pico: {maxRaw}
              {suffix}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    container: {
      gap: spacing.sm,
    },
    title: {
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    emptyBox: {
      borderWidth: 1,
      borderColor: colors.surfaceBorder,
      borderRadius: 10,
      padding: spacing.md,
      alignItems: 'center',
    },
    emptyText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
      textAlign: 'center',
    },
    footerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: spacing.xs,
    },
    metaText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
      fontWeight: '600',
    },
  });
}
