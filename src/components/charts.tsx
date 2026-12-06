import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

type Point = { x: number; y: number };

function smoothPath(pts: Point[]): string {
  if (pts.length < 2) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export function LineChart({
  data,
  height = 160,
  color = colors.accent,
  showDots = false,
  nowX,
  minLabel,
  maxLabel,
}: {
  data: { x: number; y: number }[];
  height?: number;
  color?: string;
  showDots?: boolean;
  /** x value to mark with a vertical "now" line */
  nowX?: number;
  minLabel?: string;
  maxLabel?: string;
}) {
  const [w, setW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);
  const pad = 8;

  if (data.length < 2) {
    return (
      <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="caption" color={colors.textTertiary}>
          Add at least two entries to see a trend
        </Text>
      </View>
    );
  }

  const xs = data.map((d) => d.x);
  const ys = data.map((d) => d.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  if (minY === maxY) {
    minY -= 1;
    maxY += 1;
  }
  const sx = (x: number) => pad + ((x - minX) / (maxX - minX || 1)) * (w - pad * 2);
  const sy = (y: number) => pad + (1 - (y - minY) / (maxY - minY)) * (height - pad * 2);
  const pts = data.map((d) => ({ x: sx(d.x), y: sy(d.y) }));
  const line = smoothPath(pts);
  const area = `${line} L ${pts[pts.length - 1].x} ${height} L ${pts[0].x} ${height} Z`;
  const id = `g${color.replace('#', '')}`;

  return (
    <View onLayout={onLayout} style={{ height }}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.35} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <Line key={f} x1={0} x2={w} y1={height * f} y2={height * f} stroke={colors.border} strokeWidth={1} />
          ))}
          {nowX !== undefined && nowX >= minX && nowX <= maxX ? (
            <Line x1={sx(nowX)} x2={sx(nowX)} y1={0} y2={height} stroke={colors.textTertiary} strokeDasharray="4 4" strokeWidth={1} />
          ) : null}
          <Path d={area} fill={`url(#${id})`} />
          <Path d={line} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" />
          {showDots && pts.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={3} fill={colors.bg} stroke={color} strokeWidth={2} />)}
          <Circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r={5} fill={color} />
        </Svg>
      )}
      {maxLabel ? (
        <Text variant="micro" color={colors.textTertiary} style={{ position: 'absolute', top: 0, right: 0 }}>
          {maxLabel}
        </Text>
      ) : null}
      {minLabel ? (
        <Text variant="micro" color={colors.textTertiary} style={{ position: 'absolute', bottom: 0, right: 0 }}>
          {minLabel}
        </Text>
      ) : null}
    </View>
  );
}

export function Ring({ size = 120, stroke = 10, progress, color = colors.accent, children }: { size?: number; stroke?: number; progress: number; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.elevated} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - p)}
          strokeLinecap="round"
        />
      </Svg>
      {children}
    </View>
  );
}

export function Bar({ value, color = colors.accent, height = 8 }: { value: number; color?: string; height?: number }) {
  return (
    <View style={{ height, borderRadius: height, backgroundColor: colors.elevated, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height, borderRadius: height, backgroundColor: color }} />
    </View>
  );
}
