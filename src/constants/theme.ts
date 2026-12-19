/**
 * Red, black and purple. Dark-first: a near-black base, purple as the primary
 * accent and red for energy (calisthenics, streak flame, highlights).
 *
 * The three category colours and the calendar ramp were checked with a
 * colour-vision-deficiency validator against the card surface (#17141F), so
 * posture / stretch / calisthenics stay distinguishable for colour-blind users.
 * Text never uses those colours; identity comes from a dot or icon beside it.
 */
import { Platform } from 'react-native';

import type { Category } from '@/lib/types';

export const colors = {
  bg: '#0B0A10',
  surface: '#17141F',
  surfaceHigh: '#201B2B',
  surfacePressed: '#2A2338',
  border: '#2A2338',
  borderStrong: '#3B3150',
  grid: '#2A2338',

  text: '#F6F3FF',
  textMuted: '#B4AAC8',
  textDim: '#8A809E',

  purple: '#8B5CF6',
  purpleBright: '#A78BFA',
  purpleDeep: '#5B21B6',
  purpleWash: 'rgba(139, 92, 246, 0.14)',
  red: '#EF4444',
  redBright: '#F87171',
  redDeep: '#B91C1C',
  redWash: 'rgba(239, 68, 68, 0.14)',

  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(6, 5, 10, 0.82)',
} as const;

/** Validated categorical slots (violet / magenta / red). */
export const categoryColors: Record<Category, string> = {
  posture: '#7A6AF5',
  stretch: '#DB4BB5',
  calisthenics: '#F0483E',
};

/** Unfilled ring / track: the category hue, quietly. */
export const categoryTracks: Record<Category, string> = {
  posture: 'rgba(122, 106, 245, 0.18)',
  stretch: 'rgba(219, 75, 181, 0.18)',
  calisthenics: 'rgba(240, 72, 62, 0.18)',
};

export const categoryLabels: Record<Category, { title: string; short: string; unit: string; units: string }> = {
  posture: { title: 'Posture checks', short: 'Posture', unit: 'check', units: 'checks' },
  stretch: { title: 'Stretches', short: 'Stretch', unit: 'stretch', units: 'stretches' },
  calisthenics: { title: 'Calisthenics', short: 'Calisthenics', unit: 'exercise', units: 'exercises' },
};

/** Calendar heatmap: 1 of 3 goals, 2 of 3, complete. Validated ordinal ramp. */
export const completionRamp = ['#54419A', '#7058D2', '#A08AFC'] as const;
export const emptyCell = '#221D2C';

export const gradients = {
  brand: ['#7C3AED', '#C026D3', '#EF4444'] as const,
  purple: ['#8B5CF6', '#6D28D9'] as const,
  red: ['#F43F5E', '#DC2626'] as const,
  card: ['#1E1829', '#141119'] as const,
  hero: ['#2A1748', '#1A1024', '#140D18'] as const,
};

export const radius = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const type = {
  display: { fontSize: 32, fontWeight: '800' as const, letterSpacing: -0.5, color: colors.text },
  title: { fontSize: 24, fontWeight: '800' as const, letterSpacing: -0.3, color: colors.text },
  heading: { fontSize: 18, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, lineHeight: 22, color: colors.text },
  bodyMuted: { fontSize: 15, lineHeight: 22, color: colors.textMuted },
  small: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  caption: {
    fontSize: 11,
    fontWeight: '700' as const,
    letterSpacing: 1.1,
    textTransform: 'uppercase' as const,
    color: colors.textDim,
  },
};

export const MAX_CONTENT_WIDTH = 560;

/** Tab bar height above the bottom safe-area inset. */
export const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 58 : 66;

/** The native animation driver doesn't exist on web; fall back to JS there. */
export const NATIVE_DRIVER = Platform.OS !== 'web';

/** SVG text doesn't inherit the app font on web; match React Native Web's system stack there. */
export const SVG_FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' : undefined;
