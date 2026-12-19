/**
 * Concentric daily-goal rings: calisthenics (outer), stretches, posture (inner).
 * Each ring is a meter: the unfilled track is a quiet step of the same hue.
 * Identity never relies on colour alone: <RingLegend> names every ring.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { categoryColors, categoryLabels, categoryTracks, colors, space } from '@/constants/theme';
import type { Category, Counts, Goals } from '@/lib/types';

import { AppText } from './ui/AppText';
import { Icon } from './ui/Icon';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const ORDER: Category[] = ['calisthenics', 'stretch', 'posture'];

function Ring({
  category,
  r,
  center,
  stroke,
  progress,
}: {
  category: Category;
  r: number;
  center: number;
  stroke: number;
  progress: number;
}) {
  const circumference = 2 * Math.PI * r;
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(anim, {
      toValue: progress,
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, anim]);

  const dashOffset = anim.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] });

  return (
    <>
      <Circle cx={center} cy={center} r={r} stroke={categoryTracks[category]} strokeWidth={stroke} fill="none" />
      <AnimatedCircle
        cx={center}
        cy={center}
        r={r}
        stroke={categoryColors[category]}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${center} ${center})`}
        opacity={progress > 0 ? 1 : 0}
      />
    </>
  );
}

export function ProgressRings({
  counts,
  goals,
  size = 164,
  stroke = 14,
  children,
}: {
  counts: Counts;
  goals: Goals;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const center = size / 2;
  const gap = 5;
  const label = ORDER.map((c) => `${categoryLabels[c].title} ${counts[c]} of ${goals[c]}`).join(', ');
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={`Today's goals: ${label}`}>
      <Svg width={size} height={size}>
        {ORDER.map((category, i) => (
          <Ring
            key={category}
            category={category}
            center={center}
            stroke={stroke}
            r={(size - stroke) / 2 - i * (stroke + gap)}
            progress={Math.min(1, goals[category] > 0 ? counts[category] / goals[category] : 0)}
          />
        ))}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        {children}
      </View>
    </View>
  );
}

export function RingLegend({ counts, goals }: { counts: Counts; goals: Goals }) {
  return (
    <View style={styles.legend}>
      {ORDER.map((c) => {
        const done = counts[c] >= goals[c];
        return (
          <View key={c} style={styles.legendRow}>
            <View style={[styles.swatch, { backgroundColor: categoryColors[c] }]} />
            <View style={styles.legendText}>
              <AppText variant="small">{categoryLabels[c].title}</AppText>
              <View style={styles.legendValueRow}>
                <AppText style={styles.legendValue}>
                  {counts[c]}
                  <AppText style={styles.legendGoal}> / {goals[c]}</AppText>
                </AppText>
                {done ? <Icon name="check-circle" size={16} color={colors.text} /> : null}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  legend: { gap: space.md, flex: 1 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 10, height: 28, borderRadius: 5 },
  legendText: { flex: 1 },
  legendValueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendValue: { fontSize: 20, fontWeight: '800' },
  legendGoal: { fontSize: 14, fontWeight: '600', color: colors.textDim },
});
