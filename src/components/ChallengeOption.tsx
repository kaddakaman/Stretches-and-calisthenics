import { Pressable, StyleSheet, View } from 'react-native';

import { categoryColors, colors, radius, space } from '@/constants/theme';
import { formatDose } from '@/data/exercises';
import type { Exercise } from '@/data/types';

import { ExerciseIcon } from './ExerciseCard';
import { AppText } from './ui/AppText';
import { Icon } from './ui/Icon';

/** A selectable calisthenics row, used to build the daily-challenge rotation. */
export function ChallengeOption({ exercise, selected, onPress }: { exercise: Exercise; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${exercise.name}, ${formatDose(exercise.dose)}`}
      style={({ pressed }) => [styles.option, selected && styles.optionOn, pressed && styles.pressed]}
    >
      <ExerciseIcon exercise={exercise} size={40} />
      <View style={styles.optionText}>
        <AppText style={styles.optionName}>{exercise.name}</AppText>
        <AppText variant="small" numberOfLines={2}>
          {formatDose(exercise.dose)} · {exercise.summary}
        </AppText>
      </View>
      <View style={[styles.check, selected && styles.checkOn]}>{selected ? <Icon name="check-bold" size={14} color={colors.white} /> : null}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionOn: { borderColor: categoryColors.calisthenics, backgroundColor: 'rgba(240, 72, 62, 0.08)' },
  optionText: { flex: 1, gap: 2 },
  optionName: { fontSize: 15, fontWeight: '700' },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: categoryColors.calisthenics, borderColor: categoryColors.calisthenics },
});
