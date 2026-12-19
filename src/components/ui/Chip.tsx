import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius } from '@/constants/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** Small coloured dot before the label (category identity). */
  dot?: string;
  compact?: boolean;
  accessibilityLabel?: string;
}

export function Chip({ label, selected, onPress, icon, dot, compact, accessibilityLabel }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected: !!selected } : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.chip,
        compact && styles.compact,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      {icon ? <Icon name={icon} size={15} color={selected ? colors.white : colors.textMuted} /> : null}
      <AppText style={[styles.label, compact && styles.labelCompact, selected && styles.labelSelected]}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  compact: { height: 28, paddingHorizontal: 10 },
  selected: { backgroundColor: colors.purpleDeep, borderColor: colors.purple },
  pressed: { opacity: 0.8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  labelCompact: { fontSize: 12 },
  labelSelected: { color: colors.white },
});
