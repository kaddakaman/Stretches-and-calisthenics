/** Small form controls: settings rows, switches, steppers, segmented controls. */
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View, type SwitchProps } from 'react-native';

import { colors, radius, space } from '@/constants/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="caption" accessibilityRole="header">
        {title}
      </AppText>
      {action}
    </View>
  );
}

interface RowProps {
  label: string;
  description?: string;
  icon?: IconName;
  iconColor?: string;
  right?: ReactNode;
  onPress?: () => void;
  children?: ReactNode;
  last?: boolean;
}

export function Row({ label, description, icon, iconColor, right, onPress, children, last }: RowProps) {
  const body = (
    <>
      <View style={styles.rowMain}>
        {icon ? (
          <View style={styles.rowIcon}>
            <Icon name={icon} size={20} color={iconColor ?? colors.purpleBright} />
          </View>
        ) : null}
        <View style={styles.rowText}>
          <AppText style={styles.rowLabel}>{label}</AppText>
          {description ? <AppText variant="small">{description}</AppText> : null}
        </View>
        {right}
        {onPress && !right ? <Icon name="chevron-right" size={22} color={colors.textDim} /> : null}
      </View>
      {children}
    </>
  );
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, !last && styles.rowDivider, pressed && styles.rowPressed]}
    >
      {body}
    </Pressable>
  ) : (
    <View style={[styles.row, !last && styles.rowDivider]}>{body}</View>
  );
}

// react-native-web colours the "on" thumb with its own teal unless told otherwise.
const WEB_SWITCH = (Platform.OS === 'web' ? { activeThumbColor: colors.white } : {}) as Partial<SwitchProps>;

export function Toggle({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <Switch
      {...WEB_SWITCH}
      value={value}
      onValueChange={onChange}
      accessibilityLabel={label}
      trackColor={{ false: colors.surfacePressed, true: colors.purple }}
      thumbColor={value ? colors.white : '#CFC8DD'}
      ios_backgroundColor={colors.surfacePressed}
    />
  );
}

export function Stepper({
  value,
  onChange,
  min,
  max,
  label,
  format,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  label: string;
  format?: (v: number) => string;
}) {
  return (
    <View style={styles.stepper} accessibilityLabel={`${label}: ${value}`}>
      <Pressable
        onPress={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${label}`}
        hitSlop={6}
        style={({ pressed }) => [styles.stepBtn, value <= min && styles.stepDisabled, pressed && styles.stepPressed]}
      >
        <Icon name="minus" size={18} />
      </Pressable>
      <AppText style={styles.stepValue}>{format ? format(value) : value}</AppText>
      <Pressable
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        accessibilityRole="button"
        accessibilityLabel={`Increase ${label}`}
        hitSlop={6}
        style={({ pressed }) => [styles.stepBtn, value >= max && styles.stepDisabled, pressed && styles.stepPressed]}
      >
        <Icon name="plus" size={18} />
      </Pressable>
    </View>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <AppText style={[styles.segmentLabel, selected && styles.segmentLabelSelected]}>{o.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: -space.sm,
    paddingHorizontal: 2,
  },
  row: { paddingVertical: 14, gap: space.md },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  rowPressed: { opacity: 0.75 },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.purpleWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { fontSize: 16, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDisabled: { opacity: 0.35 },
  stepPressed: { backgroundColor: colors.surfacePressed },
  stepValue: { minWidth: 34, textAlign: 'center', fontSize: 17, fontWeight: '700' },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
  },
  segment: { flex: 1, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmentSelected: { backgroundColor: colors.purpleDeep },
  segmentLabel: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  segmentLabelSelected: { color: colors.white },
});
