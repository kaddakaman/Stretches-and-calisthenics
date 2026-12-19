import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { colors, type as typeScale } from '@/constants/theme';

export type TextVariant = keyof typeof typeScale;

interface Props extends TextProps {
  variant?: TextVariant;
  color?: string;
  center?: boolean;
  weight?: '400' | '500' | '600' | '700' | '800';
}

/**
 * A style that changes the font size but not the line height would otherwise
 * inherit the variant's line height (22 for body text) and clip or overlap.
 */
function derivedLineHeight(variant: TextVariant, style: TextProps['style']): TextStyle | null {
  const base = typeScale[variant] as TextStyle;
  if (!base.lineHeight) return null;
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  if (!flat?.fontSize || flat.lineHeight || flat.fontSize === base.fontSize) return null;
  return { lineHeight: Math.round(flat.fontSize * (flat.fontSize >= 20 ? 1.2 : 1.4)) };
}

export function AppText({ variant = 'body', color, center, weight, style, ...rest }: Props) {
  return (
    <Text
      {...rest}
      style={[
        styles.base,
        typeScale[variant],
        color ? { color } : null,
        center ? styles.center : null,
        weight ? { fontWeight: weight } : null,
        style,
        derivedLineHeight(variant, style),
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: { color: colors.text },
  center: { textAlign: 'center' },
});
