/**
 * Month view of day completion. An ordinal one-hue ramp (1 of 3 goals, 2 of 3,
 * complete) with a flame on complete days, so state never relies on colour alone.
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, completionRamp, emptyCell, radius, space } from '@/constants/theme';
import { categoriesDone, countsFor, isComplete, type GoalsForDay } from '@/lib/progress';
import { dateKey, monthLong } from '@/lib/time';
import type { Counts } from '@/lib/types';

import { AppText } from '../ui/AppText';
import { Icon } from '../ui/Icon';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function MonthCalendar({
  year,
  month,
  byDay,
  goalsForDay,
  todayKey,
  selectedKey,
  onSelect,
  onPrev,
  onNext,
  canGoNext,
}: {
  year: number;
  month: number;
  byDay: Map<string, Counts>;
  goalsForDay: GoalsForDay;
  todayKey: string;
  selectedKey?: string | null;
  onSelect?: (key: string | null) => void;
  onPrev: () => void;
  onNext: () => void;
  canGoNext: boolean;
}) {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday-first weeks
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => dateKey(new Date(year, month, i + 1))),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  let completeCount = 0;
  for (const key of cells) {
    if (key && key <= todayKey && isComplete(byDay.get(key), goalsForDay(key))) completeCount++;
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Pressable onPress={onPrev} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous month" style={styles.navBtn}>
          <Icon name="chevron-left" size={24} color={colors.textMuted} />
        </Pressable>
        <View style={styles.headerText}>
          <AppText style={styles.monthName}>
            {monthLong(month)} {year}
          </AppText>
          <AppText variant="small">
            {completeCount} complete day{completeCount === 1 ? '' : 's'}
          </AppText>
        </View>
        <Pressable
          onPress={onNext}
          disabled={!canGoNext}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          style={[styles.navBtn, !canGoNext && styles.navDisabled]}
        >
          <Icon name="chevron-right" size={24} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={styles.week}>
        {WEEKDAYS.map((d, i) => (
          <AppText key={i} style={styles.weekday}>
            {d}
          </AppText>
        ))}
      </View>

      {weeks.map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((key, i) => {
            if (!key) return <View key={i} style={styles.cellWrap} />;
            const future = key > todayKey;
            const counts = countsFor(byDay, key);
            const goals = goalsForDay(key);
            const done = future ? 0 : categoriesDone(counts, goals);
            const complete = done === 3;
            const fill = future ? 'transparent' : done === 0 ? emptyCell : completionRamp[done - 1];
            const isToday = key === todayKey;
            const selected = selectedKey === key;
            const day = Number(key.slice(8));
            return (
              <View key={key} style={styles.cellWrap}>
                <Pressable
                  onPress={() => onSelect?.(selected ? null : key)}
                  disabled={future}
                  accessibilityRole="button"
                  accessibilityLabel={`${day} ${monthLong(month)}: ${future ? 'upcoming' : complete ? 'complete' : `${done} of 3 goals`}`}
                  style={[
                    styles.cell,
                    { backgroundColor: fill },
                    isToday && styles.today,
                    selected && styles.selected,
                    future && styles.future,
                  ]}
                >
                  <AppText style={[styles.dayNum, complete && styles.dayNumOnLight, future && styles.dayNumFuture]}>{day}</AppText>
                  {complete ? (
                    <View style={styles.flame}>
                      <Icon name="fire" size={10} color="#1A1030" />
                    </View>
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}

      <View style={styles.legend}>
        {[
          { fill: emptyCell, label: 'None' },
          { fill: completionRamp[0], label: '1 of 3' },
          { fill: completionRamp[1], label: '2 of 3' },
          { fill: completionRamp[2], label: 'Complete', flame: true },
        ].map((l) => (
          <View key={l.label} style={styles.legendItem}>
            <View style={[styles.legendCell, { backgroundColor: l.fill }]}>
              {l.flame ? <Icon name="fire" size={9} color="#1A1030" /> : null}
            </View>
            <AppText style={styles.legendText}>{l.label}</AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: space.sm },
  headerText: { flex: 1, alignItems: 'center' },
  monthName: { fontSize: 16, fontWeight: '700' },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  navDisabled: { opacity: 0.3 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: colors.textDim },
  cellWrap: { flex: 1, aspectRatio: 1, padding: 3 },
  cell: { flex: 1, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 2, borderColor: colors.text },
  selected: { borderWidth: 2, borderColor: colors.redBright },
  future: { borderWidth: 1, borderColor: colors.border },
  dayNum: { fontSize: 12, fontWeight: '700', color: colors.text },
  dayNumOnLight: { color: '#1A1030' },
  dayNumFuture: { color: colors.textDim, fontWeight: '500' },
  flame: { position: 'absolute', bottom: 2, right: 3 },
  legend: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: space.md, marginTop: space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendCell: { width: 14, height: 14, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  legendText: { fontSize: 12, color: colors.textMuted },
});
