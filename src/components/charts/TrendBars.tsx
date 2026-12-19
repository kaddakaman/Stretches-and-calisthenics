/**
 * One exercise over time (single series, so no legend: the heading names it).
 * Labels are selective: the latest value and the best, never every bar.
 */
import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';

import { colors, SVG_FONT } from '@/constants/theme';
import { formatShortDate } from '@/lib/time';

export interface TrendPoint {
  key: string;
  value: number;
}

function topRoundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}

export function TrendBars({
  points,
  color,
  height = 120,
  unit = '',
}: {
  points: TrendPoint[];
  color: string;
  height?: number;
  unit?: string;
}) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const top = 18;
  const bottom = 18;
  const plotH = height - top - bottom;
  const max = Math.max(1, ...points.map((p) => p.value));
  const band = points.length ? width / points.length : 0;
  const barW = Math.max(4, Math.min(24, band * 0.6));
  const bestIndex = points.reduce((best, p, i) => (p.value > points[best].value ? i : best), 0);
  const last = points.length - 1;

  return (
    <View
      onLayout={onLayout}
      style={{ height }}
      accessible
      accessibilityLabel={`Trend: ${points.map((p) => `${formatShortDate(p.key)} ${p.value}${unit}`).join(', ')}`}
    >
      {width > 0 && points.length > 0 ? (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={top + plotH} y2={top + plotH} stroke={colors.grid} strokeWidth={1} />
          {points.map((p, i) => {
            const h = Math.max(2, (p.value / max) * plotH);
            const x = i * band + (band - barW) / 2;
            const y = top + plotH - h;
            const showLabel = i === last || i === bestIndex;
            return (
              <G key={p.key}>
                <Path d={topRoundedRect(x, y, barW, h, 4)} fill={color} opacity={i === last ? 1 : 0.6} />
                {showLabel ? (
                  <SvgText fontFamily={SVG_FONT} x={x + barW / 2} y={y - 5} fill={colors.text} fontSize={11} fontWeight="700" textAnchor="middle">
                    {`${p.value}${unit}`}
                  </SvgText>
                ) : null}
              </G>
            );
          })}
          <SvgText fontFamily={SVG_FONT} x={2} y={height - 3} fill={colors.textDim} fontSize={10}>
            {formatShortDate(points[0].key)}
          </SvgText>
          {points.length > 1 ? (
            <SvgText fontFamily={SVG_FONT} x={width - 2} y={height - 3} fill={colors.textDim} fontSize={10} textAnchor="end">
              {formatShortDate(points[last].key)}
            </SvgText>
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}

