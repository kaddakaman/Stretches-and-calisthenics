/** Timing for guided holds: which side/round you're on, and when to switch. */
import type { Dose } from '../data/types';

export const SWITCH_SECONDS = 5;

export type HoldPhase =
  | { type: 'hold'; index: number; remaining: number; progress: number }
  | { type: 'switch'; index: number; remaining: number }
  | { type: 'finished' };

export function segmentCount(dose: Dose): number {
  if (dose.kind === 'hold') return (dose.sides ?? 1) * (dose.rounds ?? 1);
  return 1;
}

export function segmentSeconds(dose: Dose): number {
  if (dose.kind === 'hold' || dose.kind === 'timed') return dose.seconds;
  return 0;
}

/** Phase of a timed hold / timed movement after `elapsed` seconds. Rep-based doses return null. */
export function holdPhase(dose: Dose, elapsed: number): HoldPhase | null {
  if (dose.kind === 'reps') return null;
  const seconds = dose.seconds;
  const segments = segmentCount(dose);
  const cycle = seconds + SWITCH_SECONDS;
  const index = Math.floor(elapsed / cycle);
  if (index >= segments) return { type: 'finished' };
  const within = elapsed - index * cycle;
  if (within < seconds) {
    return { type: 'hold', index, remaining: Math.ceil(seconds - within), progress: within / seconds };
  }
  if (index === segments - 1) return { type: 'finished' };
  return { type: 'switch', index: index + 1, remaining: Math.ceil(cycle - within) };
}

export function segmentLabel(dose: Dose, index: number): string {
  if (dose.kind !== 'hold') return '';
  const sides = dose.sides ?? 1;
  const rounds = dose.rounds ?? 1;
  const side = sides === 2 ? (index % 2 === 0 ? 'Right side' : 'Left side') : '';
  const round = rounds > 1 ? `Round ${Math.floor(index / sides) + 1} of ${rounds}` : '';
  return [side, round].filter(Boolean).join(' · ') || 'Hold';
}

export function phaseKey(phase: HoldPhase | null): string {
  if (!phase) return 'none';
  return phase.type === 'finished' ? 'finished' : `${phase.type}-${phase.index}`;
}
