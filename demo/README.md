# Prep! demo video

A 48 s product demo (v0.7: one pain → the practice room and its three formats → the plan → the slogan, as one continuous shot, cut to music) made with [Remotion](https://www.remotion.dev/). Story and scene list: [`STORYBOARD.md`](STORYBOARD.md).

## Run

Needs Node 18+ and Google Chrome (used for capturing). From the repo root, start the site first:

```bash
npm run dev            # http://localhost:5173
```

Then, in `demo/`:

```bash
npm install
npm run capture        # walks the product (first run, one-on-one, group, panel, result, daily tasks, prep list) → public/shots, public/rec
npm run studio         # builds the soundtrack, then a live preview with a timeline (http://localhost:3000)
npm run render         # builds the soundtrack, then out/prep-demo.mp4 (with sound)
npm run audio          # only the soundtrack → public/audio/mix.wav
npm run still -- 300 900 1500        # preview stills of chosen frames → out/stills/
```

`npm run capture` uses the installed Chrome with a fake camera; the gaze and gestures are forced through the room's
test hook (`window.__prep.tracker.setOverride`), so the interviewer's reactions are the real app's reactions to
simulated signals. Captured images are not committed (about 100 MB); run the capture again after UI changes.

## Music and timing

Everything is timed in beats of the soundtrack, not in seconds: `src/beat.ts` holds the grid (121 BPM, `b(n)` is the
frame of beat n in a scene), `src/timeline.ts` places each act on the bars of the song, and every entrance,
transition and cursor click in `src/scenes/*.tsx` is written as `b(…)`. To move something, move it by whole or half
beats and it stays on the music.

`scripts/audio.mjs` builds `public/audio/mix.wav`: it downloads the music on first run and cuts the song together at downbeats
where the chords match (`SEGMENTS`: the brand lands on the main section, the offer on the drop, the slogan on the
song's own ending) so the music ends with the video, and adds synthesised sound effects (whoosh,
click, pop, chime) on the beats listed in its `SFX` table.

Music: "What About Action?" by Diego Nava from [Mixkit](https://mixkit.co/free-stock-music/), under the Mixkit Stock
Music Free License: free for commercial and non-commercial web, social and ad videos with no attribution needed; not
allowed in TV/radio broadcasts, CDs/DVDs or video games. The mp3 is not committed. The sound effects are generated
by the script.

## Export an MP4 to share

The captured footage (`public/rec`, `public/shots`) is not in git, so on a fresh checkout run the capture once first
(the site must be running on http://localhost:5173). Then, in `demo/`:

```bash
npm run render         # → demo/out/prep-demo.mp4 (1920×1080, 30 fps, ~48 s with sound, ~13 MB, takes a few minutes)
```

The file is small enough to send by LINE, email or Google Drive.

## Files

| Path | What |
| --- | --- |
| `capture/capture.mjs` | Playwright script that records the product screens |
| `src/beat.ts` | The beat grid (121 BPM): `b(n)` = frame of beat n |
| `src/timeline.ts` | Scene order, placed on the bars of the music |
| `scripts/audio.mjs` | Downloads and cuts the music, synthesises the sound effects, mixes on the beat grid |
| `src/scenes/*.tsx` | One file per act: `Opening`, `RoomAct`, `Formats`, `PlanAct`, `Ending`; `Wipe` is the shared wipe |
| `src/recs.tsx` | Plays a screencast by time and redraws the cursor from the recorded clicks |
| `src/motion.ts` | Keyframes and easing |
| `src/art.tsx` | Illustrations (people, webcam view, clock, offer phone) |
| `src/components.tsx` | Card, headline, browser frame, chips, icons, confetti |
| `src/theme.ts` | Prep! colours and fonts |
