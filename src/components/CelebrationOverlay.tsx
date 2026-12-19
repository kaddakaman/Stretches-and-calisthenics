/**
 * Positive reinforcement after every completion: a written cheer, a chime and
 * a haptic tap. Single wins and goals slide up and fade on their own; a
 * complete day or a streak milestone gets a full card with a confetti burst,
 * so the big moment is at most once or twice a day.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { categoryColors, colors, gradients, NATIVE_DRIVER, radius, space, TAB_BAR_HEIGHT } from '@/constants/theme';
import type { Celebration } from '@/lib/encouragement';
import { seededRandom } from '@/lib/random';
import { celebrate } from '@/services/feedback';
import { useAppStore } from '@/store/useAppStore';

import { ProgressRings } from './ProgressRings';
import { AppText } from './ui/AppText';
import { Button } from './ui/Button';
import { Icon, type IconName } from './ui/Icon';

const CATEGORY_ICON: Record<Celebration['category'], IconName> = {
  posture: 'human-male-height-variant',
  stretch: 'yoga',
  calisthenics: 'arm-flex',
};

export function CelebrationOverlay() {
  const celebration = useAppStore((s) => s.celebration);
  const dismiss = useAppStore((s) => s.dismissCelebration);
  const feedback = useAppStore((s) => s.settings.feedback);
  const played = useRef<string | null>(null);

  useEffect(() => {
    if (!celebration || played.current === celebration.id) return;
    played.current = celebration.id;
    celebrate(celebration.tier, `${celebration.title}. ${celebration.message} ${celebration.detail ?? ''}`, feedback);
  }, [celebration, feedback]);

  if (!celebration) return null;
  return celebration.tier === 'small' || celebration.tier === 'goal' ? (
    <SmallCelebration key={celebration.id} c={celebration} onDone={dismiss} />
  ) : (
    <BigCelebration key={celebration.id} c={celebration} onDone={dismiss} />
  );
}

function SmallCelebration({ c, onDone }: { c: Celebration; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(anim, { toValue: 1, useNativeDriver: NATIVE_DRIVER, friction: 7, tension: 70 }).start();
    const t = setTimeout(
      () => {
        Animated.timing(anim, { toValue: 0, duration: 220, useNativeDriver: NATIVE_DRIVER }).start(() => onDone());
      },
      c.tier === 'goal' ? 5500 : 4200,
    );
    return () => clearTimeout(t);
  }, [anim, onDone, c.tier]);

  const color = categoryColors[c.category];
  const goal = c.tier === 'goal';
  return (
    <Animated.View
      style={[
        styles.smallWrap,
        {
          bottom: insets.bottom + TAB_BAR_HEIGHT + space.md,
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
        },
      ]}
      accessibilityLiveRegion="polite"
    >
      <Pressable onPress={onDone} style={styles.smallCard} accessibilityRole="button" accessibilityLabel={`${c.title}. ${c.message}. Dismiss`}>
        {goal ? (
          <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.smallIcon}>
            <Icon name="check-decagram" size={26} color={colors.white} />
          </LinearGradient>
        ) : (
          <View style={[styles.smallIcon, { backgroundColor: `${color}33` }]}>
            <Icon name={CATEGORY_ICON[c.category]} size={24} color={color} />
          </View>
        )}
        <View style={styles.smallText}>
          <AppText style={styles.smallTitle}>{c.title}</AppText>
          <AppText variant="small">{c.message}</AppText>
          {c.detail ? <AppText style={styles.smallDetail}>{c.detail}</AppText> : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const CONFETTI_COLORS = ['#8B5CF6', '#DB4BB5', '#F0483E', '#FFFFFF', '#A78BFA'];

function Confetti({ seed }: { seed: string }) {
  const [particles] = useState(() => {
    const rand = seededRandom(seed);
    return Array.from({ length: 28 }, (_, i) => ({
      angle: rand() * Math.PI * 2,
      distance: 90 + rand() * 120,
      spin: (rand() - 0.5) * 720,
      size: 6 + rand() * 6,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      round: rand() > 0.6,
    }));
  });
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start();
  }, [progress]);

  return (
    <View pointerEvents="none" style={styles.confetti}>
      {particles.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: p.size,
            height: p.round ? p.size : p.size * 0.5,
            borderRadius: p.round ? p.size / 2 : 1.5,
            backgroundColor: p.color,
            opacity: progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(p.angle) * p.distance] }) },
              {
                translateY: progress.interpolate({
                  inputRange: [0, 0.6, 1],
                  outputRange: [0, Math.sin(p.angle) * p.distance * 0.8, Math.sin(p.angle) * p.distance + 60],
                }),
              },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

function BigCelebration({ c, onDone }: { c: Celebration; onDone: () => void }) {
  const [scale] = useState(() => new Animated.Value(0.85));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: NATIVE_DRIVER, friction: 6, tension: 80 }),
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: NATIVE_DRIVER }),
    ]).start();
  }, [scale, opacity]);

  const icon: IconName = c.tier === 'milestone' ? 'trophy' : c.tier === 'day' ? 'fire' : CATEGORY_ICON[c.category];

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onDone} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onDone} accessibilityLabel="Dismiss celebration">
        <Animated.View style={[styles.bigCard, { opacity, transform: [{ scale }] }]}>
          <Pressable onPress={() => {}} style={styles.bigInner} accessibilityViewIsModal>
            <View style={styles.badgeWrap}>
              <Confetti seed={c.id} />
              <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.badge}>
                <Icon name={icon} size={44} color={colors.white} />
              </LinearGradient>
            </View>
            <AppText variant="title" center accessibilityRole="header">
              {c.title}
            </AppText>
            <AppText variant="bodyMuted" center>
              {c.message}
            </AppText>
            <ProgressRings counts={c.counts} goals={c.goals} size={96} stroke={9} />
            {c.detail ? (
              <View style={styles.detailPill}>
                <AppText style={styles.detailText} center>
                  {c.detail}
                </AppText>
              </View>
            ) : null}
            <Button label="Love it" onPress={onDone} style={styles.bigButton} />
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  smallWrap: { position: 'absolute', left: space.lg, right: space.lg, alignItems: 'center' },
  smallCard: {
    flexDirection: 'row',
    gap: space.md,
    alignItems: 'center',
    width: '100%',
    maxWidth: 520,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  smallIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  smallText: { flex: 1, gap: 2 },
  smallTitle: { fontSize: 16, fontWeight: '800' },
  smallDetail: { fontSize: 12, color: colors.textDim, marginTop: 2 },
  backdrop: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  bigCard: { width: '100%', maxWidth: 380 },
  bigInner: {
    alignItems: 'center',
    gap: space.md,
    padding: space.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: '#3A2560',
  },
  badgeWrap: { alignItems: 'center', justifyContent: 'center', width: 120, height: 104 },
  badge: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' },
  confetti: { position: 'absolute', left: 60, top: 52, width: 0, height: 0 },
  detailPill: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.purpleWash,
  },
  detailText: { fontSize: 14, fontWeight: '700', color: colors.text },
  bigButton: { alignSelf: 'stretch', marginTop: space.sm },
});
