/** Copy for celebrations and notifications. Placeholders look like {name}. */

export const CHEERS = {
  posture: [
    'Shoulders down, chin up. Looking taller already.',
    'Posture reset done. Your spine thanks you.',
    'Ears over shoulders, shoulders over hips. Textbook.',
    'That’s a reset. Notice how much easier breathing feels?',
    'Tall and tidy. Nice one.',
    'Little resets add up, and that’s one more in the bank.',
    'Your neck just got a mini holiday.',
    'Sitting like a pro. Keep it up!',
  ],
  stretch: [
    'Looser already. Lovely work.',
    'That’s tension you’re not carrying any more.',
    'Stretch done. Your muscles are doing a happy dance.',
    'Nice and loose. Hang on to that feeling.',
    'Flexibility is built one stretch at a time, and that was one.',
    'Ahh. Bet that felt good.',
    'You made time for your body. That counts.',
    'Supple, steady, sorted.',
  ],
  calisthenics: [
    'Strength in the bank. 💪',
    'Every rep counts, and you just did a bunch of them.',
    'That’s how strong gets built: one set at a time.',
    'Done and dusted. Future you is grateful.',
    'Look at you go! Another set down.',
    'Consistency beats intensity, and you’re nailing it.',
    'Reps done. Feel that? That’s progress.',
    'Solid work. You’re getting stronger every day.',
  ],
  firstOfDay: [
    'And we’re off! First one of the day done.',
    'Great start. Beginning is the hardest part.',
    'First tick of the day. Momentum activated.',
  ],
  goalMet: [
    '{category} goal smashed: {n}/{n}!',
    'That’s your {category} goal done for today.',
    '{n}/{n} {category}. Ticked off!',
  ],
  dayComplete: [
    'All three done. Today is officially complete! 🔥',
    'Posture ✓  Stretches ✓  Calisthenics ✓. That’s a full day!',
    'Clean sweep! Every goal ticked off today.',
  ],
  bonus: [
    'Bonus round! Going above and beyond.',
    'Extra credit unlocked. Love the energy.',
    'Already complete and still going. Legend.',
  ],
} as const;

export const MILESTONE_MESSAGES: Record<number, string> = {
  3: 'Three days straight. A habit is forming!',
  7: 'A full week, seven days in a row! 🎉',
  14: 'Two weeks strong. This is just what you do now.',
  21: 'Three weeks! They say that’s when habits stick.',
  30: 'A whole month of showing up for yourself!',
  50: '50 days in a row. Seriously impressive.',
  100: '100-day streak. Absolute legend. 🏆',
  365: 'A full year. Words fail us. 👑',
};

export const POSTURE_NOTIFICATIONS: { title: string; body: string }[] = [
  {
    title: 'Posture check 🔁',
    body: 'Drop your shoulders, roll them back ×3, tuck your chin. Sit tall. Tap for a 50-second reset.',
  },
  {
    title: 'Quick posture reset',
    body: 'Shoulders away from your ears… roll them back… chin gently tucked. Ears over shoulders. Nice.',
  },
  {
    title: 'How are you sitting?',
    body: 'Unclench your jaw, drop your shoulders, roll them back and grow tall. Tap to tick it off.',
  },
  {
    title: 'Posture check 👀',
    body: 'Hunched over? Happens to everyone. Drop, roll, tuck, stack. 30 seconds.',
  },
  {
    title: 'Reset time',
    body: 'Drop the shoulders. Roll them back. Long neck, soft breath. Feel taller?',
  },
  {
    title: 'Stand-tall moment',
    body: 'Feet flat, shoulders down and back, chin level. One deep breath. Done!',
  },
  {
    title: 'Posture ping',
    body: 'Screen creeping closer? Sit back, drop your shoulders and roll them back three times.',
  },
  {
    title: 'Little reset, big difference',
    body: 'Shoulder rolls ×5, chin tuck ×3, one big breath. Your neck will thank you.',
  },
];

export const STRETCH_OPENERS = ['Stretch break', 'Time to loosen up', 'Quick stretch', 'Stretch o’clock'];

export const CHALLENGE_TITLES = ['Today’s challenge 💪', 'Challenge time', 'Ready for a few reps?', 'Strength snack time'];

export const NUDGE_FUTURE = {
  title: 'Evening check-in 💜',
  body: 'Posture, stretches and today’s challenge: a few minutes now keeps your streak going.',
};
