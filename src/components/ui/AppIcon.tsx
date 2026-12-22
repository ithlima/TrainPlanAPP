import Svg, { Circle, Path, Polyline, Rect } from 'react-native-svg';

import { useThemeColors } from '@/theme';

export type AppIconName =
  | 'home'
  | 'calendar'
  | 'dumbbell'
  | 'history'
  | 'settings'
  | 'chart'
  | 'plus'
  | 'play'
  | 'check'
  | 'chevronRight'
  | 'chevronLeft'
  | 'backup'
  | 'list'
  | 'alert'
  | 'sun'
  | 'moon'
  | 'trash'
  | 'edit'
  | 'close'
  | 'arrowUp'
  | 'arrowDown'
  | 'minus'
  | 'refresh';

export interface AppIconProps {
  readonly name: AppIconName;
  readonly size?: number;
  readonly color?: string;
}

/**
 * Ícones vetoriais nativos em `react-native-svg` (zero dependências externas).
 */
export function AppIcon({ name, size = 22, color }: AppIconProps) {
  const themeColors = useThemeColors();
  const stroke = color ?? themeColors.textPrimary;
  const strokeProps = {
    stroke,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      {name === 'home' ? (
        <>
          <Path d="M3 10.5L12 3l9 7.5" {...strokeProps} />
          <Path d="M5.5 9.5V20h13V9.5" {...strokeProps} />
          <Path d="M10 20v-6h4v6" {...strokeProps} />
        </>
      ) : null}
      {name === 'calendar' ? (
        <>
          <Rect x={3} y={5} width={18} height={16} rx={3} {...strokeProps} />
          <Path d="M8 3v4M16 3v4M3 10h18" {...strokeProps} />
        </>
      ) : null}
      {name === 'dumbbell' ? (
        <>
          <Path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12" {...strokeProps} />
        </>
      ) : null}
      {name === 'history' ? (
        <>
          <Circle cx={12} cy={12} r={9} {...strokeProps} />
          <Polyline points="12 7 12 12 15.5 14" {...strokeProps} />
        </>
      ) : null}
      {name === 'settings' ? (
        <>
          <Circle cx={12} cy={12} r={3} {...strokeProps} />
          <Path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 .99-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51.99H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
            {...strokeProps}
          />
        </>
      ) : null}
      {name === 'chart' ? (
        <>
          <Path d="M4 19h16" {...strokeProps} />
          <Polyline points="4 15 9 10 13 13 20 6" {...strokeProps} />
          <Polyline points="16 6 20 6 20 10" {...strokeProps} />
        </>
      ) : null}
      {name === 'plus' ? <Path d="M12 5v14M5 12h14" {...strokeProps} /> : null}
      {name === 'play' ? (
        <Path d="M7 5l12 7-12 7V5Z" fill={stroke} stroke={stroke} strokeWidth={1.5} />
      ) : null}
      {name === 'check' ? <Polyline points="5 12.5 9.5 17 19 7.5" {...strokeProps} /> : null}
      {name === 'chevronRight' ? <Polyline points="9 6 15 12 9 18" {...strokeProps} /> : null}
      {name === 'chevronLeft' ? <Polyline points="15 6 9 12 15 18" {...strokeProps} /> : null}
      {name === 'backup' ? (
        <>
          <Path d="M12 3v12" {...strokeProps} />
          <Polyline points="8 11 12 15 16 11" {...strokeProps} />
          <Path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" {...strokeProps} />
        </>
      ) : null}
      {name === 'list' ? (
        <>
          <Path d="M9 6h11M9 12h11M9 18h11" {...strokeProps} />
          <Circle cx={5} cy={6} r={1} fill={stroke} />
          <Circle cx={5} cy={12} r={1} fill={stroke} />
          <Circle cx={5} cy={18} r={1} fill={stroke} />
        </>
      ) : null}
      {name === 'alert' ? (
        <>
          <Path d="M12 3L2.5 20h19L12 3Z" {...strokeProps} />
          <Path d="M12 10v4" {...strokeProps} />
          <Circle cx={12} cy={17} r={0.8} fill={stroke} />
        </>
      ) : null}
      {name === 'sun' ? (
        <>
          <Circle cx={12} cy={12} r={4} {...strokeProps} />
          <Path
            d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
            {...strokeProps}
          />
        </>
      ) : null}
      {name === 'moon' ? (
        <Path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" {...strokeProps} />
      ) : null}
      {name === 'trash' ? (
        <>
          <Path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" {...strokeProps} />
        </>
      ) : null}
      {name === 'edit' ? (
        <>
          <Path d="M12 20h9" {...strokeProps} />
          <Path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" {...strokeProps} />
        </>
      ) : null}
      {name === 'close' ? <Path d="M18 6L6 18M6 6l12 12" {...strokeProps} /> : null}
      {name === 'arrowUp' ? (
        <>
          <Path d="M12 19V5" {...strokeProps} />
          <Polyline points="6 11 12 5 18 11" {...strokeProps} />
        </>
      ) : null}
      {name === 'arrowDown' ? (
        <>
          <Path d="M12 5v14" {...strokeProps} />
          <Polyline points="6 13 12 19 18 13" {...strokeProps} />
        </>
      ) : null}
      {name === 'minus' ? <Path d="M5 12h14" {...strokeProps} /> : null}
      {name === 'refresh' ? (
        <>
          <Path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" {...strokeProps} />
          <Polyline points="21 3 21 8 16 8" {...strokeProps} />
        </>
      ) : null}
    </Svg>
  );
}
