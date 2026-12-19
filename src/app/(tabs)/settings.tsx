/**
 * Reminders & settings: do not disturb, sleep mode, how often each kind of
 * reminder fires, daily goals, and how wins are celebrated.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { DayTimeline } from '@/components/DayTimeline';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Row, SectionHeader, Stepper, Toggle } from '@/components/ui/Controls';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TimePickerSheet } from '@/components/ui/TimePickerSheet';
import { categoryColors, categoryLabels, colors, radius, space } from '@/constants/theme';
import { useClock } from '@/hooks/useClock';
import { usePermission } from '@/hooks/usePermission';
import {
  isDndActive,
  isQuietMinute,
  MAX_CHALLENGE_TIMES,
  nextWakeTime,
  POSTURE_INTERVALS,
  previewDay,
  STRETCH_INTERVALS,
} from '@/lib/schedule';
import { formatClock, formatClockFromDate, formatInterval, parseHHMM } from '@/lib/time';
import { CATEGORIES } from '@/lib/types';
import { celebrate } from '@/services/feedback';
import { notificationsSupported, sendTestNotification } from '@/services/notifications';
import { GOAL_LIMITS, useAppStore } from '@/store/useAppStore';

type PickerTarget = { kind: 'bedtime' } | { kind: 'wake' } | { kind: 'challenge'; index: number } | { kind: 'add-challenge' };

const DND_OPTIONS = [
  { label: '30 min', minutes: 30 },
  { label: '1 hour', minutes: 60 },
  { label: '2 hours', minutes: 120 },
  { label: '4 hours', minutes: 240 },
] as const;

function confirmAction(title: string, message: string, confirmLabel: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

function suggestChallengeTime(existing: string[]): string {
  const candidates = ['12:30', '17:30', '10:00', '15:00', '19:00', '08:30'];
  return candidates.find((c) => !existing.includes(c)) ?? '12:00';
}

export default function SettingsScreen() {
  const now = useClock(30_000);
  const settings = useAppStore((s) => s.settings);
  const dnd = useAppStore((s) => s.dnd);
  const setDnd = useAppStore((s) => s.setDnd);
  const setSleep = useAppStore((s) => s.setSleep);
  const setReminders = useAppStore((s) => s.setReminders);
  const setGoal = useAppStore((s) => s.setGoal);
  const setFeedback = useAppStore((s) => s.setFeedback);
  const resetProgress = useAppStore((s) => s.resetProgress);
  const showToast = useAppStore((s) => s.showToast);
  const { permission, ask } = usePermission();
  const [picker, setPicker] = useState<PickerTarget | null>(null);
  const [testing, setTesting] = useState(false);

  const { sleep, reminders, goals, feedback } = settings;
  const preview = useMemo(() => previewDay(sleep, reminders), [sleep, reminders]);
  const dndOn = isDndActive(dnd, now);
  const wakeAt = nextWakeTime(new Date(now), sleep);

  const pickerProps = (() => {
    if (!picker) return null;
    switch (picker.kind) {
      case 'bedtime':
        return { title: 'Bedtime', value: sleep.bedtime, note: 'No reminders from bedtime until you wake up.' };
      case 'wake':
        return { title: 'Wake-up time', value: sleep.wakeTime, note: 'Reminders start again from here.' };
      case 'challenge':
        return { title: 'Challenge reminder', value: reminders.challenge.times[picker.index] ?? '12:30' };
      case 'add-challenge':
        return { title: 'Add a challenge reminder', value: suggestChallengeTime(reminders.challenge.times) };
    }
  })();

  const savePicked = (value: string) => {
    if (!picker) return;
    if (picker.kind === 'bedtime') setSleep({ bedtime: value });
    else if (picker.kind === 'wake') setSleep({ wakeTime: value });
    else {
      const times = [...reminders.challenge.times];
      if (picker.kind === 'challenge') times[picker.index] = value;
      else times.push(value);
      const unique = [...new Set(times)].sort().slice(0, MAX_CHALLENGE_TIMES);
      setReminders({ challenge: { ...reminders.challenge, times: unique, enabled: true } });
    }
    setPicker(null);
  };

  const removeChallengeTime = (index: number) => {
    const times = reminders.challenge.times.filter((_, i) => i !== index);
    setReminders({ challenge: { ...reminders.challenge, times, enabled: times.length > 0 && reminders.challenge.enabled } });
  };

  const sendTest = async () => {
    setTesting(true);
    try {
      const ok = await sendTestNotification();
      showToast(ok ? 'Test reminder coming in 5 seconds. Lock your phone to see it.' : 'Turn on notifications first.');
    } finally {
      setTesting(false);
    }
  };

  const dndText = dnd.indefinite
    ? 'Reminders are paused until you turn them back on.'
    : dnd.until
      ? `No reminders until ${formatClockFromDate(new Date(dnd.until))}${new Date(dnd.until).getDate() !== new Date(now).getDate() ? ' tomorrow' : ''}.`
      : '';

  return (
    <Screen title="Reminders" subtitle="When, how often, and when to stay quiet" withTabBar>
      {!notificationsSupported ? (
        <Card accent={colors.purple}>
          <View style={styles.notice}>
            <Icon name="cellphone" size={22} color={colors.purpleBright} />
            <AppText style={styles.flex} variant="small">
              Reminders are sent by the iPhone and Android app. Your settings here still shape your goals and streak.
            </AppText>
          </View>
        </Card>
      ) : permission === 'denied' || permission === 'undetermined' ? (
        <Card accent={colors.red}>
          <View style={styles.notice}>
            <Icon name="bell-alert-outline" size={22} color={colors.redBright} />
            <View style={styles.flex}>
              <AppText style={styles.noticeTitle}>Notifications are off</AppText>
              <AppText variant="small">
                {permission === 'denied'
                  ? 'Turn them on in your phone’s Settings so reminders can reach you.'
                  : 'Allow notifications so we can remind you to move.'}
              </AppText>
            </View>
          </View>
          <Button
            label={permission === 'denied' ? 'Open Settings' : 'Turn on notifications'}
            icon="bell-ring-outline"
            onPress={() => void ask()}
            style={styles.noticeButton}
          />
        </Card>
      ) : null}

      <SectionHeader title="Do not disturb" />
      <Card>
        {dndOn ? (
          <View style={styles.dndActive}>
            <Icon name="bell-off-outline" size={22} color={colors.purpleBright} />
            <AppText style={styles.flex}>{dndText}</AppText>
            <Button label="Resume" size="sm" variant="secondary" onPress={() => setDnd({ until: null, indefinite: false })} />
          </View>
        ) : (
          <AppText variant="small" style={styles.cardIntro}>
            In a meeting or at the movies? Pause every reminder for a while.
          </AppText>
        )}
        <View style={styles.chips}>
          {DND_OPTIONS.map((o) => (
            <Chip
              key={o.label}
              label={o.label}
              icon="timer-outline"
              onPress={() => setDnd({ until: now + o.minutes * 60_000, indefinite: false })}
              accessibilityLabel={`Pause reminders for ${o.label}`}
            />
          ))}
          {sleep.enabled ? (
            <Chip
              label="Until morning"
              icon="weather-night"
              onPress={() => setDnd({ until: wakeAt.getTime(), indefinite: false })}
              accessibilityLabel={`Pause reminders until ${formatClockFromDate(wakeAt)}`}
            />
          ) : null}
          <Chip
            label="Until I turn it off"
            icon="bell-off-outline"
            selected={dnd.indefinite}
            onPress={() => setDnd({ until: null, indefinite: true })}
          />
        </View>
      </Card>

      <SectionHeader title="Sleep mode" />
      <Card>
        <Row
          label="Sleep mode"
          description="No reminders overnight, every night."
          icon="weather-night"
          right={<Toggle label="Sleep mode" value={sleep.enabled} onChange={(v) => setSleep({ enabled: v })} />}
          last={!sleep.enabled}
        />
        {sleep.enabled ? (
          <>
            <Row
              label="Bedtime"
              icon="bed-outline"
              onPress={() => setPicker({ kind: 'bedtime' })}
              right={<AppText style={styles.value}>{formatClock(parseHHMM(sleep.bedtime))}</AppText>}
            />
            <Row
              label="Wake up"
              icon="white-balance-sunny"
              onPress={() => setPicker({ kind: 'wake' })}
              right={<AppText style={styles.value}>{formatClock(parseHHMM(sleep.wakeTime))}</AppText>}
              last
            />
          </>
        ) : (
          <View style={styles.warn}>
            <Icon name="alert-outline" size={16} color={colors.redBright} />
            <AppText variant="small" style={styles.flex}>
              With sleep mode off, reminders run around the clock.
            </AppText>
          </View>
        )}
      </Card>

      <SectionHeader title="How often" />
      <Card>
        <Row
          label="Posture checks"
          description="A quick shoulders-down, chin-tuck reset."
          icon="human-handsup"
          iconColor={categoryColors.posture}
          right={
            <Toggle
              label="Posture check reminders"
              value={reminders.posture.enabled}
              onChange={(v) => setReminders({ posture: { ...reminders.posture, enabled: v } })}
            />
          }
        >
          {reminders.posture.enabled ? (
            <View style={styles.chips}>
              {POSTURE_INTERVALS.map((m) => (
                <Chip
                  key={m}
                  compact
                  label={`Every ${formatInterval(m)}`}
                  selected={reminders.posture.intervalMin === m}
                  onPress={() => setReminders({ posture: { ...reminders.posture, intervalMin: m } })}
                />
              ))}
            </View>
          ) : null}
        </Row>

        <Row
          label="Stretch breaks"
          description="A stretch picked for the time of day."
          icon="yoga"
          iconColor={categoryColors.stretch}
          right={
            <Toggle
              label="Stretch reminders"
              value={reminders.stretch.enabled}
              onChange={(v) => setReminders({ stretch: { ...reminders.stretch, enabled: v } })}
            />
          }
        >
          {reminders.stretch.enabled ? (
            <View style={styles.chips}>
              {STRETCH_INTERVALS.map((m) => (
                <Chip
                  key={m}
                  compact
                  label={`Every ${formatInterval(m)}`}
                  selected={reminders.stretch.intervalMin === m}
                  onPress={() => setReminders({ stretch: { ...reminders.stretch, intervalMin: m } })}
                />
              ))}
            </View>
          ) : null}
        </Row>

        <Row
          label="Daily challenge"
          description="Your calisthenics challenge, at the times you choose."
          icon="arm-flex-outline"
          iconColor={categoryColors.calisthenics}
          right={
            <Toggle
              label="Daily challenge reminders"
              value={reminders.challenge.enabled}
              onChange={(v) =>
                setReminders({
                  challenge: {
                    ...reminders.challenge,
                    enabled: v,
                    times: v && reminders.challenge.times.length === 0 ? ['12:30'] : reminders.challenge.times,
                  },
                })
              }
            />
          }
        >
          {reminders.challenge.enabled ? (
            <View style={styles.chips}>
              {reminders.challenge.times.map((t, i) => {
                const quiet = isQuietMinute(parseHHMM(t), sleep);
                return (
                  <View key={t} style={[styles.timeChip, quiet && styles.timeChipQuiet]}>
                    <Pressable
                      onPress={() => setPicker({ kind: 'challenge', index: i })}
                      accessibilityRole="button"
                      accessibilityLabel={`Challenge reminder at ${formatClock(parseHHMM(t))}${quiet ? ', during sleep mode' : ''}. Change time`}
                      style={styles.timeChipMain}
                    >
                      <Icon name={quiet ? 'weather-night' : 'clock-outline'} size={15} color={quiet ? colors.redBright : colors.purpleBright} />
                      <AppText style={styles.timeChipText}>{formatClock(parseHHMM(t))}</AppText>
                    </Pressable>
                    <Pressable
                      onPress={() => removeChallengeTime(i)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove the ${formatClock(parseHHMM(t))} reminder`}
                      style={styles.timeChipRemove}
                    >
                      <Icon name="close" size={14} color={colors.textMuted} />
                    </Pressable>
                  </View>
                );
              })}
              {reminders.challenge.times.length < MAX_CHALLENGE_TIMES ? (
                <Chip compact label="Add time" icon="plus" onPress={() => setPicker({ kind: 'add-challenge' })} />
              ) : null}
            </View>
          ) : null}
          {reminders.challenge.enabled && reminders.challenge.times.some((t) => isQuietMinute(parseHHMM(t), sleep)) ? (
            <AppText variant="small" style={styles.warnText}>
              Times during sleep mode are skipped.
            </AppText>
          ) : null}
        </Row>

        <Row
          label="Morning kick-off"
          description="Shortly after you wake: today’s challenge and a nudge to start."
          icon="weather-sunset-up"
          right={
            <Toggle label="Morning kick-off" value={reminders.morningKickoff} onChange={(v) => setReminders({ morningKickoff: v })} />
          }
        />
        <Row
          label="Evening check-in"
          description="An hour before bed, only if today isn’t complete yet."
          icon="weather-sunset-down"
          right={<Toggle label="Evening check-in" value={reminders.eveningNudge} onChange={(v) => setReminders({ eveningNudge: v })} />}
          last
        />
      </Card>

      <SectionHeader title="Your day of reminders" />
      <Card>
        <DayTimeline preview={preview} />
        {preview.capped ? (
          <View style={styles.warn}>
            <Icon name="information-outline" size={16} color={colors.purpleBright} />
            <AppText variant="small" style={styles.flex}>
              Phones cap how many reminders an app can schedule, so posture checks are spaced every{' '}
              {formatInterval(preview.postureIntervalUsed)} to fit.
            </AppText>
          </View>
        ) : null}
        {notificationsSupported && permission === 'granted' ? (
          <Button
            label="Send a test reminder"
            icon="bell-ring-outline"
            variant="secondary"
            size="sm"
            loading={testing}
            onPress={() => void sendTest()}
            style={styles.testButton}
          />
        ) : null}
      </Card>

      <SectionHeader title="Daily goals" />
      <Card>
        <AppText variant="small" style={styles.cardIntro}>
          Hit all three to complete the day and grow your streak. Changes apply from today; past days keep their goals.
        </AppText>
        {CATEGORIES.map((c, i) => (
          <Row
            key={c}
            label={categoryLabels[c].title}
            icon={c === 'posture' ? 'human-handsup' : c === 'stretch' ? 'yoga' : 'arm-flex-outline'}
            iconColor={categoryColors[c]}
            right={
              <Stepper
                label={`${categoryLabels[c].title} per day`}
                value={goals[c]}
                min={GOAL_LIMITS[c].min}
                max={GOAL_LIMITS[c].max}
                onChange={(v) => setGoal(c, v)}
              />
            }
            last={i === CATEGORIES.length - 1}
          />
        ))}
      </Card>

      <SectionHeader title="Encouragement" />
      <Card>
        <Row
          label="Chime"
          description="A little bell when you finish something."
          icon="bell-outline"
          right={<Toggle label="Chime" value={feedback.chime} onChange={(v) => setFeedback({ chime: v })} />}
        />
        <Row
          label="Haptics"
          description="A tap you can feel on each win."
          icon="vibrate"
          right={<Toggle label="Haptics" value={feedback.haptics} onChange={(v) => setFeedback({ haptics: v })} />}
        />
        <Row
          label="Spoken cheers"
          description="Read the encouragement out loud."
          icon="account-voice"
          right={<Toggle label="Spoken cheers" value={feedback.voice} onChange={(v) => setFeedback({ voice: v })} />}
          last
        />
        <Button
          label="Try it"
          icon="party-popper"
          variant="ghost"
          size="sm"
          onPress={() => celebrate('goal', 'Nice work. That’s how it’s done.', feedback)}
        />
      </Card>

      <SectionHeader title="Exercises" />
      <Card>
        <Row
          label="My daily challenges"
          description={`${settings.challengePool.length} exercise${settings.challengePool.length === 1 ? '' : 's'} in rotation`}
          icon="star-outline"
          onPress={() => router.push('/challenges')}
          last
        />
      </Card>

      <SectionHeader title="Your data" />
      <Card>
        <AppText variant="small" style={styles.cardIntro}>
          Everything is stored on this device only. No account, no tracking.
        </AppText>
        <Button
          label="Reset progress"
          icon="delete-outline"
          variant="danger"
          size="sm"
          onPress={() =>
            confirmAction(
              'Reset all progress?',
              'This clears your history, streak and personal bests. Your settings stay as they are.',
              'Reset',
              () => {
                resetProgress();
                showToast('Progress reset. Fresh start!');
              },
            )
          }
        />
      </Card>

      <View style={styles.about}>
        <AppText variant="small" center>
          Limber Up · General fitness guidance, not medical advice.
        </AppText>
        <AppText variant="small" center>
          Stop if anything hurts, and check with a health professional if you have an injury or condition.
        </AppText>
      </View>

      {pickerProps ? (
        <TimePickerSheet
          visible
          title={pickerProps.title}
          value={pickerProps.value}
          note={'note' in pickerProps ? pickerProps.note : undefined}
          onClose={() => setPicker(null)}
          onSave={savePicked}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  noticeTitle: { fontSize: 16, fontWeight: '700', marginBottom: 2 },
  noticeButton: { marginTop: space.md },
  cardIntro: { marginBottom: space.sm },
  dndActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.purpleWash,
    marginBottom: space.md,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  value: { fontSize: 16, fontWeight: '700', color: colors.purpleBright },
  warn: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, paddingTop: space.sm },
  warnText: { color: colors.redBright },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
  timeChipQuiet: { borderColor: colors.redDeep },
  timeChipMain: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 12, paddingRight: 6, height: 34 },
  timeChipText: { fontSize: 14, fontWeight: '700' },
  timeChipRemove: { height: 34, paddingHorizontal: 10, justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: colors.borderStrong },
  testButton: { marginTop: space.md, alignSelf: 'flex-start' },
  about: { gap: space.xs, paddingVertical: space.lg },
});
