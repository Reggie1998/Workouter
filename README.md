# Workout

A personal workout planner and tracker. It's a mobile-first PWA that works offline and keeps its data on the device.

- **Plan**: build workouts from exercises with sets, rep ranges and rest times, then put them in a **cycle** (A → B → C → A …). Workouts are not tied to weekdays. Each exercise slot can have **warm-up sets** (not counted in stats), a **set range** (e.g. 1–3), **max reps / to failure**, and **alternatives**, either picked during the workout ("dips or machine press") or **rotated** each time ("pushdown, then overhead extension next Push day").
- **Default plan**: Push / Pull / Lower body ([src/db/plans.ts](src/db/plans.ts)) is installed on first launch. It can also be added from Plan → Workouts.
- **Train**: a live workout clock, per-set weight/reps logging pre-filled from last time, and a rest countdown that starts automatically when you tick a set (±15s, skip, beep and vibration). The screen stays awake, and a reload or crash loses nothing.
- **Week**: how often each muscle was trained this week. Primary = 1×, secondary = 0.5×, counted once per workout. 🔴 not trained · 🟡 some work · 🟢 target reached (default 2×/week, configurable per muscle).
- **Analyze**: per-exercise est. 1RM, top weight and volume over time with PR markers and a progressing/plateau/declining trend, a weekly muscle-frequency heatmap, and workouts per week and their duration.
- **History**: edit or delete past workouts.
- **Settings**: weightings, targets, kg/lb, week start, JSON export/import backup.

## Run

```bash
npm install
npm run dev -- --host   # open the Network URL on your phone (same Wi-Fi)
npm test                # unit tests (domain logic + DB layer)
npm run build && npm run preview   # production build / PWA check
```

## Deploy (GitHub Pages)

Every push to `main` runs tests, builds and publishes via [.github/workflows/deploy.yml](.github/workflows/deploy.yml). The app is then at `https://<user>.github.io/<repo>/`.

One-time setup: create the repo on GitHub, then **Settings → Pages → Source: GitHub Actions**, then push. (A free account needs a public repo for Pages. Your workout data is never in the repo; it lives on the phone.)

To install on a phone, open that URL. On iPhone use Safari → Share → **Add to Home Screen**; on Android use Chrome → ⋮ → **Install app**. After that it runs offline without the computer.

Local check of a sub-path build: `BASE_PATH=/WorkoutApp/ npm run build` (in Git Bash prefix `MSYS_NO_PATHCONV=1`).

## Structure

```
src/domain/   pure logic: types, muscles, cycle, weeklyStats, progress, timer (+ tests)
src/db/       Dexie (IndexedDB) schema, repo (CRUD + soft delete + LWW merge), seed library, backup
src/sync/     SyncAdapter interface + syncNow() for a future backend
src/features/ pages: home, workout, plan, week, analyze, history, settings
src/ui/       shared components
```

## Future sync

Every record has a uuid `id`, `updatedAt` and a soft-delete `deletedAt`. A backend only needs to implement
`SyncAdapter.push(changes)` / `pull(since)` (see [src/sync/types.ts](src/sync/types.ts)). `syncNow()` sends local changes since the last sync and merges remote ones last-write-wins. That is the same merge the JSON import already uses.

## Note (Windows)

`npm test` goes through [scripts/vitest.mjs](scripts/vitest.mjs), which upper-cases the drive letter. With a lowercase `e:\` cwd (VS Code's default), Vitest loads itself twice and fails with "failed to find the runner".
