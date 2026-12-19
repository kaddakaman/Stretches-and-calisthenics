import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TrendBars } from '@/components/charts/TrendBars';
import { categoryOf, ExerciseIcon } from '@/components/ExerciseCard';
import { SessionPanel } from '@/components/SessionPanel';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { SectionHeader } from '@/components/ui/Controls';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { categoryColors, colors, radius, space } from '@/constants/theme';
import {
  BODY_AREA_LABEL,
  DIFFICULTY_LABEL,
  formatDose,
  formatEstimate,
  getExercise,
} from '@/data/exercises';
import { useClock } from '@/hooks/useClock';
import { exerciseHistory } from '@/lib/progress';
import { dateKey, formatShortDate } from '@/lib/time';
import { useAppStore } from '@/store/useAppStore';

function TopBar({ title }: { title?: string }) {
  return (
    <View style={styles.topBar}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={styles.backBtn}
      >
        <Icon name="chevron-left" size={26} />
      </Pressable>
      {title ? (
        <AppText style={styles.topTitle} numberOfLines={1}>
          {title}
        </AppText>
      ) : null}
    </View>
  );
}

function BulletList({ items, icon, color }: { items: string[]; icon: 'check' | 'close'; color: string }) {
  return (
    <View style={styles.bullets}>
      {items.map((item) => (
        <View key={item} style={styles.bulletRow}>
          <View style={[styles.bulletIcon, { backgroundColor: `${color}22` }]}>
            <Icon name={icon} size={13} color={color} />
          </View>
          <AppText style={styles.bulletText}>{item}</AppText>
        </View>
      ))}
    </View>
  );
}

export default function ExerciseScreen() {
  const { id, autostart } = useLocalSearchParams<{ id: string; autostart?: string }>();
  const exercise = getExercise(id);
  const logs = useAppStore((s) => s.logs);
  const pool = useAppStore((s) => s.settings.challengePool);
  const toggleChallenge = useAppStore((s) => s.toggleChallenge);
  const now = useClock();
  const todayKey = dateKey(new Date(now));
  const insets = useSafeAreaInsets();

  const history = useMemo(() => (exercise ? exerciseHistory(logs, exercise.id) : []), [logs, exercise]);

  if (!exercise) {
    return (
      <Screen topBar={<TopBar />}>
        <AppText>That exercise couldn’t be found.</AppText>
        <Button label="Back to library" onPress={() => router.replace('/library')} />
      </Screen>
    );
  }

  const category = categoryOf(exercise);
  const color = categoryColors[category];
  const doneToday = history.find((h) => h.key === todayKey)?.sets ?? 0;
  const easier = getExercise(exercise.easierId);
  const harder = getExercise(exercise.harderId);
  const inPool = pool.includes(exercise.id);
  const recent = history.slice(-14);
  const useReps = exercise.dose.kind === 'reps' && recent.some((h) => h.reps > 0);
  const totalTimes = history.reduce((sum, h) => sum + h.sets, 0);

  return (
    <Screen topBar={<TopBar title={exercise.name} />} contentStyle={{ paddingBottom: insets.bottom + space.xxl }}>
      <View style={styles.hero}>
        <ExerciseIcon exercise={exercise} size={64} />
        <View style={styles.flex}>
          <AppText variant="caption" color={colors.textMuted}>
            {category === 'stretch' ? 'Stretch' : 'Calisthenics'} · {DIFFICULTY_LABEL[exercise.difficulty]}
          </AppText>
          <AppText variant="title" accessibilityRole="header">
            {exercise.name}
          </AppText>
        </View>
      </View>

      <AppText variant="bodyMuted">{exercise.summary}</AppText>

      <View style={styles.facts}>
        <View style={styles.fact}>
          <Icon name="repeat" size={18} color={color} />
          <AppText style={styles.factText}>{formatDose(exercise.dose)}</AppText>
        </View>
        <View style={styles.fact}>
          <Icon name="timer-outline" size={18} color={color} />
          <AppText style={styles.factText}>{formatEstimate(exercise.dose)}</AppText>
        </View>
        {exercise.equipment ? (
          <View style={styles.fact}>
            <Icon name="tools" size={18} color={color} />
            <AppText style={styles.factText}>{exercise.equipment}</AppText>
          </View>
        ) : null}
      </View>

      <View style={styles.chips}>
        {exercise.targets.map((t) => (
          <Chip key={t} label={BODY_AREA_LABEL[t]} compact />
        ))}
      </View>

      <SessionPanel exercise={exercise} autostart={autostart === '1'} doneToday={doneToday} />

      {doneToday > 0 ? (
        <View style={styles.doneNote}>
          <Icon name="check-circle" size={18} color={colors.purpleBright} />
          <AppText style={styles.doneNoteText}>
            Done {doneToday === 1 ? 'once' : `${doneToday} times`} today
          </AppText>
        </View>
      ) : null}

      <SectionHeader title="How to do it" />
      <Card>
        <View style={styles.steps}>
          {exercise.steps.map((step, i) => (
            <View key={step} style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: color }]}>
                <AppText style={styles.stepNumText}>{i + 1}</AppText>
              </View>
              <AppText style={styles.stepText}>{step}</AppText>
            </View>
          ))}
        </View>
      </Card>

      <SectionHeader title="Form tips" />
      <Card>
        <BulletList items={exercise.tips} icon="check" color={colors.purpleBright} />
      </Card>

      <SectionHeader title="Avoid" />
      <Card>
        <BulletList items={exercise.mistakes} icon="close" color={colors.redBright} />
      </Card>

      {easier || harder || exercise.easierTip || exercise.harderTip ? (
        <>
          <SectionHeader title="Make it easier or harder" />
          <Card padded={false}>
            {easier || exercise.easierTip ? (
              <Pressable
                disabled={!easier}
                onPress={() => easier && router.push({ pathname: '/exercise/[id]', params: { id: easier.id } })}
                style={styles.progRow}
                accessibilityRole={easier ? 'button' : 'text'}
              >
                <Icon name="arrow-down-circle-outline" size={22} color={colors.purpleBright} />
                <View style={styles.flex}>
                  <AppText variant="caption">Easier</AppText>
                  <AppText style={styles.progText}>{easier ? easier.name : exercise.easierTip}</AppText>
                </View>
                {easier ? <Icon name="chevron-right" size={22} color={colors.textDim} /> : null}
              </Pressable>
            ) : null}
            {harder || exercise.harderTip ? (
              <Pressable
                disabled={!harder}
                onPress={() => harder && router.push({ pathname: '/exercise/[id]', params: { id: harder.id } })}
                style={[styles.progRow, (easier || exercise.easierTip) && styles.progDivider]}
                accessibilityRole={harder ? 'button' : 'text'}
              >
                <Icon name="arrow-up-circle-outline" size={22} color={colors.redBright} />
                <View style={styles.flex}>
                  <AppText variant="caption">Harder</AppText>
                  <AppText style={styles.progText}>{harder ? harder.name : exercise.harderTip}</AppText>
                </View>
                {harder ? <Icon name="chevron-right" size={22} color={colors.textDim} /> : null}
              </Pressable>
            ) : null}
          </Card>
        </>
      ) : null}

      {exercise.safety ? (
        <View style={styles.safety}>
          <Icon name="shield-alert-outline" size={20} color={colors.redBright} />
          <AppText style={styles.safetyText}>{exercise.safety}</AppText>
        </View>
      ) : null}

      {exercise.kind === 'calisthenics' ? (
        <Button
          label={inPool ? 'In your daily challenges' : 'Add to my daily challenges'}
          icon={inPool ? 'star' : 'star-outline'}
          variant="secondary"
          onPress={() => toggleChallenge(exercise.id)}
          accessibilityHint={inPool ? 'Removes it from the challenge rotation' : 'Adds it to the challenge rotation'}
        />
      ) : null}

      {history.length > 0 ? (
        <>
          <SectionHeader title="Your history" />
          <Card>
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <AppText style={styles.statValue}>{totalTimes}</AppText>
                <AppText variant="small">times done</AppText>
              </View>
              <View style={styles.stat}>
                <AppText style={styles.statValue}>{history.length}</AppText>
                <AppText variant="small">days</AppText>
              </View>
              <View style={styles.stat}>
                <AppText style={styles.statValue}>{formatShortDate(history[history.length - 1].key)}</AppText>
                <AppText variant="small">last done</AppText>
              </View>
            </View>
            {recent.length > 1 ? (
              <View style={styles.trend}>
                <AppText variant="small" style={styles.trendLabel}>
                  {useReps ? 'Reps per day' : 'Times per day'}, last {recent.length} active days
                </AppText>
                <TrendBars
                  points={recent.map((h) => ({ key: h.key, value: useReps ? h.reps : h.sets }))}
                  color={color}
                />
              </View>
            ) : null}
          </Card>
        </>
      ) : null}

      <AppText variant="small" center style={styles.disclaimer}>
        Move within a comfortable range. Stop if anything hurts, and check with a health professional if you have an injury or condition.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', height: 48, paddingHorizontal: space.sm, gap: space.xs },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  topTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.textMuted },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  factText: { fontSize: 14, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -space.sm },
  doneNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: -space.sm },
  doneNoteText: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  steps: { gap: space.md },
  stepRow: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepNum: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { fontSize: 13, fontWeight: '800', color: colors.white },
  stepText: { flex: 1, fontSize: 15, lineHeight: 22 },
  bullets: { gap: space.md },
  bulletRow: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  bulletIcon: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  bulletText: { flex: 1, fontSize: 15, lineHeight: 22 },
  progRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  progDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong },
  progText: { fontSize: 15, fontWeight: '600' },
  safety: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.redWash,
    borderWidth: 1,
    borderColor: '#5A1F27',
  },
  safetyText: { flex: 1, fontSize: 14, lineHeight: 20 },
  statsRow: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 20, fontWeight: '800' },
  trend: { marginTop: space.lg, gap: space.sm },
  trendLabel: { color: colors.textMuted },
  disclaimer: { color: colors.textDim, fontSize: 12, marginTop: space.sm },
});
