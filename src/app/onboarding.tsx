/**
 * First run: what the app does, pick your challenge exercises, set your sleep
 * hours and reminder pace, then allow notifications.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChallengeOption } from '@/components/ChallengeOption';
import { LogoMark } from '@/components/LogoMark';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Row, Toggle } from '@/components/ui/Controls';
import { Icon, type IconName } from '@/components/ui/Icon';
import { TimePickerSheet } from '@/components/ui/TimePickerSheet';
import { categoryColors, colors, gradients, MAX_CONTENT_WIDTH, radius, space } from '@/constants/theme';
import { CALISTHENICS } from '@/data/exercises';
import { previewDay } from '@/lib/schedule';
import { formatClock, formatInterval, parseHHMM } from '@/lib/time';
import { selectionHaptic } from '@/services/feedback';
import { notificationsSupported, requestPermission } from '@/services/notifications';
import { useAppStore } from '@/store/useAppStore';

const STEPS = ['welcome', 'challenges', 'schedule', 'notifications'] as const;
type Step = (typeof STEPS)[number];

const PACES = [
  { id: 'light', label: 'Light', posture: 120, stretch: 180 },
  { id: 'balanced', label: 'Balanced', posture: 60, stretch: 120 },
  { id: 'keen', label: 'Keen', posture: 45, stretch: 90 },
] as const;

const FEATURES: { icon: IconName; color: string; title: string; text: string }[] = [
  {
    icon: 'human-handsup',
    color: categoryColors.posture,
    title: 'Posture checks',
    text: 'Gentle nudges to drop your shoulders, roll them back and sit tall.',
  },
  {
    icon: 'yoga',
    color: categoryColors.stretch,
    title: 'Stretch breaks',
    text: 'Neck, shoulders, back, hips and legs, with clear how-to steps.',
  },
  {
    icon: 'arm-flex-outline',
    color: categoryColors.calisthenics,
    title: 'A daily challenge',
    text: 'Simple calisthenics like incline push-ups, squats and lunges.',
  },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const settings = useAppStore((s) => s.settings);
  const setSleep = useAppStore((s) => s.setSleep);
  const setReminders = useAppStore((s) => s.setReminders);
  const toggleChallenge = useAppStore((s) => s.toggleChallenge);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const showToast = useAppStore((s) => s.showToast);
  const [step, setStep] = useState<Step>('welcome');
  const [picker, setPicker] = useState<'bedtime' | 'wake' | null>(null);
  const [asking, setAsking] = useState(false);

  const index = STEPS.indexOf(step);
  const { sleep, reminders, challengePool, feedback } = settings;
  const pace = PACES.find((p) => p.posture === reminders.posture.intervalMin && p.stretch === reminders.stretch.intervalMin);
  const preview = previewDay(sleep, reminders);
  const perDay = preview.slots.length + (preview.kickoff !== null ? 1 : 0) + (preview.nudge !== null ? 1 : 0);
  const challengeSlot = preview.slots.find((slot) => slot.kind === 'challenge');
  const challengeTime = challengeSlot ? challengeSlot.minute : null;

  const finish = () => {
    completeOnboarding();
    router.replace('/');
  };

  const next = () => {
    const nextStep = STEPS[index + 1];
    if (nextStep === 'notifications' && !notificationsSupported) {
      finish();
      return;
    }
    if (nextStep) setStep(nextStep);
  };
  const back = () => setStep(STEPS[Math.max(0, index - 1)]);

  const enableNotifications = async () => {
    setAsking(true);
    try {
      const result = await requestPermission();
      if (result !== 'granted') showToast('No worries. You can turn reminders on later in Reminders.');
    } finally {
      setAsking(false);
      finish();
    }
  };

  const onToggleChallenge = (id: string) => {
    if (challengePool.length === 1 && challengePool[0] === id) {
      showToast('Pick at least one.');
      return;
    }
    selectionHaptic(feedback);
    toggleChallenge(id);
  };

  let body: ReactNode;
  let footer: ReactNode;

  if (step === 'welcome') {
    body = (
      <View style={styles.welcome}>
        <View style={styles.logo}>
          <LogoMark size={128} />
        </View>
        <AppText variant="display" center>
          Limber Up
        </AppText>
        <AppText variant="bodyMuted" center style={styles.tagline}>
          Tiny moves, every day. Posture checks, stretches and one simple calisthenics challenge. Do all three and the day’s complete.
        </AppText>
        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.feature}>
              <View style={[styles.featureIcon, { backgroundColor: `${f.color}26` }]}>
                <Icon name={f.icon} size={24} color={f.color} />
              </View>
              <View style={styles.flex}>
                <AppText style={styles.featureTitle}>{f.title}</AppText>
                <AppText variant="small">{f.text}</AppText>
              </View>
            </View>
          ))}
          <View style={styles.feature}>
            <View style={[styles.featureIcon, { backgroundColor: colors.redWash }]}>
              <Icon name="fire" size={24} color={colors.red} />
            </View>
            <View style={styles.flex}>
              <AppText style={styles.featureTitle}>Streaks & progress</AppText>
              <AppText variant="small">Watch one set a day turn into three.</AppText>
            </View>
          </View>
        </View>
      </View>
    );
    footer = <Button label="Let’s go" iconRight="arrow-right" size="lg" onPress={next} />;
  } else if (step === 'challenges') {
    body = (
      <View style={styles.stepBody}>
        <AppText variant="title">Pick your challenges</AppText>
        <AppText variant="bodyMuted">
          These rotate as your daily calisthenics challenge, one a day. All low-intensity, all doable at home or work.
        </AppText>
        <View style={styles.list}>
          {CALISTHENICS.map((e) => (
            <ChallengeOption key={e.id} exercise={e} selected={challengePool.includes(e.id)} onPress={() => onToggleChallenge(e.id)} />
          ))}
        </View>
      </View>
    );
    footer = <Button label={`Next · ${challengePool.length} picked`} iconRight="arrow-right" size="lg" onPress={next} />;
  } else if (step === 'schedule') {
    body = (
      <View style={styles.stepBody}>
        <AppText variant="title">Your day</AppText>
        <AppText variant="bodyMuted">We’ll keep quiet while you sleep. You can fine-tune all of this later.</AppText>
        <Card>
          <Row
            label="Sleep mode"
            description="No reminders overnight."
            icon="weather-night"
            right={<Toggle label="Sleep mode" value={sleep.enabled} onChange={(v) => setSleep({ enabled: v })} />}
            last={!sleep.enabled}
          />
          {sleep.enabled ? (
            <>
              <Row
                label="Bedtime"
                icon="bed-outline"
                onPress={() => setPicker('bedtime')}
                right={<AppText style={styles.value}>{formatClock(parseHHMM(sleep.bedtime))}</AppText>}
              />
              <Row
                label="Wake up"
                icon="white-balance-sunny"
                onPress={() => setPicker('wake')}
                right={<AppText style={styles.value}>{formatClock(parseHHMM(sleep.wakeTime))}</AppText>}
                last
              />
            </>
          ) : null}
        </Card>

        <AppText variant="caption">Reminder pace</AppText>
        <View style={styles.paces}>
          {PACES.map((p) => {
            const selected = pace?.id === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => {
                  selectionHaptic(feedback);
                  setReminders({
                    posture: { ...reminders.posture, enabled: true, intervalMin: p.posture },
                    stretch: { ...reminders.stretch, enabled: true, intervalMin: p.stretch },
                  });
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${p.label}: posture check every ${formatInterval(p.posture)}, stretch every ${formatInterval(p.stretch)}`}
                style={[styles.pace, selected && styles.paceOn]}
              >
                <AppText style={styles.paceTitle}>{p.label}</AppText>
                <View style={styles.paceRow}>
                  <AppText style={styles.paceText}>Posture every</AppText>
                  <AppText style={styles.paceValue}>{formatInterval(p.posture)}</AppText>
                </View>
                <View style={styles.paceRow}>
                  <AppText style={styles.paceText}>Stretch every</AppText>
                  <AppText style={styles.paceValue}>{formatInterval(p.stretch)}</AppText>
                </View>
              </Pressable>
            );
          })}
        </View>
        <AppText variant="small" center>
          About {perDay} reminders a day
          {challengeTime !== null ? `, including your challenge at ${formatClock(challengeTime)}` : ''}. Change any of it later in
          Reminders.
        </AppText>
      </View>
    );
    footer = <Button label="Next" iconRight="arrow-right" size="lg" onPress={next} />;
  } else {
    body = (
      <View style={[styles.stepBody, styles.center]}>
        <View style={styles.bellWrap}>
          <LinearGradient colors={gradients.purple} style={styles.bell}>
            <Icon name="bell-ring-outline" size={48} color={colors.white} />
          </LinearGradient>
        </View>
        <AppText variant="title" center>
          Let us nudge you
        </AppText>
        <AppText variant="bodyMuted" center>
          Reminders are the whole trick: a posture reset when you’ve been hunched for an hour, a stretch when you’ve been sitting
          too long. Tap Done right from the notification.
        </AppText>
        <View style={styles.sampleNote}>
          <View style={styles.sampleHead}>
            <View style={styles.sampleIcon}>
              <Icon name="human-handsup" size={14} color={colors.white} />
            </View>
            <AppText style={styles.sampleApp}>LIMBER UP</AppText>
            <AppText style={styles.sampleTime}>now</AppText>
          </View>
          <AppText style={styles.sampleTitle}>Posture check 🧘</AppText>
          <AppText style={styles.sampleBody}>Drop your shoulders, roll them back ×3, tuck your chin. Sit tall.</AppText>
        </View>
      </View>
    );
    footer = (
      <View style={styles.footerStack}>
        <Button label="Turn on reminders" icon="bell-ring-outline" size="lg" loading={asking} onPress={() => void enableNotifications()} />
        <Button label="Maybe later" variant="ghost" onPress={finish} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        {index > 0 ? (
          <Pressable onPress={back} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn}>
            <Icon name="chevron-left" size={28} />
          </Pressable>
        ) : (
          <View style={styles.backBtn} />
        )}
        <View style={styles.dots} accessibilityLabel={`Step ${index + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <View key={s} style={[styles.dotStep, i === index && styles.dotStepOn, i < index && styles.dotStepDone]} />
          ))}
        </View>
        <View style={styles.backBtn} />
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>{body}</View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <View style={styles.inner}>{footer}</View>
      </View>

      <TimePickerSheet
        visible={picker !== null}
        title={picker === 'bedtime' ? 'Bedtime' : 'Wake-up time'}
        value={picker === 'bedtime' ? sleep.bedtime : sleep.wakeTime}
        onClose={() => setPicker(null)}
        onSave={(v) => {
          if (picker === 'bedtime') setSleep({ bedtime: v });
          else setSleep({ wakeTime: v });
          setPicker(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  center: { alignItems: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, height: 52 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 6 },
  dotStep: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.borderStrong },
  dotStepOn: { width: 24, backgroundColor: colors.purple },
  dotStepDone: { backgroundColor: colors.purpleDeep },
  scroll: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  inner: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  footerStack: { gap: space.xs },
  welcome: { alignItems: 'center', gap: space.md, paddingTop: space.lg },
  logo: { alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  tagline: { maxWidth: 420 },
  features: { alignSelf: 'stretch', gap: space.md, marginTop: space.lg },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  featureIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: 16, fontWeight: '700', marginBottom: 2 },
  stepBody: { gap: space.lg, paddingTop: space.md },
  list: { gap: space.sm },
  value: { fontSize: 16, fontWeight: '700', color: colors.purpleBright },
  paces: { flexDirection: 'row', gap: space.sm, marginTop: -space.sm },
  pace: {
    flex: 1,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  paceOn: { borderColor: colors.purple, backgroundColor: colors.purpleWash },
  paceTitle: { fontSize: 16, fontWeight: '800', marginBottom: 2 },
  paceRow: { marginTop: 2 },
  paceText: { fontSize: 12, lineHeight: 16, color: colors.textMuted },
  paceValue: { fontSize: 14, fontWeight: '700' },
  bellWrap: { marginTop: space.xl, marginBottom: space.sm },
  bell: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
  sampleNote: {
    alignSelf: 'stretch',
    marginTop: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    gap: 2,
  },
  sampleHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  sampleIcon: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: colors.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleApp: { flex: 1, fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: colors.textMuted },
  sampleTime: { fontSize: 11, color: colors.textDim },
  sampleTitle: { fontSize: 15, fontWeight: '700' },
  sampleBody: { fontSize: 14, lineHeight: 19, color: colors.textMuted },
});
