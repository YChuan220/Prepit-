// Scene order, placed on the bars of the music (4 beats a bar, see beat.ts). Scenes hand over to each other
// without fades: each one starts exactly where the previous one ends (purple iris, the room frame, a wipe, purple).
import { b, FPS } from './beat';

export { FPS };

// [first bar, end bar) of the video: 20 bars = 39.7 s (Felix 12/16: 40 s at most, three things: the pain, the
// practice room, the plan). The music is cut together in scripts/audio.mjs (SEGMENTS): the end of the intro under the
// pain, the main section from the brand, the build of the breakdown under the plan, the drop on the flash, and the
// song's own ending under the slogan.
const BARS = [
  { id: 'opening', from: 0, to: 3 }, // 0:00 one pain: alone, no feedback beyond your words
  { id: 'room', from: 3, to: 9 }, // 0:06 brand on the main section's first beat; the room reads eyes and gestures
  { id: 'result', from: 9, to: 11 }, // 0:18 the room flips into the result: scored
  { id: 'plan', from: 11, to: 17 }, // 0:22 date → plan to the day → daily check-in; the offer on the drop (bar 15)
  { id: 'ending', from: 17, to: 20 }, // 0:34 slogan, "Let's prep!" clicked
] as const;

export type SceneId = (typeof BARS)[number]['id'];

export const SCENES = BARS.map((s) => {
  const start = Math.round(b(s.from * 4));
  return { id: s.id as SceneId, start, frames: Math.round(b(s.to * 4)) - start };
});

export const TOTAL = SCENES.reduce((n, s) => n + s.frames, 0);

/** First frame of each scene. */
export const START = Object.fromEntries(SCENES.map((s) => [s.id, s.start])) as Record<SceneId, number>;
