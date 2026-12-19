import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { colors, gradients, radius } from '@/constants/theme';

import { AppText } from './ui/AppText';
import { Icon } from './ui/Icon';

export function StreakBadge({ streak, atRisk, large }: { streak: number; atRisk?: boolean; large?: boolean }) {
  const active = streak > 0;
  const label = `${streak}-day streak${atRisk ? ', finish today to keep it' : ''}`;
  return (
    <View accessible accessibilityLabel={label} style={[styles.wrap, large && styles.wrapLarge]}>
      {active ? (
        <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : null}
      <Icon name="fire" size={large ? 26 : 18} color={active ? colors.white : colors.textDim} />
      <AppText style={[styles.value, large && styles.valueLarge, !active && styles.inactive]}>{streak}</AppText>
      {large ? <AppText style={[styles.unit, !active && styles.inactive]}>day streak</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  wrapLarge: { height: 48, paddingHorizontal: 16, gap: 6 },
  value: { fontSize: 16, fontWeight: '800', color: colors.white },
  valueLarge: { fontSize: 22 },
  unit: { fontSize: 14, fontWeight: '700', color: colors.white },
  inactive: { color: colors.textMuted },
});
