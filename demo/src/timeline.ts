// Scene order, placed on the bars of the music (4 beats a bar, see beat.ts). Scenes hand over to each other
// without fades: each one starts exactly where the previous one ends (purple iris, the room frame, a wipe, purple).
import { b, FPS } from './beat';

export { FPS };

// [first bar, end bar) of the video. The music starts at song bar 4 (SONG_BAR), so video bar v plays song bar v + 4:
// the second half of the intro under the opening, the main section (song 8–24) from the brand, the quiet breakdown
// (24–32) under the plan, the drop (32) on the flash, then (cut in scripts/audio.mjs) the song's outro.
export const SONG_BAR = 4;
const BARS = [
  { id: 'opening', from: 0, to: 4 }, // 0:00 Act 1: one pain: alone, no feedback beyond your words
  { id: 'room', from: 4, to: 13 }, // 0:08 Act 2: brand on the first beat of the main section, the room, feedback
  { id: 'formats', from: 13, to: 20 }, // 0:26 Act 2: 1-on-1, panel, group → the result
  { id: 'plan', from: 20, to: 31 }, // 0:40 Act 3: plan, daily tasks, prep list over the breakdown; the offer on the drop
  { id: 'ending', from: 31, to: 36.5 }, // 1:01 Act 4: core value and slogan over the outro
] as const;

export type SceneId = (typeof BARS)[number]['id'];

export const SCENES = BARS.map((s) => {
  const start = Math.round(b(s.from * 4));
  return { id: s.id as SceneId, start, frames: Math.round(b(s.to * 4)) - start };
});

export const TOTAL = SCENES.reduce((n, s) => n + s.frames, 0);

/** First frame of each scene. */
export const START = Object.fromEntries(SCENES.map((s) => [s.id, s.start])) as Record<SceneId, number>;
