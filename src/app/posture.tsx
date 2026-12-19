/**
 * Guided posture reset: a quick physical reset (drop the shoulders, roll them,
 * squeeze, chin tuck, stack up, breathe) that advances on its own, then a short
 * check of how you're set up. Finishing logs a posture check.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Controls';
import { Icon } from '@/components/ui/Icon';
import { categoryColors, categoryTracks, colors, gradients, MAX_CONTENT_WIDTH, NATIVE_DRIVER, radius, space } from '@/constants/theme';
import { POSTURE_CHECKLIST, POSTURE_STEPS, type PostureMode, type PostureStep } from '@/data/posture';
import { cue, selectionHaptic } from '@/services/feedback';
import { dismissPresented } from '@/services/notifications';
import { useAppStore } from '@/store/useAppStore';

const COLOR = categoryColors.posture;

interface Timer {
  index: number;
  elapsedMs: number;
  done: boolean;
}

const START: Timer = { index: 0, elapsedMs: 0, done: false };

function advance(prev: Timer, deltaMs: number, steps: PostureStep[]): Timer {
  if (prev.done) return prev;
  const elapsedMs = prev.elapsedMs + deltaMs;
  if (elapsedMs < steps[prev.index].seconds * 1000) return { ...prev, elapsedMs };
  if (prev.index >= steps.length - 1) return { index: prev.index, elapsedMs: 0, done: true };
  return { index: prev.index + 1, elapsedMs: 0, done: false };
}

function Pulse({ breathing }: { breathing: boolean }) {
  const [scale] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const duration = breathing ? 4000 : 1600;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(scale, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scale, breathing]);
  return (
    <Animated.View
      style={[
        styles.pulse,
        {
          opacity: scale.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.55] }),
          transform: [{ scale: scale.interpolate({ inputRange: [0, 1], outputRange: [0.85, breathing ? 1.25 : 1.08] }) }],
        },
      ]}
    />
  );
}

export default function PostureScreen() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const insets = useSafeAreaInsets();
  const feedback = useAppStore((s) => s.settings.feedback);
  const complete = useAppStore((s) => s.completeActivity);
  const [mode, setMode] = useState<PostureMode>('seated');
  const [timer, setTimer] = useState<Timer>(START);
  const [paused, setPaused] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const startedAt = useRef<number | null>(null);

  const steps = POSTURE_STEPS[mode];
  const stepIndex = timer.index;
  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const stepMs = step.seconds * 1000;
  const elapsedMs = timer.elapsedMs;
  const phase = timer.done ? 'check' : 'steps';

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  // Tick the clock; the pure advance() moves on to the next step when one runs out.
  useEffect(() => {
    if (timer.done || paused) return;
    let last = Date.now();
    const id = setInterval(() => {
      const t = Date.now();
      const delta = t - last;
      last = t;
      setTimer((prev) => advance(prev, delta, steps));
    }, 100);
    return () => clearInterval(id);
  }, [timer.done, paused, steps]);

  // A tick + tap each time the routine moves on.
  useEffect(() => {
    if (timer.index > 0 || timer.done) cue(feedback);
  }, [timer.index, timer.done, feedback]);

  const goTo = (index: number) => {
    if (index >= steps.length) setTimer({ index: steps.length - 1, elapsedMs: 0, done: true });
    else setTimer({ index: Math.max(0, index), elapsedMs: 0, done: false });
  };

  const switchMode = (m: PostureMode) => {
    setMode(m);
    setTimer(START);
    setTicked([]);
  };

  const finish = () => {
    const began = startedAt.current ?? Date.now();
    complete({
      category: 'posture',
      exerciseId: `reset-${mode}`,
      durationSec: (Date.now() - began) / 1000,
      startedAt: began,
    });
    void dismissPresented('posture');
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const remaining = Math.ceil((stepMs - elapsedMs) / 1000);
  const totalLeft = steps.slice(stepIndex + 1).reduce((s, x) => s + x.seconds, 0) + Math.max(0, remaining);
  const checklist = POSTURE_CHECKLIST[mode];

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom + space.lg }]}>
      <LinearGradient colors={['#1D1233', colors.bg, colors.bg]} style={StyleSheet.absoluteFill} />
      <View style={styles.inner}>
        <View style={styles.top}>
          <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close posture reset" style={styles.closeBtn}>
            <Icon name="close" size={24} />
          </Pressable>
          <AppText style={styles.topTitle}>Posture reset</AppText>
          <View style={styles.closeBtn} />
        </View>

        <Segmented
          label="Position"
          value={mode}
          onChange={switchMode}
          options={[
            { value: 'seated', label: 'Sitting' },
            { value: 'standing', label: 'Standing' },
          ]}
        />

        {phase === 'steps' ? (
          <View style={styles.stage}>
            <View style={styles.progressDots} accessibilityElementsHidden>
              {steps.map((s, i) => (
                <View key={s.id} style={[styles.progressDot, { backgroundColor: i <= stepIndex ? COLOR : categoryTracks.posture }]} />
              ))}
            </View>
            <AppText variant="small" center>
              Step {stepIndex + 1} of {steps.length} · {totalLeft} s left
            </AppText>

            <View style={styles.iconStage}>
              <Pulse breathing={step.id === 'breathe'} />
              <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.iconCircle}>
                <Icon name={step.icon} size={64} color={colors.white} />
              </LinearGradient>
            </View>

            <AppText style={styles.stepTitle} center accessibilityRole="header" accessibilityLiveRegion="polite">
              {step.title}
            </AppText>
            <AppText variant="bodyMuted" center style={styles.cue}>
              {step.cue}
            </AppText>

            <View style={styles.timerTrack}>
              <View style={[styles.timerFill, { width: `${Math.min(100, (elapsedMs / stepMs) * 100)}%` }]} />
            </View>

            <View style={styles.controls}>
              <Pressable
                onPress={() => goTo(stepIndex - 1)}
                disabled={stepIndex === 0}
                accessibilityRole="button"
                accessibilityLabel="Previous step"
                style={[styles.roundBtn, stepIndex === 0 && styles.disabled]}
              >
                <Icon name="skip-previous" size={26} />
              </Pressable>
              <Pressable
                onPress={() => {
                  selectionHaptic(feedback);
                  setPaused((p) => !p);
                }}
                accessibilityRole="button"
                accessibilityLabel={paused ? 'Resume' : 'Pause'}
                style={[styles.roundBtn, styles.playBtn]}
              >
                <Icon name={paused ? 'play' : 'pause'} size={32} color={colors.white} />
              </Pressable>
              <Pressable onPress={() => goTo(stepIndex + 1)} accessibilityRole="button" accessibilityLabel="Next step" style={styles.roundBtn}>
                <Icon name="skip-next" size={26} />
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.stage}>
            <View style={styles.checkHeader}>
              <Icon name="clipboard-check-outline" size={30} color={COLOR} />
              <AppText variant="title" center accessibilityRole="header">
                Quick check
              </AppText>
              <AppText variant="bodyMuted" center>
                Tap what’s true right now. Adjust anything that isn’t.
              </AppText>
            </View>
            <View style={styles.checklist}>
              {checklist.map((item) => {
                const on = ticked.includes(item);
                return (
                  <Pressable
                    key={item}
                    onPress={() => {
                      selectionHaptic(feedback);
                      setTicked((t) => (on ? t.filter((x) => x !== item) : [...t, item]));
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    style={[styles.checkRow, on && styles.checkRowOn]}
                  >
                    <View style={[styles.checkBox, on && styles.checkBoxOn]}>{on ? <Icon name="check-bold" size={14} color={colors.white} /> : null}</View>
                    <AppText style={styles.checkText}>{item}</AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.footer}>
          {phase === 'check' ? (
            <Button label="Done: log posture check" icon="check-bold" size="lg" onPress={finish} />
          ) : (
            <Button label="Done" icon="check-bold" variant="secondary" onPress={finish} accessibilityHint="Finishes early and logs the posture check" />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  inner: { flex: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space.lg, gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 48 },
  closeBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 16, fontWeight: '700', color: colors.textMuted },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  progressDots: { flexDirection: 'row', gap: 6 },
  progressDot: { width: 28, height: 6, borderRadius: 3 },
  iconStage: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center', marginVertical: space.md },
  pulse: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: COLOR },
  iconCircle: { width: 136, height: 136, borderRadius: 68, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  cue: { fontSize: 17, lineHeight: 25, maxWidth: 420 },
  timerTrack: { width: '70%', height: 6, borderRadius: 3, backgroundColor: categoryTracks.posture, overflow: 'hidden', marginTop: space.md },
  timerFill: { height: '100%', borderRadius: 3, backgroundColor: COLOR },
  controls: { flexDirection: 'row', alignItems: 'center', gap: space.xl, marginTop: space.lg },
  roundBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  playBtn: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.purple, borderColor: colors.purple },
  disabled: { opacity: 0.35 },
  checkHeader: { alignItems: 'center', gap: space.sm },
  checklist: { alignSelf: 'stretch', gap: space.sm, marginTop: space.md },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  checkRowOn: { borderColor: COLOR, backgroundColor: 'rgba(122, 106, 245, 0.12)' },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { backgroundColor: COLOR, borderColor: COLOR },
  checkText: { flex: 1, fontSize: 15, fontWeight: '600' },
  footer: { gap: space.sm },
});
