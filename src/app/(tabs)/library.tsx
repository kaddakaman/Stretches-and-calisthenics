import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ExerciseCard } from '@/components/ExerciseCard';
import { AppText } from '@/components/ui/AppText';
import { Chip } from '@/components/ui/Chip';
import { Segmented } from '@/components/ui/Controls';
import { Screen } from '@/components/ui/Screen';
import { space } from '@/constants/theme';
import { BODY_AREA_FILTERS, CALISTHENICS, STRETCHES } from '@/data/exercises';
import type { ExerciseKind } from '@/data/types';
import { useClock } from '@/hooks/useClock';
import { useToday } from '@/hooks/useToday';
import { useAppStore } from '@/store/useAppStore';

export default function LibraryScreen() {
  const [kind, setKind] = useState<ExerciseKind>('stretch');
  const [area, setArea] = useState<string | null>(null);
  const pool = useAppStore((s) => s.settings.challengePool);
  const now = useClock();
  const { todayLogs } = useToday(now);

  const doneCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of todayLogs) if (l.exerciseId) map.set(l.exerciseId, (map.get(l.exerciseId) ?? 0) + 1);
    return map;
  }, [todayLogs]);

  const source = kind === 'stretch' ? STRETCHES : CALISTHENICS;
  const filters = BODY_AREA_FILTERS.filter((f) => source.some((e) => e.targets.some((t) => f.areas.includes(t))));
  const activeFilter = filters.find((f) => f.id === area);
  const list = activeFilter ? source.filter((e) => e.targets.some((t) => activeFilter.areas.includes(t))) : source;

  return (
    <Screen
      withTabBar
      title="Library"
      subtitle={kind === 'stretch' ? 'Gentle stretches for every stiff spot' : 'Simple, low-intensity strength moves'}
    >
      <Segmented
        label="Exercise type"
        value={kind}
        onChange={(k) => {
          setKind(k);
          setArea(null);
        }}
        options={[
          { value: 'stretch', label: `Stretches (${STRETCHES.length})` },
          { value: 'calisthenics', label: `Calisthenics (${CALISTHENICS.length})` },
        ]}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
        <Chip label="All" selected={!area} onPress={() => setArea(null)} />
        {filters.map((f) => (
          <Chip key={f.id} label={f.label} selected={area === f.id} onPress={() => setArea(area === f.id ? null : f.id)} />
        ))}
      </ScrollView>

      {kind === 'calisthenics' ? (
        <AppText variant="small">
          ★ marks exercises in your daily challenge rotation. Open one to add or remove it.
        </AppText>
      ) : null}

      <View style={styles.list}>
        {list.map((e) => (
          <ExerciseCard
            key={e.id}
            exercise={e}
            inChallenges={e.kind === 'calisthenics' && pool.includes(e.id)}
            doneToday={doneCounts.get(e.id)}
            onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipScroll: { marginHorizontal: -space.lg, marginTop: -space.xs },
  chips: { gap: space.sm, paddingHorizontal: space.lg },
  list: { gap: space.sm },
});
