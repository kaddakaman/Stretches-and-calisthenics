/**
 * Choose which calisthenics exercises rotate as the daily challenge.
 * One a day, in turn; at least one has to stay in the rotation.
 */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ChallengeOption } from '@/components/ChallengeOption';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/Controls';
import { ModalHeader } from '@/components/ui/ModalHeader';
import { Screen } from '@/components/ui/Screen';
import { space } from '@/constants/theme';
import { CALISTHENICS, DIFFICULTY_LABEL } from '@/data/exercises';
import type { Difficulty } from '@/data/types';
import { selectionHaptic } from '@/services/feedback';
import { useAppStore } from '@/store/useAppStore';

const GROUPS: { difficulty: Difficulty; blurb: string }[] = [
  { difficulty: 'gentle', blurb: 'Easy on the joints. Great for starting out or busy days.' },
  { difficulty: 'easy', blurb: 'The everyday basics.' },
  { difficulty: 'moderate', blurb: 'A step up when the easy ones feel easy.' },
];

export default function ChallengesScreen() {
  const pool = useAppStore((s) => s.settings.challengePool);
  const toggle = useAppStore((s) => s.toggleChallenge);
  const showToast = useAppStore((s) => s.showToast);
  const feedback = useAppStore((s) => s.settings.feedback);

  const onToggle = (id: string) => {
    if (pool.length === 1 && pool[0] === id) {
      showToast('Keep at least one exercise in your rotation.');
      return;
    }
    selectionHaptic(feedback);
    toggle(id);
  };

  return (
    <Screen
      modal
      topBar={<ModalHeader title="My daily challenges" />}
      footer={<Button label={`Done · ${pool.length} selected`} onPress={() => router.back()} />}
    >
      <AppText variant="bodyMuted">
        Pick the calisthenics you’d like as your daily challenge. Each day brings the next one in the rotation, and you can always swap.
      </AppText>
      {GROUPS.map((g) => {
        const items = CALISTHENICS.filter((e) => e.difficulty === g.difficulty);
        if (!items.length) return null;
        return (
          <View key={g.difficulty} style={styles.group}>
            <SectionHeader title={DIFFICULTY_LABEL[g.difficulty]} />
            <AppText variant="small" style={styles.blurb}>
              {g.blurb}
            </AppText>
            {items.map((e) => (
              <ChallengeOption key={e.id} exercise={e} selected={pool.includes(e.id)} onPress={() => onToggle(e.id)} />
            ))}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  blurb: { marginTop: space.sm, marginBottom: space.xs },
});
