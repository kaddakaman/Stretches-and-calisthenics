/** Swap today's challenge for any calisthenics exercise (just for today). */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ExerciseIcon } from '@/components/ExerciseCard';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/Controls';
import { Icon } from '@/components/ui/Icon';
import { ModalHeader } from '@/components/ui/ModalHeader';
import { Screen } from '@/components/ui/Screen';
import { categoryColors, colors, radius, space } from '@/constants/theme';
import { CALISTHENICS, DIFFICULTY_LABEL, formatDose, getExercise } from '@/data/exercises';
import type { Exercise } from '@/data/types';
import { useClock } from '@/hooks/useClock';
import { useToday } from '@/hooks/useToday';
import { challengeIdForDay } from '@/lib/suggest';
import { selectionHaptic } from '@/services/feedback';
import { useAppStore } from '@/store/useAppStore';

function PickRow({ exercise, current, onPress }: { exercise: Exercise; current: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: current }}
      accessibilityLabel={`${exercise.name}, ${formatDose(exercise.dose)}, ${DIFFICULTY_LABEL[exercise.difficulty]}`}
      style={({ pressed }) => [styles.row, current && styles.rowOn, pressed && styles.pressed]}
    >
      <ExerciseIcon exercise={exercise} size={40} />
      <View style={styles.rowText}>
        <AppText style={styles.name}>{exercise.name}</AppText>
        <AppText variant="small">
          {formatDose(exercise.dose)} · {DIFFICULTY_LABEL[exercise.difficulty]}
        </AppText>
      </View>
      {current ? <Icon name="check-circle" size={24} color={categoryColors.calisthenics} /> : null}
    </Pressable>
  );
}

export default function PickScreen() {
  const now = useClock(60_000);
  const { todayKey, challenge } = useToday(now);
  const pool = useAppStore((s) => s.settings.challengePool);
  const overrides = useAppStore((s) => s.challengeOverrides);
  const setOverride = useAppStore((s) => s.setChallengeOverride);
  const feedback = useAppStore((s) => s.settings.feedback);

  const inPool = pool.map((id) => getExercise(id)).filter((e): e is Exercise => !!e && e.kind !== 'stretch');
  const others = CALISTHENICS.filter((e) => !pool.includes(e.id));
  const swapped = Boolean(overrides[todayKey]);
  const rotationId = challengeIdForDay(pool, todayKey, {});
  const rotation = getExercise(rotationId);

  const choose = (id: string) => {
    selectionHaptic(feedback);
    setOverride(todayKey, id === rotationId ? null : id);
    router.back();
  };

  return (
    <Screen modal topBar={<ModalHeader title="Today’s challenge" />}>
      <AppText variant="bodyMuted">Not feeling it? Swap today’s challenge for anything below. Tomorrow carries on with your rotation.</AppText>

      {swapped && rotation ? (
        <Button
          label={`Back to ${rotation.name}`}
          icon="restore"
          variant="secondary"
          onPress={() => {
            setOverride(todayKey, null);
            router.back();
          }}
        />
      ) : null}

      {inPool.length ? (
        <View style={styles.group}>
          <SectionHeader title="Your rotation" />
          {inPool.map((e) => (
            <PickRow key={e.id} exercise={e} current={challenge?.id === e.id} onPress={() => choose(e.id)} />
          ))}
        </View>
      ) : null}

      <View style={styles.group}>
        <SectionHeader title="Everything else" />
        {others.map((e) => (
          <PickRow key={e.id} exercise={e} current={challenge?.id === e.id} onPress={() => choose(e.id)} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  pressed: { opacity: 0.8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowOn: { borderColor: categoryColors.calisthenics },
  rowText: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: '700' },
});
