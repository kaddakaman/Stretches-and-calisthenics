/** A typical day of reminders, from wake-up to bedtime, for the Settings screen. */
import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { categoryColors, colors, radius, space } from '@/constants/theme';
import type { DayPreview } from '@/lib/schedule';
import { formatClock, MINUTES_PER_DAY } from '@/lib/time';
import type { SlotKind } from '@/lib/types';

import { AppText } from './ui/AppText';

const KIND_COLOR: Record<SlotKind, string> = {
  posture: categoryColors.posture,
  stretch: categoryColors.stretch,
  challenge: categoryColors.calisthenics,
};

const KIND_LABEL: Record<SlotKind, [string, string]> = {
  posture: ['posture check', 'posture checks'],
  stretch: ['stretch break', 'stretch breaks'],
  challenge: ['challenge', 'challenges'],
};

export function DayTimeline({ preview }: { preview: DayPreview }) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const { start, end } = preview.window;
  const span = end - start;
  const toX = (minute: number) => {
    const abs = minute >= start ? minute : minute + MINUTES_PER_DAY;
    return ((abs - start) / span) * width;
  };
  const total = preview.slots.length + (preview.kickoff !== null ? 1 : 0) + (preview.nudge !== null ? 1 : 0);

  return (
    <View style={styles.wrap}>
      <AppText style={styles.headline}>
        About {total} reminder{total === 1 ? '' : 's'} a day
      </AppText>
      <View onLayout={onLayout} style={styles.trackWrap} accessible accessibilityLabel={`Reminders between ${formatClock(start)} and ${formatClock(end)}`}>
        <View style={styles.track} />
        {width > 0
          ? preview.slots.map((s) => (
              <View
                key={`${s.kind}-${s.minute}`}
                style={[styles.marker, { left: toX(s.minute) - 4, backgroundColor: KIND_COLOR[s.kind] }]}
              />
            ))
          : null}
        {width > 0 && preview.kickoff !== null ? <View style={[styles.checkin, { left: toX(preview.kickoff) - 5 }]} /> : null}
        {width > 0 && preview.nudge !== null ? <View style={[styles.checkin, { left: toX(preview.nudge) - 5 }]} /> : null}
      </View>
      <View style={styles.ends}>
        <AppText style={styles.endText}>☀ {formatClock(start)}</AppText>
        <AppText style={styles.endText}>{formatClock(end)} ☾</AppText>
      </View>
      <View style={styles.legend}>
        {(['posture', 'stretch', 'challenge'] as SlotKind[]).map((k) =>
          preview.counts[k] > 0 ? (
            <View key={k} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: KIND_COLOR[k] }]} />
              <AppText style={styles.legendText}>
                {preview.counts[k]} {KIND_LABEL[k][preview.counts[k] === 1 ? 0 : 1]}
              </AppText>
            </View>
          ) : null,
        )}
        {preview.kickoff !== null || preview.nudge !== null ? (
          <View style={styles.legendItem}>
            <View style={styles.legendRing} />
            <AppText style={styles.legendText}>check-ins</AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  headline: { fontSize: 15, fontWeight: '700' },
  trackWrap: { height: 22, justifyContent: 'center' },
  track: { height: 4, borderRadius: radius.pill, backgroundColor: colors.surfacePressed },
  marker: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    top: 7,
    borderWidth: 0,
  },
  checkin: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    top: 6,
    borderWidth: 2,
    borderColor: colors.text,
    backgroundColor: colors.surface,
  },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  endText: { fontSize: 12, color: colors.textDim },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendRing: { width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: colors.text },
  legendText: { fontSize: 12, color: colors.textMuted },
});
