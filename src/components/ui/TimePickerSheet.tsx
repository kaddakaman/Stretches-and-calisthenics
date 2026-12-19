/**
 * A simple, cross-platform time picker: tap an hour, then a minute. No native
 * date-picker dependency, and it looks the same on iOS, Android and web.
 */
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, space } from '@/constants/theme';
import { formatClock, parseHHMM, toHHMM } from '@/lib/time';

import { AppText } from './AppText';
import { Button } from './Button';

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const MINUTES = [0, 15, 30, 45];

interface Props {
  visible: boolean;
  title: string;
  value: string;
  onClose: () => void;
  onSave: (value: string) => void;
  note?: string;
}

export function TimePickerSheet(props: Props) {
  // Remount on open so the draft always starts from the current value.
  return props.visible ? <SheetBody {...props} /> : null;
}

function SheetBody({ visible, title, value, onClose, onSave, note }: Props) {
  const insets = useSafeAreaInsets();
  const initial = parseHHMM(value);
  const [hour, setHour] = useState(Math.floor(initial / 60));
  const [minute, setMinute] = useState(MINUTES.reduce((best, m) => (Math.abs(m - (initial % 60)) < Math.abs(best - (initial % 60)) ? m : best), 0));
  const draft = hour * 60 + minute;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close time picker" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.grabber} />
        <AppText variant="heading" center>
          {title}
        </AppText>
        <AppText style={styles.preview} center accessibilityLiveRegion="polite">
          {formatClock(draft)}
        </AppText>
        {note ? (
          <AppText variant="small" center>
            {note}
          </AppText>
        ) : null}

        <AppText variant="caption">Hour</AppText>
        <View style={styles.grid}>
          {HOURS.map((h) => {
            const selected = h === hour;
            const label = h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`;
            return (
              <Pressable
                key={h}
                onPress={() => setHour(h)}
                accessibilityRole="button"
                accessibilityLabel={formatClock(h * 60)}
                accessibilityState={{ selected }}
                style={[styles.cell, selected && styles.cellSelected]}
              >
                <AppText style={[styles.cellText, selected && styles.cellTextSelected]}>{label}</AppText>
              </Pressable>
            );
          })}
        </View>

        <AppText variant="caption">Minute</AppText>
        <View style={styles.minutes}>
          {MINUTES.map((m) => {
            const selected = m === minute;
            return (
              <Pressable
                key={m}
                onPress={() => setMinute(m)}
                accessibilityRole="button"
                accessibilityLabel={`${m} minutes`}
                accessibilityState={{ selected }}
                style={[styles.minuteCell, selected && styles.cellSelected]}
              >
                <AppText style={[styles.cellText, selected && styles.cellTextSelected]}>:{String(m).padStart(2, '0')}</AppText>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          <Button label="Cancel" variant="secondary" onPress={onClose} grow />
          <Button
            label="Save"
            onPress={() => {
              onSave(toHHMM(draft));
              onClose();
            }}
            grow
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    gap: space.md,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong },
  preview: { fontSize: 40, fontWeight: '800', letterSpacing: -1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: {
    width: '15.2%',
    flexGrow: 1,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minutes: { flexDirection: 'row', gap: 6 },
  minuteCell: {
    flex: 1,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellSelected: { backgroundColor: colors.purple },
  cellText: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  cellTextSelected: { color: colors.white },
  actions: { flexDirection: 'row', gap: space.md, marginTop: space.sm },
});
