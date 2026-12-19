/**
 * Start -> in progress -> Done. Tap Start when you begin, Done when you've
 * finished. Holds get a guided countdown with "switch sides" cues; rep-based
 * moves get a rep counter so progress can be tracked over time.
 */
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { categoryColors, categoryTracks, colors, radius, space } from '@/constants/theme';
import { formatDose, targetReps } from '@/data/exercises';
import type { Exercise } from '@/data/types';
import { holdPhase, phaseKey, segmentCount, segmentLabel } from '@/lib/session';
import { formatDuration } from '@/lib/time';
import { cue, tapHaptic } from '@/services/feedback';
import { useAppStore, type ActiveSession } from '@/store/useAppStore';

import { CountdownRing } from './CountdownRing';
import { categoryOf } from './ExerciseCard';
import { AppText } from './ui/AppText';
import { Button } from './ui/Button';
import { Stepper } from './ui/Controls';

export function SessionPanel({ exercise, autostart, doneToday }: { exercise: Exercise; autostart?: boolean; doneToday: number }) {
  const session = useAppStore((s) => s.activeSession);
  const startSession = useAppStore((s) => s.startSession);
  const complete = useAppStore((s) => s.completeActivity);
  const feedback = useAppStore((s) => s.settings.feedback);
  const category = categoryOf(exercise);
  const active = session && session.exerciseId === exercise.id ? session : null;
  const autoStarted = useRef(false);

  useEffect(() => {
    if (autostart && !autoStarted.current && !active) {
      autoStarted.current = true;
      startSession(category, exercise.id);
    }
  }, [autostart, active, startSession, category, exercise.id]);

  if (active) return <ActivePanel exercise={exercise} session={active} />;

  const otherActive = session && !active;
  return (
    <View style={styles.panel}>
      {otherActive ? (
        <AppText variant="small" center>
          Another exercise is in progress. Starting this one will replace it.
        </AppText>
      ) : null}
      <Button
        label={doneToday > 0 ? 'Start again' : 'Start'}
        icon="play"
        size="lg"
        onPress={() => {
          startSession(category, exercise.id);
          tapHaptic(feedback);
        }}
        accessibilityHint="Starts the exercise. Tap Done when you've finished."
      />
      <Button
        label="Already did it? Log it"
        variant="ghost"
        size="sm"
        onPress={() => complete({ category, exerciseId: exercise.id, reps: targetReps(exercise.dose) ?? undefined })}
      />
    </View>
  );
}

function ActivePanel({ exercise, session }: { exercise: Exercise; session: ActiveSession }) {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const cancelSession = useAppStore((s) => s.cancelSession);
  const complete = useAppStore((s) => s.completeActivity);
  const feedback = useAppStore((s) => s.settings.feedback);
  const category = categoryOf(exercise);
  const [now, setNow] = useState(() => Date.now());
  const target = targetReps(exercise.dose);
  const [reps, setReps] = useState(target ?? 0);
  const lastPhase = useRef<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const elapsed = Math.max(0, (now - session.startedAt) / 1000);
  const phase = holdPhase(exercise.dose, elapsed);
  const key = phaseKey(phase);

  useEffect(() => {
    if (lastPhase.current !== null && lastPhase.current !== key) cue(feedback);
    lastPhase.current = key;
  }, [key, feedback]);

  const color = categoryColors[category];
  const track = categoryTracks[category];
  const finish = () =>
    complete({
      category,
      exerciseId: exercise.id,
      reps: exercise.dose.kind === 'reps' ? reps : undefined,
      durationSec: elapsed,
      startedAt: session.startedAt,
    });

  return (
    <View style={[styles.panel, styles.activePanel, { borderColor: color }]}>
      <AppText variant="caption" center>
        In progress · {formatDose(exercise.dose)}
      </AppText>

      {phase ? (
        <View style={styles.center}>
          <CountdownRing
            progress={phase.type === 'hold' ? phase.progress : phase.type === 'finished' ? 1 : 0}
            color={color}
            track={track}
            size={196}
          >
            {phase.type === 'hold' ? (
              <>
                <AppText style={styles.bigTime} accessibilityLiveRegion="polite">
                  {formatDuration(phase.remaining)}
                </AppText>
                <AppText variant="small">{exercise.dose.kind === 'hold' ? segmentLabel(exercise.dose, phase.index) : 'Keep going'}</AppText>
              </>
            ) : phase.type === 'switch' ? (
              <>
                <AppText style={styles.switchText}>
                  {exercise.dose.kind === 'hold' && (exercise.dose.sides ?? 1) === 2 ? 'Switch sides' : 'Rest'}
                </AppText>
                <AppText variant="small">
                  {exercise.dose.kind === 'hold' ? segmentLabel(exercise.dose, phase.index) : ''} in {phase.remaining}
                </AppText>
              </>
            ) : (
              <>
                <AppText style={styles.switchText}>Time!</AppText>
                <AppText variant="small">Tap Done to log it</AppText>
              </>
            )}
          </CountdownRing>
          {segmentCount(exercise.dose) > 1 && phase.type !== 'finished' ? (
            <View style={styles.dots} accessibilityElementsHidden>
              {Array.from({ length: segmentCount(exercise.dose) }, (_, i) => (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    { backgroundColor: i < phase.index || (i === phase.index && phase.type === 'hold') ? color : track },
                  ]}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.center}>
          <AppText style={styles.bigTime} accessibilityLabel={`Elapsed ${Math.floor(elapsed)} seconds`}>
            {formatDuration(elapsed)}
          </AppText>
          <AppText variant="small" center>
            {exercise.dose.kind === 'reps' && exercise.dose.sets > 1 ? 'Rest about 30 seconds between sets.' : 'Nice and controlled.'}
          </AppText>
          <View style={styles.repRow}>
            <AppText style={styles.repLabel}>Total reps done</AppText>
            <Stepper value={reps} onChange={setReps} min={0} max={500} label="reps" />
          </View>
        </View>
      )}

      <View style={styles.actions}>
        <Button label="Cancel" variant="secondary" onPress={cancelSession} />
        <Button label="Done" icon="check-bold" size="lg" onPress={finish} grow />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: space.md },
  activePanel: {
    padding: space.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
  },
  center: { alignItems: 'center', gap: space.md },
  bigTime: { fontSize: 46, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  switchText: { fontSize: 26, fontWeight: '800' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 22, height: 6, borderRadius: 3 },
  repRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    paddingTop: space.sm,
  },
  repLabel: { fontSize: 15, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
});
