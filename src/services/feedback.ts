/**
 * Positive reinforcement: a chime, a haptic tap and (optionally) a spoken cheer.
 * Every call is fire-and-forget and fails silently: feedback should never crash the app.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import type { CelebrationTier } from '@/lib/encouragement';
import type { FeedbackSettings } from '@/lib/types';

const SOUNDS = {
  chime: require('../../assets/sounds/chime.wav'),
  fanfare: require('../../assets/sounds/fanfare.wav'),
  tick: require('../../assets/sounds/tick.wav'),
};

type SoundName = keyof typeof SOUNDS;

const players: Partial<Record<SoundName, AudioPlayer>> = {};
let audioReady: Promise<void> | null = null;

function ensureAudioMode(): Promise<void> {
  if (!audioReady) {
    // Respect the silent switch and play over (not instead of) any music.
    audioReady = setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  }
  return audioReady;
}

function player(name: SoundName): AudioPlayer | null {
  try {
    if (!players[name]) players[name] = createAudioPlayer(SOUNDS[name]);
    return players[name] ?? null;
  } catch {
    return null;
  }
}

export async function playSound(name: SoundName): Promise<void> {
  try {
    await ensureAudioMode();
    const p = player(name);
    if (!p) return;
    await p.seekTo(0);
    p.play();
  } catch {
    // Audio is a nice-to-have.
  }
}

const canHaptic = Platform.OS === 'ios' || Platform.OS === 'android';

export function tapHaptic(settings: FeedbackSettings): void {
  if (!settings.haptics || !canHaptic) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function selectionHaptic(settings: FeedbackSettings): void {
  if (!settings.haptics || !canHaptic) return;
  Haptics.selectionAsync().catch(() => {});
}

/** A softer cue for "switch sides" / "next step" moments in a timed hold. */
export function cue(settings: FeedbackSettings): void {
  if (settings.haptics && canHaptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  if (settings.chime) void playSound('tick');
}

function stripEmoji(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2705}\u{2713}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function speak(text: string): void {
  try {
    Speech.stop();
    Speech.speak(stripEmoji(text), { rate: 1.0, pitch: 1.05 });
  } catch {
    // Text-to-speech unavailable.
  }
}

export function celebrate(tier: CelebrationTier, spokenText: string, settings: FeedbackSettings): void {
  const big = tier === 'day' || tier === 'milestone';
  if (settings.chime) void playSound(big ? 'fanfare' : 'chime');
  if (settings.haptics && canHaptic) {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }
  if (settings.voice) speak(spokenText);
}
