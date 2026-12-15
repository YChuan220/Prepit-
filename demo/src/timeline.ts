// Scene order, placed on the bars of the music (4 beats a bar, see beat.ts). Scenes hand over to each other
// without fades: each one starts exactly where the previous one ends (purple iris, the room frame, a wipe, purple).
import { b, FPS } from './beat';

export { FPS };

// [first bar, end bar). The music: intro bars 0–8, main section 8–24, quiet breakdown 24–32, the drop at 32,
// then (cut in scripts/audio.mjs) the song's outro from bar 36, ending at bar 40.
const BARS = [
  { id: 'opening', from: 0, to: 8 }, // 0:00 Act 1: the pains (alone / friends / no feedback) over the intro
  { id: 'room', from: 8, to: 17 }, // 0:16 Act 2: brand on the first beat of the main section, the room, feedback
  { id: 'formats', from: 17, to: 24 }, // 0:34 Act 2: one-on-one, panel, group → the result
  { id: 'plan', from: 24, to: 35 }, // 0:48 Act 3: plan, daily tasks, prep list over the breakdown; the offer on the drop
  { id: 'ending', from: 35, to: 40.5 }, // 1:09 Act 4: core value and slogan over the outro
] as const;

export type SceneId = (typeof BARS)[number]['id'];

export const SCENES = BARS.map((s) => {
  const start = Math.round(b(s.from * 4));
  return { id: s.id as SceneId, start, frames: Math.round(b(s.to * 4)) - start };
});

export const TOTAL = SCENES.reduce((n, s) => n + s.frames, 0);

/** First frame of each scene. */
export const START = Object.fromEntries(SCENES.map((s) => [s.id, s.start])) as Record<SceneId, number>;
