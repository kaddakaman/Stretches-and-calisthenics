import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, gradients, radius, space } from '@/constants/theme';

interface Props {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Subtle purple-to-black gradient for hero cards. */
  hero?: boolean;
  /** Coloured left accent bar. */
  accent?: string;
  padded?: boolean;
  accessibilityLabel?: string;
}

export function Card({ children, onPress, style, hero, accent, padded = true, accessibilityLabel }: Props) {
  const content = (
    <>
      {hero ? (
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : null}
      {accent ? <View style={[styles.accent, { backgroundColor: accent }]} /> : null}
      <View style={padded ? styles.padded : null}>{children}</View>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.card, hero && styles.heroBorder, pressed && styles.pressed, style]}
      >
        {content}
      </Pressable>
    );
  }
  return <View style={[styles.card, hero && styles.heroBorder, style]}>{content}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  heroBorder: { borderColor: '#3A2560' },
  padded: { padding: space.lg },
  accent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  pressed: { backgroundColor: colors.surfaceHigh },
});
