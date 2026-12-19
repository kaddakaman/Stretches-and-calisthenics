import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { categoryColors, colors, radius, space } from '@/constants/theme';
import { BODY_AREA_LABEL, DIFFICULTY_LABEL, formatDose } from '@/data/exercises';
import type { Exercise } from '@/data/types';

import { AppText } from './ui/AppText';
import { Icon } from './ui/Icon';

export function categoryOf(exercise: Exercise) {
  return exercise.kind === 'stretch' ? 'stretch' : 'calisthenics';
}

export function ExerciseIcon({ exercise, size = 44 }: { exercise: Exercise; size?: number }) {
  const color = categoryColors[categoryOf(exercise)];
  return (
    <View style={[styles.icon, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: `${color}26` }]}>
      <Icon name={exercise.icon} size={size * 0.55} color={color} />
    </View>
  );
}

interface Props {
  exercise: Exercise;
  onPress: () => void;
  inChallenges?: boolean;
  doneToday?: number;
  trailing?: ReactNode;
}

export function ExerciseCard({ exercise, onPress, inChallenges, doneToday, trailing }: Props) {
  const targets = exercise.targets.slice(0, 3).map((t) => BODY_AREA_LABEL[t]).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${exercise.name}, ${formatDose(exercise.dose)}, ${DIFFICULTY_LABEL[exercise.difficulty]}, targets ${targets}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <ExerciseIcon exercise={exercise} />
      <View style={styles.text}>
        <View style={styles.titleRow}>
          <AppText style={styles.name} numberOfLines={1}>
            {exercise.name}
          </AppText>
          {inChallenges ? <Icon name="star" size={15} color={colors.redBright} /> : null}
        </View>
        <AppText variant="small" numberOfLines={1}>
          {formatDose(exercise.dose)} · {DIFFICULTY_LABEL[exercise.difficulty]}
        </AppText>
        <AppText style={styles.targets} numberOfLines={1}>
          {targets}
        </AppText>
      </View>
      {doneToday ? (
        <View style={styles.doneBadge}>
          <Icon name="check" size={14} color={colors.white} />
          {doneToday > 1 ? <AppText style={styles.doneText}>{doneToday}</AppText> : null}
        </View>
      ) : null}
      {trailing ?? <Icon name="chevron-right" size={22} color={colors.textDim} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { backgroundColor: colors.surfaceHigh },
  icon: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  targets: { fontSize: 12, color: colors.textDim },
  doneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.purpleDeep,
  },
  doneText: { fontSize: 12, fontWeight: '800', color: colors.white },
});
