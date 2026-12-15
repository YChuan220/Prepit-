# Prep! demo video

An ~87 s product demo (v0.2: pains → the practice room → the plan → the ending, as one continuous shot) made with [Remotion](https://www.remotion.dev/). Story and scene list: [`STORYBOARD.md`](STORYBOARD.md).

## Run

Needs Node 18+ and Google Chrome (used for capturing). From the repo root, start the site first:

```bash
npm run dev            # http://localhost:5173
```

Then, in `demo/`:

```bash
npm install
npm run capture        # walks the product (first run, one-on-one, group, panel, result, daily tasks, prep list) → public/shots, public/rec
npm run studio         # live preview with a timeline (http://localhost:3000)
npm run render         # out/prep-demo.mp4
npm run still -- 300 900 1500        # preview stills of chosen frames → out/stills/
```

`npm run capture` uses the installed Chrome with a fake camera; the gaze and gestures are forced through the room's
test hook (`window.__prep.tracker.setOverride`), so the interviewer's reactions are the real app's reactions to
simulated signals. Captured images are not committed (about 100 MB); run the capture again after UI changes.

## Export an MP4 to share

The captured footage (`public/rec`, `public/shots`) is not in git, so on a fresh checkout run the capture once first
(the site must be running on http://localhost:5173). Then, in `demo/`:

```bash
npm run render         # → demo/out/prep-demo.mp4 (1920×1080, 30 fps, ~87 s, ~17 MB, takes a few minutes)
```

The file is small enough to send by LINE, email or Google Drive.

## Files

| Path | What |
| --- | --- |
| `capture/capture.mjs` | Playwright script that records the product screens |
| `src/timeline.ts` | Scene order and length |
| `src/scenes/*.tsx` | One file per act: `Opening`, `RoomAct`, `Formats`, `PlanAct`, `Ending`; `Wipe` is the shared wipe |
| `src/recs.tsx` | Plays a screencast by time and redraws the cursor from the recorded clicks |
| `src/motion.ts` | Keyframes and easing |
| `src/art.tsx` | Illustrations (people, webcam view, clock, offer phone) |
| `src/components.tsx` | Card, headline, browser frame, chips, icons, confetti |
| `src/theme.ts` | Prep! colours and fonts |
