/**
 * Progress: the streak, how this week compares with last, a day-by-day chart,
 * a month calendar of complete days, and personal bests per exercise.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DailyStackedBars } from '@/components/charts/DailyStackedBars';
import { MonthCalendar } from '@/components/charts/MonthCalendar';
import { ExerciseIcon } from '@/components/ExerciseCard';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { SectionHeader, Segmented } from '@/components/ui/Controls';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { categoryColors, categoryLabels, colors, gradients, radius, space } from '@/constants/theme';
import { getExercise } from '@/data/exercises';
import { useClock } from '@/hooks/useClock';
import { useToday } from '@/hooks/useToday';
import {
  buildInsights,
  categoriesDone,
  compareWeeks,
  countsFor,
  dailySeries,
  exerciseSummaries,
  isComplete,
  percentChange,
  totalOf,
  windowTotals,
  type Insight,
} from '@/lib/progress';
import { formatLongDate, formatShortDate, formatTimeSpent, fromDateKey } from '@/lib/time';
import { CATEGORIES, type Category, type Counts, type Goals } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

const RANGES = [7, 14, 30] as const;
type Range = (typeof RANGES)[number];

const TONE_ICON: Record<Insight['tone'], { icon: IconName; color: string }> = {
  up: { icon: 'trending-up', color: colors.purpleBright },
  steady: { icon: 'equal', color: colors.textMuted },
  down: { icon: 'trending-down', color: colors.redBright },
  info: { icon: 'star-four-points-outline', color: colors.purpleBright },
};

function CategoryDot({ category }: { category: Category }) {
  return <View style={[styles.dot, { backgroundColor: categoryColors[category] }]} />;
}

/** A selected day's breakdown, shown under the chart and the calendar. */
function DayBreakdown({ dayKey, counts, goals, todayKey }: { dayKey: string; counts: Counts; goals: Goals; todayKey: string }) {
  const complete = isComplete(counts, goals);
  const done = categoriesDone(counts, goals);
  return (
    <View style={styles.breakdown} accessibilityLiveRegion="polite">
      <View style={styles.breakdownHead}>
        <AppText style={styles.breakdownTitle}>{dayKey === todayKey ? 'Today' : formatLongDate(dayKey)}</AppText>
        <View style={[styles.statusPill, complete && styles.statusPillDone]}>
          {complete ? <Icon name="fire" size={13} color={colors.white} /> : null}
          <AppText style={styles.statusPillText}>{complete ? 'Day complete' : `${done} of 3 goals`}</AppText>
        </View>
      </View>
      <View style={styles.breakdownRows}>
        {CATEGORIES.map((c) => (
          <View key={c} style={styles.breakdownRow}>
            <CategoryDot category={c} />
            <AppText style={styles.breakdownLabel}>{categoryLabels[c].title}</AppText>
            <AppText style={styles.breakdownValue}>
              {counts[c]}
              <AppText variant="small"> / {goals[c]}</AppText>
            </AppText>
            {counts[c] >= goals[c] ? <Icon name="check" size={16} color={colors.text} /> : <View style={styles.checkSpacer} />}
          </View>
        ))}
      </View>
    </View>
  );
}

function ChangeBadge({ previous, current }: { previous: number; current: number }) {
  const change = percentChange(previous, current);
  const diff = current - previous;
  const icon: IconName = diff > 0 ? 'arrow-up' : diff < 0 ? 'arrow-down' : 'minus';
  const tint = diff > 0 ? colors.purpleBright : diff < 0 ? colors.redBright : colors.textDim;
  const text = change === null ? (current > 0 ? 'New' : '–') : `${change > 0 ? '+' : ''}${change}%`;
  return (
    <View style={styles.change}>
      <Icon name={icon} size={14} color={tint} />
      <AppText style={styles.changeText}>{text}</AppText>
    </View>
  );
}

export default function ProgressScreen() {
  const now = useClock(60_000);
  const today = useToday(now);
  const logs = useAppStore((s) => s.logs);
  const { byDay, resolver, todayKey, streak } = today;

  const [range, setRange] = useState<Range>(7);
  const [chartKey, setChartKey] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [calKey, setCalKey] = useState<string | null>(null);
  const [monthOffset, setMonthOffset] = useState(0);

  const series = useMemo(() => dailySeries(byDay, todayKey, range, resolver), [byDay, todayKey, range, resolver]);
  const rangeTotals = useMemo(() => windowTotals(series), [series]);
  const weeks = useMemo(() => compareWeeks(byDay, todayKey, resolver), [byDay, todayKey, resolver]);
  const insights = useMemo(() => buildInsights(byDay, todayKey, resolver), [byDay, todayKey, resolver]);
  const summaries = useMemo(() => exerciseSummaries(logs).filter((s) => getExercise(s.exerciseId)).slice(0, 8), [logs]);
  const allTime = useMemo(() => {
    const totals: Counts = { posture: 0, stretch: 0, calisthenics: 0 };
    for (const [key, counts] of byDay) {
      if (key > todayKey) continue;
      for (const c of CATEGORIES) totals[c] += counts[c];
    }
    return totals;
  }, [byDay, todayKey]);

  const todayDate = fromDateKey(todayKey);
  const shown = new Date(todayDate.getFullYear(), todayDate.getMonth() + monthOffset, 1);
  const selectedChartKey = chartKey && series.some((p) => p.key === chartKey) ? chartKey : null;
  const hasAnyActivity = totalOf(allTime) > 0;

  const streakLine = streak.todayComplete
    ? streak.current > 1
      ? `Today's done and dusted. ${streak.current} days in a row.`
      : 'Today’s complete. That’s day one of your streak.'
    : streak.atRisk
      ? `Finish today’s three to make it ${streak.current + 1} days.`
      : 'Complete posture, stretch and calisthenics today to start a streak.';

  return (
    <Screen title="Progress" subtitle="Small, daily, adding up" withTabBar>
      <Card hero>
        <View style={styles.streakRow}>
          <View style={styles.medal}>
            {streak.current > 0 ? (
              <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            ) : null}
            <Icon name="fire" size={36} color={streak.current > 0 ? colors.white : colors.textDim} />
          </View>
          <View style={styles.streakText}>
            <AppText variant="caption">Current streak</AppText>
            <AppText style={styles.streakNumber}>
              {streak.current} day{streak.current === 1 ? '' : 's'}
            </AppText>
            <AppText variant="small">{streakLine}</AppText>
          </View>
        </View>
        <View style={styles.statRow}>
          <View style={styles.stat}>
            <AppText style={styles.statValue}>{streak.best}</AppText>
            <AppText variant="small">Best streak</AppText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <AppText style={styles.statValue}>{streak.completeDays}</AppText>
            <AppText variant="small">Complete days</AppText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <AppText style={styles.statValue}>{totalOf(allTime)}</AppText>
            <AppText variant="small">All-time activities</AppText>
          </View>
        </View>
      </Card>

      <SectionHeader title="This week vs last week" />
      <Card>
        <View style={styles.weekHead}>
          <View style={styles.flex} />
          <AppText style={styles.weekCol}>Week before</AppText>
          <AppText style={styles.weekCol}>Last 7 days</AppText>
          <View style={styles.changeCol} />
        </View>
        {CATEGORIES.map((c) => (
          <View key={c} style={styles.weekRow}>
            <View style={styles.weekLabel}>
              <CategoryDot category={c} />
              <AppText style={styles.weekLabelText}>{categoryLabels[c].title}</AppText>
            </View>
            <AppText style={[styles.weekCol, styles.weekNum, styles.weekPrev]}>{weeks.previous[c]}</AppText>
            <AppText style={[styles.weekCol, styles.weekNum]}>{weeks.current[c]}</AppText>
            <View style={styles.changeCol}>
              <ChangeBadge previous={weeks.previous[c]} current={weeks.current[c]} />
            </View>
          </View>
        ))}
        <View style={[styles.weekRow, styles.weekRowLast]}>
          <View style={styles.weekLabel}>
            <Icon name="fire" size={14} color={colors.red} />
            <AppText style={styles.weekLabelText}>Complete days</AppText>
          </View>
          <AppText style={[styles.weekCol, styles.weekNum, styles.weekPrev]}>{weeks.previous.completeDays}</AppText>
          <AppText style={[styles.weekCol, styles.weekNum]}>{weeks.current.completeDays}</AppText>
          <View style={styles.changeCol}>
            <ChangeBadge previous={weeks.previous.completeDays} current={weeks.current.completeDays} />
          </View>
        </View>

        {insights.length ? (
          <View style={styles.insights}>
            {insights.slice(0, 4).map((i) => (
              <View key={i.id} style={styles.insight}>
                <Icon name={TONE_ICON[i.tone].icon} size={18} color={TONE_ICON[i.tone].color} />
                <AppText style={styles.insightText}>{i.text}</AppText>
              </View>
            ))}
          </View>
        ) : (
          <AppText variant="small" style={styles.empty}>
            Log a few activities and this is where your improvements show up, like going from one set a day to three.
          </AppText>
        )}
      </Card>

      <SectionHeader
        title="Day by day"
        action={
          <Pressable onPress={() => setShowTable((v) => !v)} hitSlop={8} accessibilityRole="button">
            <AppText style={styles.link}>{showTable ? 'Show chart' : 'Show table'}</AppText>
          </Pressable>
        }
      />
      <Card>
        <Segmented
          label="Time range"
          value={range}
          onChange={(r) => {
            setRange(r);
            setChartKey(null);
          }}
          options={RANGES.map((r) => ({ value: r, label: `${r} days` }))}
        />
        <View style={styles.rangeSummary}>
          <AppText variant="small">
            {rangeTotals.total} activities · {rangeTotals.completeDays} complete day{rangeTotals.completeDays === 1 ? '' : 's'} · active on{' '}
            {rangeTotals.activeDays} of {range} days
          </AppText>
        </View>

        {showTable ? (
          <View style={styles.table}>
            <View style={[styles.tableRow, styles.tableHeadRow]}>
              <AppText style={[styles.tableDay, styles.tableHead]}>Day</AppText>
              {CATEGORIES.map((c) => (
                <AppText key={c} style={[styles.tableNum, styles.tableHead]}>
                  {categoryLabels[c].short}
                </AppText>
              ))}
              <View style={styles.tableFlag} />
            </View>
            {[...series].reverse().map((p) => (
              <View key={p.key} style={styles.tableRow}>
                <AppText style={styles.tableDay}>{p.key === todayKey ? 'Today' : formatShortDate(p.key)}</AppText>
                {CATEGORIES.map((c) => (
                  <AppText key={c} style={styles.tableNum}>
                    {p[c]}
                  </AppText>
                ))}
                <View style={styles.tableFlag}>{p.complete ? <Icon name="fire" size={14} color={colors.red} /> : null}</View>
              </View>
            ))}
          </View>
        ) : (
          <>
            <DailyStackedBars points={series} selectedKey={selectedChartKey} onSelect={setChartKey} />
            {selectedChartKey ? (
              <DayBreakdown
                dayKey={selectedChartKey}
                counts={countsFor(byDay, selectedChartKey)}
                goals={resolver(selectedChartKey)}
                todayKey={todayKey}
              />
            ) : (
              <AppText variant="small" center style={styles.hint}>
                Tap a day to see its breakdown
              </AppText>
            )}
          </>
        )}
      </Card>

      <SectionHeader title="Calendar" />
      <Card>
        <MonthCalendar
          year={shown.getFullYear()}
          month={shown.getMonth()}
          byDay={byDay}
          goalsForDay={resolver}
          todayKey={todayKey}
          selectedKey={calKey}
          onSelect={setCalKey}
          onPrev={() => {
            setMonthOffset((m) => m - 1);
            setCalKey(null);
          }}
          onNext={() => {
            setMonthOffset((m) => Math.min(0, m + 1));
            setCalKey(null);
          }}
          canGoNext={monthOffset < 0}
        />
        {calKey ? (
          <DayBreakdown dayKey={calKey} counts={countsFor(byDay, calKey)} goals={resolver(calKey)} todayKey={todayKey} />
        ) : null}
      </Card>

      <SectionHeader title="Your exercises" />
      <Card padded={summaries.length === 0}>
        {summaries.length === 0 ? (
          <AppText variant="small">
            Your most-done stretches and exercises, with personal bests, will appear here once you’ve logged a few.
          </AppText>
        ) : (
          summaries.map((s, idx) => {
            const ex = getExercise(s.exerciseId)!;
            const isReps = ex.dose.kind === 'reps';
            return (
              <Pressable
                key={s.exerciseId}
                onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: ex.id } })}
                accessibilityRole="button"
                accessibilityLabel={`${ex.name}: done ${s.times} times${isReps && s.bestSetReps ? `, best ${s.bestSetReps} reps` : ''}`}
                style={({ pressed }) => [styles.exRow, idx < summaries.length - 1 && styles.exDivider, pressed && styles.pressed]}
              >
                <ExerciseIcon exercise={ex} size={38} />
                <View style={styles.flex}>
                  <AppText style={styles.exName}>{ex.name}</AppText>
                  <AppText variant="small">
                    {s.times} time{s.times === 1 ? '' : 's'} · last {s.lastKey === todayKey ? 'today' : formatShortDate(s.lastKey)}
                  </AppText>
                </View>
                {isReps && s.bestSetReps > 0 ? (
                  <View style={styles.best}>
                    <AppText style={styles.bestValue}>{s.bestSetReps}</AppText>
                    <AppText style={styles.bestLabel}>best reps</AppText>
                  </View>
                ) : null}
                <Icon name="chevron-right" size={20} color={colors.textDim} />
              </Pressable>
            );
          })
        )}
      </Card>

      {hasAnyActivity ? (
        <>
          <SectionHeader title="All time" />
          <Card>
            {CATEGORIES.map((c, idx) => (
              <View key={c} style={[styles.totalRow, idx < CATEGORIES.length - 1 && styles.exDivider]}>
                <CategoryDot category={c} />
                <AppText style={styles.flex}>{categoryLabels[c].title}</AppText>
                <AppText style={styles.totalValue}>{allTime[c]}</AppText>
              </View>
            ))}
            <TimeLine logs={logs} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

/** Total time spent in timed sessions, when there's any. */
function TimeLine({ logs }: { logs: { durationSec?: number }[] }) {
  const seconds = logs.reduce((s, l) => s + (l.durationSec ?? 0), 0);
  if (seconds < 60) return null;
  return (
    <AppText variant="small" style={styles.timeLine}>
      {formatTimeSpent(seconds)} spent with the timer running.
    </AppText>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  link: { fontSize: 13, fontWeight: '700', color: colors.purpleBright },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  medal: {
    width: 68,
    height: 68,
    borderRadius: 34,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceHigh,
  },
  streakText: { flex: 1, gap: 2 },
  streakNumber: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  statRow: {
    flexDirection: 'row',
    marginTop: space.lg,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 22, fontWeight: '800' },
  statDivider: { width: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong },
  weekHead: { flexDirection: 'row', alignItems: 'flex-end', paddingBottom: space.sm },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  weekRowLast: {},
  weekLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  weekLabelText: { fontSize: 15, fontWeight: '600' },
  weekCol: { width: 64, textAlign: 'center', fontSize: 11, color: colors.textDim, fontWeight: '600' },
  weekNum: { fontSize: 18, fontWeight: '800', color: colors.text },
  weekPrev: { color: colors.textMuted, fontWeight: '600' },
  changeCol: { width: 62, alignItems: 'flex-end' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  changeText: { fontSize: 13, fontWeight: '700', color: colors.text },
  insights: { marginTop: space.md, gap: space.sm },
  insight: {
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'flex-start',
    backgroundColor: colors.surfaceHigh,
    borderRadius: radius.md,
    padding: space.md,
  },
  insightText: { flex: 1, fontSize: 14, lineHeight: 20 },
  empty: { marginTop: space.md },
  rangeSummary: { marginTop: space.md, marginBottom: space.sm },
  hint: { marginTop: space.sm },
  breakdown: {
    marginTop: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceHigh,
    gap: space.sm,
  },
  breakdownHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  breakdownTitle: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfacePressed,
  },
  statusPillDone: { backgroundColor: colors.redDeep },
  statusPillText: { fontSize: 12, fontWeight: '700' },
  breakdownRows: { gap: 6 },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  breakdownLabel: { flex: 1, fontSize: 14 },
  breakdownValue: { fontSize: 15, fontWeight: '700' },
  checkSpacer: { width: 16 },
  table: { marginTop: space.sm },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  tableHeadRow: { borderBottomColor: colors.borderStrong },
  tableHead: { fontSize: 11, fontWeight: '700', color: colors.textDim, textTransform: 'uppercase' },
  tableDay: { flex: 1, fontSize: 14 },
  tableNum: { width: 74, textAlign: 'center', fontSize: 14, fontWeight: '600' },
  tableFlag: { width: 22, alignItems: 'center' },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  exDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  exName: { fontSize: 15, fontWeight: '700' },
  best: { alignItems: 'center', minWidth: 48 },
  bestValue: { fontSize: 18, fontWeight: '800' },
  bestLabel: { fontSize: 10, color: colors.textDim, fontWeight: '600' },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 10 },
  totalValue: { fontSize: 17, fontWeight: '800' },
  timeLine: { marginTop: space.sm },
});
