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

- **Workout.** Opens on the ready session for the local day. The default week is push, legs, easy cardio, pull, a HYROX-style circuit, a longer easy run, and a short easy run or rest. Lifting is 3–4 × 8–12 with 1–2 reps in reserve.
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

Backup shape (`schemaVersion: 1`): `profile`, `settings` (including `liftLogging`, `theme`, `equipment`, `activeEventId`, `weekLayouts`, `defaultWeekOrder`), `customEquipment`, `customFoods`, `nutrition`, `events`, `sessions`, `weighIns`, `foodLog`, `checks`, `recoveryTools`, `recoveryLogs`, `integrations`.

## Equipment profiles

**Big gym** is the default: barbells, a rack, cables, machines, a Smith machine, pull-up bar, sled, SkiErg, rower, assault bike, wall ball, sandbag, kettlebells, and a treadmill, plus the dumbbells, bench, leg press, and bike. **Apartment gym** is the leg press, dumbbells, bench, bike, and rower. Both lists are editable in Settings. On Workout, the chips switch the gym for that day and swap any exercise the chosen room can’t do. The big-gym week is barbell bench, incline press, cable fly and laterals, cable pushdowns, pull-ups, lat pulldown, cable rows, squats, RDL, leg curl and extension, and a Friday of real HYROX stations (SkiErg, sled push, sled pull, burpee broad jumps, row, farmers, sandbag lunges, wall balls). Rower and SkiErg intervals are on the swap list for easy cardio and the short finishers.

## Garmin import

Settings → Integrations → **Import Garmin CSV, GPX, or FIT**. In Garmin Connect that CSV is Activities → Export CSV. The file’s activity type, date, time, distance, average and max heart rate, and calories are stored in the cardio log. A run on a run day, or a ride on a bike day, marks that planned cardio session complete. Importing the same file again does not duplicate it, and a Strava copy of the same workout is treated as the same activity.

## Strava

Strava’s token exchange needs the client secret, so that step runs on a small Vercel API. The static app on GitHub Pages stays as it is. Tokens are saved only in this browser.

Do this once:

1. Open [https://www.strava.com/settings/api](https://www.strava.com/settings/api) and create an app (or open the one you already have).
2. Set the application name to **Hybrid Training**.
3. Set **Website** to the URL you will open the app on. If you connect from GitHub Pages, use `https://kingalexander87.github.io/hybrid-training/`. If you connect from Vercel, use that Vercel URL.
4. Set **Authorization Callback Domain** to the host only, with no `https://` and no path. Pages: `kingalexander87.github.io`. Vercel: `your-app.vercel.app`. Strava only keeps one callback domain, so use the host you will actually press Connect on.
5. Copy the **Client ID** and **Client Secret**.
6. Import this repo into Vercel. Set the environment variables `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, and `VITE_BASE=/` (so the Vercel site is served from the domain root). Deploy.
7. In the app, Settings → Integrations → **API base**, paste the Vercel origin, for example `https://your-app.vercel.app`, with no trailing path. Save happens as you type.
8. Press **Connect Strava**. Approve the `activity:read_all` scope. You come back to the app, and the tokens stay on this phone.
9. Opening the app after that pulls activities newer than the last sync. **Sync Strava now** does it immediately. **Disconnect Strava** deletes the token from this phone.

The API routes are `POST /api/strava/token`, `POST /api/strava/refresh`, `GET /api/strava/config` (client id only), and `GET /api/strava/activities` (a pass-through, because the phone cannot call Strava’s activity list directly). None of them store the token. If API base is empty, the connect button stays hidden and explains why.

GitHub Pages still deploys the static site from `main`. Strava only works once API base points at the Vercel deploy.

## Prescriptions

Every lift shows its work on the card: sets and reps (`4 × 6–10` or `3 × 12–15`), rest, tempo when it matters (`3-1-1`), and an effort cue (`RIR 1–2` or `Last set to failure`). Compounds in the default week are 3–4 × 6–10 at RIR 1–2 with about 2 minutes’ rest. Isolation is 3 × 12–15 with a shorter rest. Laterals and calves use a drop set; triceps and curls take the last set to failure and are supersetted with the abs. Friday’s stations are EMOM. Tap a tag for a one-line how-to. **Prescription** on the card edits that exercise. Overload suggestions follow the prescribed range, and taper/race weeks drop a set and the grinding tags.

## Foldable screen

The closed phone stays the single column, with the tabs along the bottom. When the window is at least 600px wide and 520px tall, Workout puts the session list beside the exercise editor, Food puts the log beside the gauge and quick add, and Weight and History give the chart and calendar the extra room. At about 700px wide and 500px tall, or when the viewport spans a vertical fold (`horizontal-viewport-segments: 2`), those tabs move to a rail on the right, sitting in the thumb’s reach with the safe-area inset. A short landscape phone stays one column. Folding or unfolding does not reset the workout: the same fields stay mounted, and a focused set keeps the keyboard. Layout uses the viewport and a CSS container on the app shell, not a device check. The manifest is `display: standalone` and `orientation: any`, so both screens can install it.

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
