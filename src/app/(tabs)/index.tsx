import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { categoryOf, ExerciseIcon } from '@/components/ExerciseCard';
import { ProgressRings, RingLegend } from '@/components/ProgressRings';
import { StreakBadge } from '@/components/StreakBadge';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SectionHeader } from '@/components/ui/Controls';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { categoryColors, categoryLabels, colors, radius, space } from '@/constants/theme';
import { BODY_AREA_LABEL, formatDose, formatEstimate, getExercise, STRETCHES, targetReps } from '@/data/exercises';
import { useClock } from '@/hooks/useClock';
import { usePermission } from '@/hooks/usePermission';
import { useToday } from '@/hooks/useToday';
import { categoriesDone } from '@/lib/progress';
import { isDndActive, isQuietAt, nextPlannedItem, nextWakeTime } from '@/lib/schedule';
import { suggestStretch } from '@/lib/suggest';
import { formatClockFromDate, formatDuration, formatLongDate, greetingFor, minuteOfDay } from '@/lib/time';
import type { Category } from '@/lib/types';
import { tapHaptic } from '@/services/feedback';
import { notificationsSupported, planFromState } from '@/services/notifications';
import { useAppStore } from '@/store/useAppStore';

const KIND_LABEL: Record<string, string> = {
  posture: 'Posture check',
  stretch: 'Stretch break',
  challenge: 'Daily challenge',
  kickoff: 'Morning kick-off',
  nudge: 'Evening check-in',
  snooze: 'Snoozed reminder',
};

function CountPill({ category, done, goal }: { category: Category; done: number; goal: number }) {
  const met = done >= goal;
  return (
    <View style={[styles.countPill, met && { backgroundColor: `${categoryColors[category]}33` }]}>
      {met ? <Icon name="check" size={13} color={colors.text} /> : null}
      <AppText style={styles.countText}>
        {done}/{goal}
      </AppText>
    </View>
  );
}

function StatusLine({ now }: { now: number }) {
  const settings = useAppStore((s) => s.settings);
  const dnd = useAppStore((s) => s.dnd);
  const logs = useAppStore((s) => s.logs);
  const archive = useAppStore((s) => s.archive);
  const dayGoals = useAppStore((s) => s.dayGoals);
  const snoozes = useAppStore((s) => s.snoozes);
  const challengeOverrides = useAppStore((s) => s.challengeOverrides);
  const { permission, ask } = usePermission();

  const status = useMemo((): { icon: IconName; text: string; tone: 'normal' | 'muted' | 'warn' } => {
    const date = new Date(now);
    if (!notificationsSupported) return { icon: 'cellphone', text: 'Reminders work in the phone app', tone: 'muted' };
    if (dnd.indefinite) return { icon: 'bell-off-outline', text: 'Reminders paused until you turn them back on', tone: 'muted' };
    if (isDndActive(dnd, now) && dnd.until) {
      return { icon: 'bell-off-outline', text: `Do not disturb until ${formatClockFromDate(new Date(dnd.until))}`, tone: 'muted' };
    }
    if (isQuietAt(date, settings.sleep)) {
      return { icon: 'weather-night', text: `Sleep mode until ${formatClockFromDate(nextWakeTime(date, settings.sleep))}`, tone: 'muted' };
    }
    const plan = planFromState({ settings, dnd, logs, archive, dayGoals, snoozes, challengeOverrides }, date);
    const next = nextPlannedItem(plan, date);
    if (!next) return { icon: 'bell-outline', text: 'No reminders scheduled', tone: 'muted' };
    return {
      icon: 'bell-ring-outline',
      text: `Next: ${KIND_LABEL[next.item.kind] ?? 'Reminder'} at ${formatClockFromDate(new Date(next.at))}`,
      tone: 'normal',
    };
  }, [now, settings, dnd, logs, archive, dayGoals, snoozes, challengeOverrides]);

  if (notificationsSupported && (permission === 'denied' || permission === 'undetermined')) {
    return (
      <Pressable onPress={ask} style={[styles.status, styles.statusWarn]} accessibilityRole="button">
        <Icon name="bell-alert-outline" size={16} color={colors.redBright} />
        <AppText style={styles.statusText}>
          {permission === 'denied' ? 'Notifications are off. Tap to open Settings' : 'Tap to turn on reminders'}
        </AppText>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={() => router.navigate('/settings')} style={styles.status} accessibilityRole="button" accessibilityLabel={`${status.text}. Open reminder settings`}>
      <Icon name={status.icon} size={16} color={status.tone === 'normal' ? colors.purpleBright : colors.textDim} />
      <AppText style={[styles.statusText, status.tone === 'muted' && { color: colors.textMuted }]} numberOfLines={1}>
        {status.text}
      </AppText>
      <Icon name="chevron-right" size={16} color={colors.textDim} />
    </Pressable>
  );
}

function ActiveSessionBanner({ now }: { now: number }) {
  const session = useAppStore((s) => s.activeSession);
  if (!session) return null;
  const ex = getExercise(session.exerciseId);
  const label = ex ? ex.name : session.category === 'posture' ? 'Posture reset' : 'Exercise';
  const elapsed = Math.max(0, (now - session.startedAt) / 1000);
  return (
    <Pressable
      onPress={() => (ex ? router.push({ pathname: '/exercise/[id]', params: { id: ex.id } }) : router.push('/posture'))}
      style={[styles.banner, { borderColor: categoryColors[session.category] }]}
      accessibilityRole="button"
      accessibilityLabel={`${label} in progress. Open to finish`}
    >
      <View style={[styles.liveDot, { backgroundColor: categoryColors[session.category] }]} />
      <View style={styles.flex}>
        <AppText variant="caption">In progress</AppText>
        <AppText style={styles.bannerTitle}>{label}</AppText>
      </View>
      <AppText style={styles.bannerTime}>{formatDuration(elapsed)}</AppText>
      <View style={styles.bannerBtn}>
        <AppText style={styles.bannerBtnText}>Finish</AppText>
      </View>
    </Pressable>
  );
}

export default function TodayScreen() {
  const now = useClock(1000);
  const today = useToday(now);
  const feedback = useAppStore((s) => s.settings.feedback);
  const startSession = useAppStore((s) => s.startSession);
  const complete = useAppStore((s) => s.completeActivity);
  const undoLog = useAppStore((s) => s.undoLog);
  const [stretchSalt, setStretchSalt] = useState(0);

  const date = new Date(now);
  const minute = minuteOfDay(date);
  const hourBucket = Math.floor(minute / 60);
  const stretch = useMemo(
    () => suggestStretch(STRETCHES, today.todayKey, hourBucket * 60, stretchSalt),
    [today.todayKey, hourBucket, stretchSalt],
  );
  const challenge = today.challenge;
  const { counts, goals, streak } = today;
  const done = categoriesDone(counts, goals);

  const startExercise = (id: string) => {
    const ex = getExercise(id);
    if (!ex) return;
    startSession(categoryOf(ex), ex.id);
    tapHaptic(feedback);
    router.push({ pathname: '/exercise/[id]', params: { id: ex.id } });
  };

  return (
    <Screen withTabBar>
      <View style={styles.header}>
        <View style={styles.flex}>
          <AppText variant="small">{greetingFor(date)}</AppText>
          <AppText variant="title" accessibilityRole="header">
            {formatLongDate(today.todayKey)}
          </AppText>
        </View>
        <StreakBadge streak={streak.current} atRisk={streak.atRisk} />
      </View>

      <StatusLine now={now} />

      <Card hero>
        <View style={styles.heroRow}>
          <ProgressRings counts={counts} goals={goals} size={150} stroke={13}>
            {today.complete ? (
              <Icon name="check-bold" size={34} color={colors.text} />
            ) : (
              <>
                <AppText style={styles.ringBig}>{done}/3</AppText>
                <AppText style={styles.ringSmall}>goals</AppText>
              </>
            )}
          </ProgressRings>
          <RingLegend counts={counts} goals={goals} />
        </View>
        <View style={styles.heroFoot}>
          <Icon name={today.complete ? 'fire' : 'flag-checkered'} size={18} color={today.complete ? colors.redBright : colors.purpleBright} />
          <AppText style={styles.heroFootText}>
            {today.complete
              ? `Day complete! ${streak.current}-day streak. Anything extra is a bonus.`
              : streak.atRisk
                ? `Finish all three to keep your ${streak.current}-day streak going.`
                : 'Tick off all three to complete the day and start a streak.'}
          </AppText>
        </View>
      </Card>

      <ActiveSessionBanner now={now} />

      <SectionHeader title="Posture" />
      <Card accent={categoryColors.posture}>
        <View style={styles.cardTop}>
          <View style={[styles.iconTile, { backgroundColor: `${categoryColors.posture}26` }]}>
            <Icon name="human-male-height-variant" size={26} color={categoryColors.posture} />
          </View>
          <View style={styles.flex}>
            <AppText style={styles.cardTitle}>Posture reset</AppText>
            <AppText variant="small">Drop, roll, tuck, stack. A guided 50-second reset.</AppText>
          </View>
          <CountPill category="posture" done={counts.posture} goal={goals.posture} />
        </View>
        <View style={styles.actions}>
          <Button label="Start reset" icon="play" onPress={() => router.push('/posture')} grow />
          <Button
            label="Did it"
            icon="check"
            variant="secondary"
            onPress={() => complete({ category: 'posture', exerciseId: 'quick-reset' })}
            accessibilityHint="Logs a posture check without the guide"
          />
        </View>
      </Card>

      <SectionHeader
        title="Today's challenge"
        action={
          <Pressable onPress={() => router.push('/challenges')} hitSlop={8} accessibilityRole="button">
            <AppText style={styles.link}>My challenges</AppText>
          </Pressable>
        }
      />
      {challenge ? (
        <Card accent={categoryColors.calisthenics} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: challenge.id } })} accessibilityLabel={`Today's challenge: ${challenge.name}. Open details`}>
          <View style={styles.cardTop}>
            <ExerciseIcon exercise={challenge} size={48} />
            <View style={styles.flex}>
              <AppText style={styles.cardTitle}>{challenge.name}</AppText>
              <AppText variant="small">
                {formatDose(challenge.dose)} · {formatEstimate(challenge.dose)}
              </AppText>
            </View>
            <CountPill category="calisthenics" done={counts.calisthenics} goal={goals.calisthenics} />
          </View>
          <AppText variant="bodyMuted" style={styles.summary}>
            {challenge.summary}
          </AppText>
          <View style={styles.actions}>
            <Button label={counts.calisthenics > 0 ? 'Go again' : 'Start'} icon="play" onPress={() => startExercise(challenge.id)} grow />
            <Button label="Swap" icon="swap-horizontal" variant="secondary" onPress={() => router.push('/pick')} />
          </View>
          <Pressable
            onPress={() =>
              complete({ category: 'calisthenics', exerciseId: challenge.id, reps: targetReps(challenge.dose) ?? undefined })
            }
            hitSlop={8}
            style={styles.quickLog}
            accessibilityRole="button"
          >
            <AppText style={styles.link}>Already done? Log it</AppText>
          </Pressable>
        </Card>
      ) : (
        <Card onPress={() => router.push('/challenges')}>
          <AppText>Pick some calisthenics for your daily challenge rotation.</AppText>
        </Card>
      )}

      <SectionHeader
        title="Stretch break"
        action={
          <Pressable onPress={() => router.navigate('/library')} hitSlop={8} accessibilityRole="button">
            <AppText style={styles.link}>All stretches</AppText>
          </Pressable>
        }
      />
      <Card accent={categoryColors.stretch} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: stretch.id } })} accessibilityLabel={`Suggested stretch: ${stretch.name}. Open details`}>
        <View style={styles.cardTop}>
          <ExerciseIcon exercise={stretch} size={48} />
          <View style={styles.flex}>
            <AppText style={styles.cardTitle}>{stretch.name}</AppText>
            <AppText variant="small">
              {formatDose(stretch.dose)} · {stretch.targets.slice(0, 2).map((t) => BODY_AREA_LABEL[t]).join(' & ')}
            </AppText>
          </View>
          <CountPill category="stretch" done={counts.stretch} goal={goals.stretch} />
        </View>
        <AppText variant="bodyMuted" style={styles.summary}>
          {stretch.summary}
        </AppText>
        <View style={styles.actions}>
          <Button label="Start" icon="play" onPress={() => startExercise(stretch.id)} grow />
          <Button label="Shuffle" icon="shuffle-variant" variant="secondary" onPress={() => setStretchSalt((s) => s + 1)} />
        </View>
      </Card>

      {today.todayLogs.length > 0 ? (
        <>
          <SectionHeader title="Done today" />
          <Card padded={false}>
            {today.todayLogs.slice(0, 12).map((log, i) => {
              const ex = getExercise(log.exerciseId);
              const name = ex?.name ?? (log.category === 'posture' ? 'Posture reset' : categoryLabels[log.category].short);
              return (
                <View key={log.id} style={[styles.logRow, i > 0 && styles.logDivider]}>
                  <View style={[styles.logDot, { backgroundColor: categoryColors[log.category] }]} />
                  <View style={styles.flex}>
                    <AppText style={styles.logName}>{name}</AppText>
                    <AppText variant="small">
                      {formatClockFromDate(new Date(log.completedAt))}
                      {log.reps ? ` · ${log.reps} reps` : ''}
                      {log.durationSec ? ` · ${formatDuration(log.durationSec)}` : ''}
                    </AppText>
                  </View>
                  <Pressable
                    onPress={() => undoLog(log.id)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${name} at ${formatClockFromDate(new Date(log.completedAt))}`}
                    style={styles.undo}
                  >
                    <Icon name="close" size={16} color={colors.textDim} />
                  </Pressable>
                </View>
              );
            })}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: -space.sm,
  },
  statusWarn: { borderColor: colors.redDeep, backgroundColor: colors.redWash },
  statusText: { flex: 1, fontSize: 13, fontWeight: '600' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  // Sized to sit inside the innermost ring without touching it.
  ringBig: { fontSize: 24, lineHeight: 27, fontWeight: '800' },
  ringSmall: { fontSize: 10, lineHeight: 12, fontWeight: '700', color: colors.textDim, textTransform: 'uppercase', letterSpacing: 0.8 },
  heroFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.lg,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
  },
  heroFootText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.textMuted },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1.5,
  },
  liveDot: { width: 10, height: 10, borderRadius: 5 },
  bannerTitle: { fontSize: 16, fontWeight: '700' },
  bannerTime: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  bannerBtn: { paddingHorizontal: 14, height: 34, borderRadius: radius.pill, backgroundColor: colors.purple, justifyContent: 'center' },
  bannerBtnText: { fontSize: 14, fontWeight: '800', color: colors.white },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  iconTile: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 17, fontWeight: '800' },
  summary: { marginTop: space.md, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceHigh,
  },
  countText: { fontSize: 13, fontWeight: '800' },
  link: { fontSize: 13, fontWeight: '700', color: colors.purpleBright },
  quickLog: { alignSelf: 'center', marginTop: space.md },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  logDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong },
  logDot: { width: 8, height: 8, borderRadius: 4 },
  logName: { fontSize: 15, fontWeight: '600' },
  undo: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh },
});
