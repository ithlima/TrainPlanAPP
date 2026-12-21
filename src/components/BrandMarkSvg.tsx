import Svg, { Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

export interface BrandMarkSvgProps {
  readonly size?: number;
}

export function BrandMarkSvg({ size = 72 }: BrandMarkSvgProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      accessibilityLabel="Emblema do AcadMarjor"
      testID="brand-mark-svg"
    >
      <Rect width={72} height={72} rx={18} fill={colors.surface} />
      <Rect x={14} y={24} width={6} height={24} rx={3} fill={colors.primary} />
      <Rect x={22} y={28} width={5} height={16} rx={2.5} fill={colors.primary} />
      <Rect x={45} y={28} width={5} height={16} rx={2.5} fill={colors.primary} />
      <Rect x={52} y={24} width={6} height={24} rx={3} fill={colors.primary} />
      <Path d="M27 36H45" stroke={colors.textPrimary} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}
