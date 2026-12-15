# Prep! demo video

A ~66 s product demo made with [Remotion](https://www.remotion.dev/). Story and scene list: [`STORYBOARD.md`](STORYBOARD.md).

## Run

Needs Node 18+ and Google Chrome (used for capturing). From the repo root, start the site first:

```bash
npm run dev            # http://localhost:5173
```

Then, in `demo/`:

```bash
npm install
npm run capture        # walks the first-run flow and saves real screens to public/shots and public/room
npm run studio         # live preview with a timeline (http://localhost:3000)
npm run render         # out/prep-demo.mp4
node scripts/stills.mjs 300 900 1500   # preview stills of chosen frames → out/stills/
```

`npm run capture` uses the installed Chrome with a fake camera; the gaze and gestures are forced through the room's
test hook (`window.__prep.tracker.setOverride`), so the interviewer's reactions are the real app's reactions to
simulated signals. Captured images are not committed (about 40 MB); run the capture again after UI changes.

## Files

| Path | What |
| --- | --- |
| `capture/capture.mjs` | Playwright script that records the product screens |
| `src/timeline.ts` | Scene order and length |
| `src/scenes/*.tsx` | One file per scene |
| `src/components.tsx` | Card, headline, browser frame, chips, icons |
| `src/theme.ts` | Prep! colours and fonts |
