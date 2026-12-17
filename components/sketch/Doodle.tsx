import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';

/** Hand-drawn icons: slightly uneven strokes in one pen weight. */
const PATHS = {
  plus: 'M12.5 4 C 11.5 9, 12 15, 11.5 20 M4 12.5 C 9 11.5, 15 12.2, 20 11.5',
  close: 'M5 5.5 C 9 9, 14 14.5, 19 18.5 M18.5 5 C 14 9.5, 10 14, 5.5 19',
  tick: 'M4 13 L9.5 18 L20 5',
  pin: 'M12 21 C7.5 15.5 5.5 12.5 5.5 9.5 A6.5 6.5 0 0 1 18.5 9.5 C18.5 12.5 16.5 15.5 12 21 Z M12 7.5 a2 2 0 1 0 0.01 0',
  bolt: 'M13.5 2.5 L5.5 13.5 H11.5 L9.5 21.5 L18.5 9.5 H12.5 Z',
  arrowRight: 'M3 12.5 C 8 10.5, 13 13.5, 19.5 11.5 M14.5 6.5 L20 11.5 L15 17',
  chevronLeft: 'M15 4.5 C 12 8, 9.5 10, 7.5 12 C 9.5 14, 12 16.5, 15 19.5',
  chevronRight: 'M9 4.5 C 12 8, 14.5 10, 16.5 12 C 14.5 14, 12 16.5, 9 19.5',
  chevronDown: 'M4.5 9 C 8 12, 10 14.5, 12 16.5 C 14 14.5, 16.5 12, 19.5 9',
  sun: 'M12 8 a4 4 0 1 0 0.01 0 M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5 M5.2 5.2 L6.9 6.9 M17.1 17.1 L18.8 18.8 M5.2 18.8 L6.9 17.1 M17.1 6.9 L18.8 5.2',
  grid: 'M4 5 C 9 4.5, 15 5.5, 20 4.8 L 19.6 19.5 C 14 19, 9 20, 4.4 19.4 Z M4.2 10 H19.7 M4.3 14.8 H19.6 M9.2 4.9 V19.6 M14.6 5 V19.3',
  archive: 'M3.5 5 H20.5 V9 H3.5 Z M5 9 C 5.2 13, 4.8 17, 5.2 20 H18.8 C 19.2 17, 18.8 13, 19 9 M9.5 12.5 C 11 13, 13 12.8, 14.5 12.5',
  chart: 'M4 3.5 C 4.5 9, 3.8 15, 4.2 20 C 10 19.5, 15 20.2, 20.5 19.8 M8 16.5 V12 M12 16.5 V8 M16 16.5 V10.5',
  play: 'M7 4.5 C 7.5 10, 6.8 14, 7.2 19.5 L18.5 12 Z',
  pause: 'M8 5 C 8.4 10, 7.8 14, 8.2 19 M16 5 C 16.3 10, 15.8 14, 16.1 19',
  stop: 'M6 6.5 C 10 5.8, 14 6.3, 18 6 C 18.4 10, 17.8 14, 18.2 18 C 14 18.4, 10 17.8, 6.2 18.2 C 5.8 14, 6.3 10, 6 6.5 Z',
  gear: 'M12 8.8 a3.2 3.2 0 1 0 0.01 0 M12 2.5 L13.2 5.2 L16.2 4.4 L16.6 7.4 L19.6 8 L18.4 10.8 L20.8 12.8 L18.2 14.4 L19 17.4 L16 17.4 L14.8 20.2 L12 18.6 L9.2 20.2 L8 17.4 L5 17.4 L5.8 14.4 L3.2 12.8 L5.6 10.8 L4.4 8 L7.4 7.4 L7.8 4.4 L10.8 5.2 Z',
  inbox: 'M3.5 13 L6 5 H18 L20.5 13 V19.5 H3.5 Z M3.5 13 H8.5 C 9 15, 10.5 16, 12 16 C 13.5 16, 15 15, 15.5 13 H20.5',
  flame: 'M12 21 C7.5 21 5.5 17.5 6 14.5 C 6.5 11.5 9 10 9.5 6.5 C 11.5 8 12.5 9.5 12.5 11.5 C 13.5 10.5 14 9.5 14 8 C 16.5 10 18 12.5 18 15 C 18 18.5 15.5 21 12 21 Z',
  clock: 'M12 3.5 a8.5 8.5 0 1 0 0.01 0 M12 7.5 C 12.2 9.5, 11.8 11, 12 12.5 L 15.5 14.5',
  bell: 'M6 16.5 C 6.5 13, 6 9, 8 7 C 9.5 5.5 14.5 5.5 16 7 C 18 9 17.5 13 18 16.5 Z M4.5 16.8 H19.5 M10 19.5 C 10.8 20.6, 13.2 20.6, 14 19.5 M12 3.5 V5.5',
  tag: 'M3.5 11.5 L11.5 3.5 H20 V12 L12 20 Z M15.5 7.5 a1.2 1.2 0 1 0 0.01 0',
  list: 'M9 6 H20 M9 12 H19.5 M9 18 H20 M4.5 6 h0.5 M4.5 12 h0.5 M4.5 18 h0.5',
  trash: 'M4.5 6.5 H19.5 M9 6.5 V4 H15 V6.5 M6.5 6.5 C 7 11, 6.8 15, 7.5 20 H16.5 C 17.2 15, 17 11, 17.5 6.5 M10.5 10 V16.5 M13.5 10 V16.5',
  calendar: 'M4 6 C 9 5.5, 15 6.4, 20 5.8 C 20.3 11, 19.8 15, 20.2 20 C 15 19.6, 9 20.3, 4.2 19.8 C 3.8 15, 4.3 11, 4 6 Z M4 10.2 H20 M8.5 3.5 V7.5 M15.5 3.5 V7.5',
  edit: 'M4 20 L5 15.5 L16 4.5 L19.5 8 L8.5 19 Z M14 6.5 L17.5 10',
  undo: 'M9 5 L4 10 L9 15 M4.5 10 C 10 9.5, 15 9.5, 17.5 12 C 20 14.5, 19 19, 14 19.5',
} as const;

export type DoodleName = keyof typeof PATHS;

type Props = { name: DoodleName; size?: number; color: string; strokeWidth?: number; fill?: string };

export function Doodle({ name, size = 24, color, strokeWidth = 2.2, fill = 'none' }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={PATHS[name]} fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** A loose marker loop drawn around something selected. Stretch it over the target with absolute positioning. */
export function MarkerCircle({ color, width, height, strokeWidth = 2.6 }: { color: string; width: number; height: number; strokeWidth?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 70 38" preserveAspectRatio="none" pointerEvents="none">
      <Path d="M12 24 C 2 10, 38 1, 58 9 C 72 16, 64 35, 36 35 C 14 35, 4 27, 16 12" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

/** A wavy marker underline. */
export function Squiggle({ color, width, height = 10 }: { color: string; width: number; height?: number }) {
  const halves = Math.max(4, Math.round(width / 12));
  const half = 196 / halves;
  let d = 'M2 7';
  for (let i = 0; i < halves; i += 1) {
    const x0 = 2 + i * half;
    d += ` Q ${x0 + half / 2} ${i % 2 ? 13 : 1} ${x0 + half} 7`;
  }
  return (
    <Svg width={width} height={height} viewBox="0 0 200 14" preserveAspectRatio="none" pointerEvents="none">
      <Path d={d} fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" />
    </Svg>
  );
}

export function Dot({ color, size = 6 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 10 10">
      <Circle cx={5} cy={5} r={4.5} fill={color} />
    </Svg>
  );
}
