# Prep! demo video

An ~80 s product demo (v0.4: pains → the practice room → the plan → the ending, as one continuous shot, cut to music) made with [Remotion](https://www.remotion.dev/). Story and scene list: [`STORYBOARD.md`](STORYBOARD.md).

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
npm run audio          # only the soundtracks → public/audio/
npm run clips          # clips for slides, with and without sound → out/clips/
npm run fast           # 2× versions, with and without sound → out/fast/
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

`scripts/audio.mjs` builds `public/audio/mix.wav`: it downloads the music on first run, plays it straight to bar 36,
jumps to the song's outro (bar 52) so the music ends with the video, and adds synthesised sound effects (whoosh,
click, pop, chime) on the beats listed in its `SFX` table.

Music: "What About Action?" by Diego Nava from [Mixkit](https://mixkit.co/free-stock-music/), under the Mixkit Stock
Music Free License: free for commercial and non-commercial web, social and ad videos with no attribution needed; not
allowed in TV/radio broadcasts, CDs/DVDs or video games. The mp3 is not committed. The sound effects are generated
by the script.

## Export an MP4 to share

The captured footage (`public/rec`, `public/shots`) is not in git, so on a fresh checkout run the capture once first
(the site must be running on http://localhost:5173). Then, in `demo/`:

```bash
npm run render         # → demo/out/prep-demo.mp4 (1920×1080, 30 fps, ~80 s with sound, ~19 MB, takes a few minutes)
```

The file is small enough to send by LINE, email or Google Drive.

## Clips for slides

`npm run clips` renders four clips cut from the full video (`src/clips.ts`), each as `<name>.mp4` (music and sound
effects, faded in and out) and `<name>-silent.mp4` (no audio track, for talking over):

| Clip | Bars | What |
| --- | --- | --- |
| `clip1-problem` | 0–8 + 35–40.5 | the pains, then straight into the ending and slogan (~27 s) |
| `clip2-practice` | 8–24 | the practice room, 1-on-1 / panel / group, the result (~32 s) |
| `clip3-plan` | 24–40.5 | plan → daily tasks → prep list → the offer → slogan (~33 s) |
| `clip4-features` | 8–40.5 | the two key features back to back: practice, then plan → offer → slogan (~64 s) |

`node scripts/clips.mjs clip4-features` renders only the clips named.

## 2× versions

`npm run fast` renders (`src/Fast.tsx`) `out/fast/prep-demo-fast.mp4` (the whole video, ~40 s) and `out/fast/features-fast.mp4`
(practice + plan + slogan, ~32 s), each also as `-silent`. The picture runs at double speed (a `Sequence` with `playbackRate={2}`);
the music stays at its own tempo, so each old beat lands on an eighth note and the flash still hits the drop: the music
starts 16 (or 20) bars into the song and jumps from song bar 34 to the outro at 52 where the video reaches bar 36.

## Files

| Path | What |
| --- | --- |
| `capture/capture.mjs` | Playwright script that records the product screens |
| `src/beat.ts` | The beat grid (121 BPM): `b(n)` = frame of beat n |
| `src/timeline.ts` | Scene order, placed on the bars of the music |
| `scripts/audio.mjs` | Downloads and cuts the music, synthesises the sound effects, mixes on the beat grid (full video and clips) |
| `src/clips.ts`, `src/Clip.tsx`, `scripts/clips.mjs` | The clips for slides |
| `src/Fast.tsx`, `scripts/fast.mjs` | The 2× versions |
| `src/scenes/*.tsx` | One file per act: `Opening`, `RoomAct`, `Formats`, `PlanAct`, `Ending`; `Wipe` is the shared wipe |
| `src/recs.tsx` | Plays a screencast by time and redraws the cursor from the recorded clicks |
| `src/motion.ts` | Keyframes and easing |
| `src/art.tsx` | Illustrations (people, webcam view, clock, offer phone) |
| `src/components.tsx` | Card, headline, browser frame, chips, icons, confetti |
| `src/theme.ts` | Prep! colours and fonts |
