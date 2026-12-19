/**
 * Daily activity, stacked by category. Thin columns (<= 24px), a 2px surface
 * gap between segments, 4px rounded tops and square bases, hairline gridlines.
 * Tap a day to select it; the parent shows that day's breakdown (the mobile
 * equivalent of a tooltip). A legend always names the series.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { categoryColors, categoryLabels, colors, space, SVG_FONT } from '@/constants/theme';
import type { DayPoint } from '@/lib/progress';
import { fromDateKey, weekdayShort } from '@/lib/time';
import type { Category } from '@/lib/types';

import { AppText } from '../ui/AppText';

const STACK: Category[] = ['posture', 'stretch', 'calisthenics'];
const GAP = 2;
const AXIS_W = 26;
const X_AXIS_H = 22;
const TOP_PAD = 12;

function niceMax(value: number): number {
  const steps = [2, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 80, 100];
  return steps.find((s) => s >= value) ?? Math.ceil(value / 50) * 50;
}

/** Rect with only the top corners rounded. */
function topRoundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}

function xLabel(points: DayPoint[], i: number): string | null {
  const n = points.length;
  const key = points[i].key;
  if (n <= 7) return weekdayShort(key).charAt(0);
  if (n <= 14) return i % 2 === (n - 1) % 2 ? String(fromDateKey(key).getDate()) : null;
  return (n - 1 - i) % 7 === 0 ? String(fromDateKey(key).getDate()) : null;
}

export function DailyStackedBars({
  points,
  selectedKey,
  onSelect,
  height = 180,
}: {
  points: DayPoint[];
  selectedKey?: string | null;
  onSelect?: (key: string | null) => void;
  height?: number;
}) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  const maxTotal = Math.max(0, ...points.map((p) => p.total));
  const yMax = niceMax(Math.max(2, maxTotal));
  const plotW = Math.max(0, width - AXIS_W);
  const plotH = height - X_AXIS_H - TOP_PAD;
  const band = points.length ? plotW / points.length : 0;
  const barW = Math.max(3, Math.min(24, band * 0.62));
  const scale = plotH / yMax;
  const baseline = TOP_PAD + plotH;
  const ticks = [0, yMax / 2, yMax];

  return (
    <View>
      <View style={styles.legend} accessibilityElementsHidden>
        {STACK.map((c) => (
          <View key={c} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: categoryColors[c] }]} />
            <AppText style={styles.legendText}>{categoryLabels[c].short}</AppText>
          </View>
        ))}
        <View style={styles.legendItem}>
          <View style={styles.completeDot} />
          <AppText style={styles.legendText}>Day complete</AppText>
        </View>
      </View>

      <View onLayout={onLayout} style={{ height }}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {ticks.map((t) => {
              const y = baseline - t * scale;
              return (
                <Line key={`g${t}`} x1={AXIS_W} x2={width} y1={y} y2={y} stroke={colors.grid} strokeWidth={StyleSheet.hairlineWidth || 1} />
              );
            })}
            {ticks.map((t) => (
              <SvgText fontFamily={SVG_FONT}
                key={`t${t}`}
                x={AXIS_W - 6}
                y={baseline - t * scale + 4}
                fill={colors.textDim}
                fontSize={10}
                textAnchor="end"
              >
                {Number.isInteger(t) ? t : ''}
              </SvgText>
            ))}

            {points.map((p, i) => {
              const x = AXIS_W + i * band + (band - barW) / 2;
              const dim = selectedKey && selectedKey !== p.key ? 0.35 : 1;
              const nonZero = STACK.filter((c) => p[c] > 0);
              let cursor = baseline;
              const shapes = nonZero.map((c, idx) => {
                const segH = p[c] * scale;
                const isTop = idx === nonZero.length - 1;
                const h = Math.max(1, segH - (idx > 0 ? GAP : 0));
                const y = cursor - segH;
                cursor -= segH;
                return isTop ? (
                  <Path key={c} d={topRoundedRect(x, y, barW, h, 4)} fill={categoryColors[c]} opacity={dim} />
                ) : (
                  <Rect key={c} x={x} y={y} width={barW} height={h} fill={categoryColors[c]} opacity={dim} />
                );
              });
              const label = xLabel(points, i);
              const isLast = i === points.length - 1;
              return (
                <G key={p.key}>
                  {shapes}
                  {p.complete ? <Circle cx={x + barW / 2} cy={cursor - 7} r={3} fill={colors.text} opacity={dim} /> : null}
                  {label ? (
                    <SvgText fontFamily={SVG_FONT}
                      x={x + barW / 2}
                      y={height - 6}
                      fill={isLast ? colors.text : colors.textDim}
                      fontSize={10}
                      fontWeight={isLast ? '700' : '400'}
                      textAnchor="middle"
                    >
                      {label}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
          </Svg>
        ) : null}

        {width > 0 ? (
          <View style={[StyleSheet.absoluteFill, styles.hitRow, { left: AXIS_W }]}>
            {points.map((p) => (
              <Pressable
                key={p.key}
                style={styles.hit}
                onPress={() => onSelect?.(selectedKey === p.key ? null : p.key)}
                accessibilityRole="button"
                accessibilityLabel={`${weekdayShort(p.key)} ${fromDateKey(p.key).getDate()}: ${p.posture} posture, ${p.stretch} stretches, ${p.calisthenics} calisthenics${p.complete ? ', day complete' : ''}`}
              />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  completeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.text, marginHorizontal: 2 },
  legendText: { fontSize: 12, color: colors.textMuted },
  hitRow: { flexDirection: 'row' },
  hit: { flex: 1 },
});
