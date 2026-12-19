/**
 * The guided posture reset: a quick physical reset (drop the shoulders, roll
 * them, tuck the chin...) and then a short check of how you're set up.
 */
import type { IconName } from './types';

export type PostureMode = 'seated' | 'standing';

export interface PostureStep {
  id: string;
  title: string;
  cue: string;
  seconds: number;
  icon: IconName;
}

const DROP: PostureStep = {
  id: 'drop',
  title: 'Drop your shoulders',
  cue: 'Let them fall away from your ears. Unclench your jaw and soften your face.',
  seconds: 6,
  icon: 'arrow-down-bold-circle-outline',
};

const ROLL: PostureStep = {
  id: 'roll',
  title: 'Roll them back',
  cue: 'Five slow shoulder rolls: up towards your ears, back, and down.',
  seconds: 12,
  icon: 'refresh',
};

const SQUEEZE: PostureStep = {
  id: 'squeeze',
  title: 'Squeeze and hold',
  cue: 'Draw your shoulder blades back and down, like tucking them into your back pockets.',
  seconds: 6,
  icon: 'arrow-collapse-horizontal',
};

const CHIN: PostureStep = {
  id: 'chin',
  title: 'Chin tuck',
  cue: 'Glide your head straight back, making a double chin. Hold for 3, release. Twice more.',
  seconds: 10,
  icon: 'head-outline',
};

const BREATHE: PostureStep = {
  id: 'breathe',
  title: 'One big breath',
  cue: 'Breathe in through your nose, deep into your belly… and slowly all the way out.',
  seconds: 8,
  icon: 'weather-windy',
};

export const POSTURE_STEPS: Record<PostureMode, PostureStep[]> = {
  seated: [
    DROP,
    ROLL,
    SQUEEZE,
    CHIN,
    {
      id: 'stack',
      title: 'Stack up tall',
      cue: 'Feet flat, sitting on your sit-bones. Ears over shoulders, shoulders over hips. Grow tall through the crown of your head.',
      seconds: 8,
      icon: 'human-male-height-variant',
    },
    BREATHE,
  ],
  standing: [
    DROP,
    ROLL,
    {
      id: 'stance',
      title: 'Even stance',
      cue: 'Feet hip-width apart, weight even across both feet, knees soft rather than locked.',
      seconds: 6,
      icon: 'shoe-print',
    },
    CHIN,
    {
      id: 'stack',
      title: 'Stack up tall',
      cue: 'Ears over shoulders over hips over ankles. Draw your belly button gently in.',
      seconds: 8,
      icon: 'human-male-height-variant',
    },
    BREATHE,
  ],
};

export const POSTURE_CHECKLIST: Record<PostureMode, string[]> = {
  seated: [
    'Feet flat on the floor',
    'Knees roughly level with your hips',
    'Lower back supported by the chair',
    'Top of the screen at eye level, about an arm’s length away',
    'Elbows close to your sides, bent around 90°',
    'Wrists straight, shoulders relaxed',
  ],
  standing: [
    'Weight even on both feet, knees soft',
    'Ribs stacked over your hips',
    'Shoulders relaxed and gently back',
    'Chin level, ears over shoulders',
    'Phone or screen raised to eye level',
  ],
};

export function postureRoutineSeconds(mode: PostureMode): number {
  return POSTURE_STEPS[mode].reduce((sum, s) => sum + s.seconds, 0);
}
