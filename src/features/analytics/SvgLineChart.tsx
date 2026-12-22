import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { computeSvgChartGeometry } from '@/domain';
import type { ChartDataPoint } from '@/domain';
import { spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export interface SvgLineChartProps {
  readonly title: string;
  readonly points: readonly ChartDataPoint[];
  readonly unitLabel?: string;
  readonly referencePoints?: readonly ChartDataPoint[];
  readonly strokeColor?: string;
  readonly referenceColor?: string;
  readonly height?: number;
  readonly width?: number;
  readonly testID?: string;
}

export function SvgLineChart({
  title,
  points,
  unitLabel = '',
  referencePoints,
  strokeColor,
  referenceColor,
  height = 180,
  width = 320,
  testID,
}: SvgLineChartProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const effectiveStrokeColor = strokeColor ?? colors.primary;
  const effectiveReferenceColor = referenceColor ?? colors.success;
  const geometry = computeSvgChartGeometry(points, width, height);
  const referenceGeometry =
    referencePoints && referencePoints.length === points.length && points.length > 0
      ? computeSvgChartGeometry(referencePoints, width, height, {})
      : null;

  const first = points[0];
  const last = points[points.length - 1];
  const values = points.map((p) => p.value);
  const minRaw = values.length > 0 ? Math.min(...values) : 0;
  const maxRaw = values.length > 0 ? Math.max(...values) : 0;

  const suffix = unitLabel ? ` ${unitLabel}` : '';
  const summaryLabel =
    points.length === 0
      ? `${title}: sem sessões concluídas no período.`
      : `${title}: ${points.length} sessão(ões), mínimo ${minRaw}${suffix}, máximo ${maxRaw}${suffix}, último ${last?.value ?? 0}${suffix}.`;

  // Escolhe no máximo 5 rótulos no eixo X para evitar sobreposição.
  const xLabelIndices = new Set<number>();
  if (geometry.points.length > 0) {
    xLabelIndices.add(0);
    xLabelIndices.add(geometry.points.length - 1);
    const step = Math.max(1, Math.floor((geometry.points.length - 1) / 3));
    for (let i = step; i < geometry.points.length - 1; i += step) {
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
              {geometry.gridLines.map((line, index) => (
                <G key={`grid-${index}`}>
                  <Line
                    x1={geometry.paddingLeft}
                    y1={line.y}
                    x2={width - geometry.paddingRight}
                    y2={line.y}
                    stroke={colors.surfaceBorder}
                    strokeWidth={1}
                    strokeDasharray="4,4"
                  />
                  <SvgText
                    x={geometry.paddingLeft - 6}
                    y={line.y + 4}
                    fill={colors.textSecondary}
                    fontSize={10}
                    textAnchor="end"
                  >
                    {line.value}
                  </SvgText>
                </G>
              ))}

              {referenceGeometry && referenceGeometry.points.length > 1 ? (
                <Polyline
                  points={referenceGeometry.polylinePoints}
                  fill="none"
                  stroke={effectiveReferenceColor}
                  strokeWidth={1.5}
                  strokeDasharray="5,3"
                />
              ) : null}

              {geometry.points.length > 1 ? (
                <Polyline
                  points={geometry.polylinePoints}
                  fill="none"
                  stroke={effectiveStrokeColor}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ) : null}

              {geometry.points.map((pt, index) => (
                <G key={`pt-${pt.sessionDate}-${index}`}>
                  <Circle
                    cx={pt.x}
                    cy={pt.y}
                    r={geometry.points.length === 1 ? 6 : 4}
                    fill={effectiveStrokeColor}
                    stroke={colors.background}
                    strokeWidth={1.5}
                  />
                  {xLabelIndices.has(index) ? (
                    <SvgText
                      x={pt.x}
                      y={height - 8}
                      fill={colors.textSecondary}
                      fontSize={10}
                      textAnchor="middle"
                    >
                      {pt.label}
                    </SvgText>
                  ) : null}
                </G>
              ))}
            </G>
          </Svg>

          <View style={styles.footerRow}>
            <Text style={styles.metaText}>
              Início: {first?.value ?? 0}
              {suffix}
            </Text>
            <Text style={styles.metaText}>
              Máx: {maxRaw}
              {suffix}
            </Text>
            <Text style={styles.metaText}>
              Atual: {last?.value ?? 0}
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
