# Limber Up

A small daily-movement app for iPhone and Android. It reminds you through the day to do a quick **posture check**, a **stretch** and one simple **calisthenics challenge**. Do all three and the day is complete; string complete days together and you build a streak.

Built with Expo (React Native) and TypeScript. Everything stays on the phone: no account, no server, no tracking.

## What it does

- **Reminders you control.** Posture checks every 30 min to 3 h, stretch breaks every 1 to 4 h, and your daily challenge at up to three times you pick. There's also an optional morning kick-off and an evening check-in that only fires if today isn't complete yet.
- **Sleep mode and do not disturb.** Set a bedtime and wake-up time and nothing fires overnight. Pause everything for 30 min, 1, 2 or 4 hours, until morning, or until you turn it back on.
- **Posture reset.** A posture notification includes the quick reset right in the text ("Drop your shoulders, roll them back ×3, tuck your chin"). Tap it for a guided 50-second reset: drop the shoulders, roll them back, squeeze, chin tuck, stack up tall, one big breath. Then a quick desk or standing checklist. You can tick **Done ✓** straight from the notification too.
- **Exercise library.** 26 stretches (neck, shoulders, upper and lower back, chest, hips, legs, wrists) and 21 low-intensity calisthenics (wall, incline, knee and full push-ups, squats, lunges, glute bridges, planks and more). Each has numbered how-to steps, form tips and common mistakes to avoid. Most calisthenics also link to an easier or harder version, and a few come with safety notes.
- **Start, then Done.** Tap Start to begin. Holds get a countdown with a cue to switch sides, rep exercises get a rep counter. Tap Done when you've finished, or log something you already did.
- **Encouragement.** Every completion gets a written cheer, a chime and a haptic tap. Spoken cheers are optional. Meeting a goal gets a bigger cheer; completing the day or hitting a streak milestone (3, 7, 14, 30 days…) gets confetti.
- **Daily challenges.** Pick which calisthenics rotate as your challenge, one a day. Swap today's for anything else whenever you like.
- **Progress.** Current and best streak, this week vs last week per category, plain-English callouts like "Last Saturday: 1 calisthenics exercise. Today: 3. That's real progress.", a 7/14/30-day stacked chart (with a table view), a month calendar of complete days, and personal bests per exercise.
- **Your goals.** Set how many of each you want per day (3 posture checks, 2 stretches and 1 calisthenics by default). Changing a goal applies from today on; past days keep the goals they had.

Red, black and purple throughout. The three category colours were checked with a colour-vision-deficiency validator against the card background, and charts always pair colour with a label, icon or legend.

## Run it

You need Node 20+ and the **Expo Go** app on your phone.

```bash
npm install
npx expo start
```

Scan the QR code with your phone's camera (iPhone) or with Expo Go (Android). The app opens straight into a short setup: pick your challenge exercises, set your sleep hours and reminder pace, and allow notifications.

Good to know about Expo Go:

- **Local reminders work in Expo Go.** Expo Go may warn that *push* notifications aren't supported. This app doesn't use push (everything is scheduled on the device), so you can ignore that.
- **The custom chime on notifications needs a real build.** In Expo Go, notifications use the system sound. The in-app chime works everywhere.
- **Notification buttons** (Done ✓, Start, In 30 min) are set up for iOS and Android but haven't been tested on a device yet. If they don't show in Expo Go, try a build (below).

To try it in a browser: `npx expo start --web`. Everything works except reminders and haptics.

## Build an installable app

With an [Expo account](https://expo.dev/signup):

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview   # an APK you can install directly
eas build -p ios --profile production    # needs an Apple Developer account
```

The first build asks you to choose an app ID (for example `com.yourname.limberup`) and saves it to `app.json`.

## How reminders are scheduled

`src/lib/schedule.ts` turns your settings into a plan; `src/services/notifications.ts` hands it to the phone.

- Reminders only fall inside your waking hours. Posture and stretch reminders stop 15 minutes before bedtime, and challenge times that land in sleep hours are skipped.
- Reminders closer than 15 minutes apart are merged; the bigger one wins (challenge, then stretch, then posture).
- iOS lets an app keep 64 reminders scheduled at once. The app stays under that, and if your settings would go over, it spaces out posture checks and tells you so on the Reminders screen.
- Do not disturb skips the reminders that fall inside the pause. The usual pattern is restored the next time you open the app, so if you pause and then don't open it for a couple of days, a few of those time slots stay quiet until you do.
- The plan is rebuilt whenever you change a setting, log an activity or open the app. Once today is complete, the evening check-in for today is dropped.
- Android may deliver reminders a few minutes late to save battery (the app doesn't request exact alarms). Reminders survive a phone restart.

## Project layout

```
src/
  app/            Screens (Expo Router): Today, Library, Progress, Reminders tabs;
                  exercise detail, posture reset, onboarding, challenge pickers
  components/     UI kit, progress rings, charts, session timer, celebrations
  data/           Exercise library, posture reset steps, encouraging messages
  lib/            Pure logic: scheduling, streaks and stats, dates (unit tested)
  services/       Notifications, sound and haptics
  store/          App state (Zustand), saved on the device
assets/           Icons, splash and sounds
scripts/          Regenerate the icons (needs Playwright) and the sounds
```

## Checks

```bash
npm test            # unit tests: scheduling, sleep windows, DND, streaks, stats
npm run typecheck
npm run lint
```

## Make it yours

- Exercises: `src/data/exercises.ts` (each entry has steps, tips, mistakes and a dose like `2 × 10`).
- Messages and notification copy: `src/data/messages.ts`.
- Colours: `src/constants/theme.ts`.
- Icons: edit `scripts/generate-icons.mjs`, then `node scripts/generate-icons.mjs`.
- Sounds: `python3 scripts/generate-sounds.py` (synthesised from scratch, so there's nothing to license).

## A note on safety

This is general fitness guidance, not medical advice. Move within a comfortable range, stop if anything hurts, and check with a health professional if you have an injury or condition.
