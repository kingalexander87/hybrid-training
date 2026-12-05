# Hybrid Training

A mobile-first training app for Alex: hybrid lifting, HYROX, and Ironman 70.3, plus the meal pattern from his nutritionist Kira. It is an ongoing plan, not a challenge.

The app is a static site. Everything he logs stays on the phone (localStorage, with a copy in IndexedDB). There is no account and no server.

Live site, after the steps below: <https://kingalexander87.github.io/hybrid-training/>

## Run

```bash
npm install
npm run dev
```

Open <http://127.0.0.1:5173/hybrid-training/>. The Vite `base` is `/hybrid-training/` so the dev URL includes that path, same as GitHub Pages.

```bash
npm test
npm run build
npm run preview
```

Preview serves the production build at <http://127.0.0.1:4173/hybrid-training/>.

## Deploy

Pushes to `main` run `.github/workflows/pages.yml`. The workflow uses `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`. It tests, builds, and deploys the `dist` folder.

**GitHub Pages has to be turned on once by hand.** In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The first deploy runs on the next push to `main` (or with Actions → Deploy to GitHub Pages → Run workflow). Until that source is set, the workflow can succeed at building and still have nowhere to publish.

The site URL is <https://kingalexander87.github.io/hybrid-training/>.

## Add to the home screen

The production build is an installable PWA (manifest, service worker, offline cache).

**iPhone:** open the site in Safari → Share → **Add to Home Screen**. It then opens full screen without the Safari bar.

**Android:** open the site in Chrome → menu → **Install app** or **Add to Home screen**.

Logging, weigh-ins, meals, and events stay in that browser profile. Export a backup from Settings before changing phones or clearing site data.

## What’s in the app

- **Today.** Opens on the ready session for the local day. The default week is push, legs, easy cardio, pull, a HYROX-style circuit, a longer easy run, and a short easy run or rest. Lifting is 3–4 × 8–12 with 1–2 reps in reserve.
- **Events.** Add a HYROX, running race, triathlon / 70.3, or other event. The week rebuilds by phase (base, build, specific, taper, race week) from the Monday of the current week versus the event date. Strength stays in the week. **Usual hybrid week** turns the event plan off.
- **Session.** Big targets for one hand: swap an exercise for something his equipment can do, add a movement, notes, and mark the day complete. **Lift logging is off by default.** Turn it on in Settings to record sets, see last time, and get a nudge to add a rep before adding weight.
- **Food.** 125 g protein (editable) with a running total, meal windows, daily checks, quick-add foods, a timed log, and Kira’s food rules. No calorie counting.
- **Weight.** Weigh-ins and a 7-day average. No target weight and no countdown.
- **History.** Calendar, streak, and this week’s completed sessions and logged sets.
- **Recovery.** Massage gun, compression boots, and gym sauna (the list is editable), plus a short stretch list tied to the day’s training.

Equipment defaults to dumbbells, a bench, a leg press, and a bike. Change it in Settings and unstarted sessions swap movements to match. Bodyweight and outdoor running stay available.

## Nutrition JSON

On the Food tab, paste JSON to update the plan. Any of these keys can be omitted; omitted sections stay as they are.

```json
{
  "proteinTargetG": 125,
  "mealWindows": [
    { "id": "lunch", "label": "Lunch", "time": "1:30–2:30", "guidance": "Rice capped at 1 cup. Extra vegetables." }
  ],
  "quickFoods": [
    { "id": "smoothie", "name": "Smoothie", "proteinG": 45, "detail": "Greek yogurt, berries, spinach, whey, milk", "group": "meal" }
  ],
  "rules": {
    "good": ["Fat, fiber, and protein together"],
    "limit": ["Late-night eating"],
    "notes": ["Treats are fine in moderation, just not late at night."]
  }
}
```

- `proteinTargetG`: number from 0 to 400.
- `mealWindows`: list of `{ id?, label, time, guidance }`.
- `quickFoods`: list of `{ id?, name, proteinG, detail?, group? }`. `group` is `meal`, `snack`, or `drink`. `proteinG` is 0–200.
- `rules`: `{ good: string[], limit: string[], notes: string[] }`.

A full starter file is `examples/nutrition.json`. The same shape is shown in the app. A full phone backup (sessions, weight, and the rest) imports from Settings, not from the meal box.

## Data and a later sync

`src/data/storage.ts` reads and writes one snapshot. localStorage is the synchronous copy (so a refresh cannot lose the last tap). IndexedDB keeps a second copy and wins if it is newer, which covers a cleared localStorage that still has the database.

`src/data/sync.ts` defines `SyncProvider`. The shipped provider is `localOnlySync`. It does not upload anything. A Supabase adapter can implement the same interface later. Nothing calls `push` or `pull` today.

`src/data/nutritionSource.ts` defines `NutritionSource` for a future remote `nutrition.json` URL. It returns null. Paste-import is the path that works now.

Backup shape (`schemaVersion: 1`): `profile`, `settings` (including `liftLogging`, `theme`, `equipment`, `activeEventId`), `customEquipment`, `nutrition`, `events`, `sessions`, `weighIns`, `foodLog`, `checks`, `recoveryTools`, `recoveryLogs`, `integrations`.

## Prescriptions

Every lift shows its work on the card: sets and reps (`4 × 6–10` or `3 × 12–15`), rest, tempo when it matters (`3-1-1`), and an effort cue (`RIR 1–2` or `Last set to failure`). Compounds in the default week are 3–4 × 6–10 at RIR 1–2 with about 2 minutes’ rest. Isolation is 3 × 12–15 with a shorter rest. Laterals and calves use a drop set; triceps and curls take the last set to failure and are supersetted with the abs. Friday’s stations are EMOM. Tap a tag for a one-line how-to. **Prescription** on the card edits that exercise. Overload suggestions follow the prescribed range, and taper/race weeks drop a set and the grinding tags.

## Foldable screen

The closed phone stays the single column. When the window is at least 600px wide and 520px tall (the inner display of a fold, or a large landscape window), Today puts the session list beside the exercise editor, Food puts the log beside the meal rules, and Weight and History give the chart and calendar the extra room. A short landscape phone stays one column. Folding or unfolding does not reset the workout: the same fields stay mounted, and a focused set keeps the keyboard. Layout uses the viewport and a CSS container on the app shell, not a device check. The manifest is `display: standalone` and `orientation: any`, so both screens can install it.

## Preview demo

Settings has **Load demo data** and **Clear demo data**. Loading parks the real snapshot in this browser and shows a sample (about three weeks of sessions, a HYROX date ten weeks out, a week of weigh-ins, today’s meals, two recovery logs). Clearing puts the real snapshot back. The two are not merged.

## Phase rules

Counted from the Monday of the week being shown, to the event date:

| Days from that Monday | Phase |
| --- | --- |
| event already passed | back to the usual hybrid week |
| 0–6 | race week |
| 7–27 | taper |
| 28–62 | specific |
| 63–118 | build |
| 119+ | base |
