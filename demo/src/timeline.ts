// Scene order, placed on the bars of the music (4 beats a bar, see beat.ts). Scenes hand over to each other
// without fades: each one starts exactly where the previous one ends (purple iris, the room frame, a wipe, purple).
import { b, FPS } from './beat';

export { FPS };

// [first bar, end bar) of the video: 24 bars = 47.6 s (Felix 12/16: 45–48 s, three things: the pain, the practice
// room with its three formats, the plan). The music is cut together in scripts/audio.mjs (SEGMENTS): the end of the intro under the
// pain, the main section from the brand, the build of the breakdown under the plan, the drop on the flash, and the
// song's own ending under the slogan.
const BARS = [
  { id: 'opening', from: 0, to: 3 }, // 0:00 one pain: alone, no feedback beyond your words
  { id: 'room', from: 3, to: 9 }, // 0:06 brand on the main section's first beat; the room reads eyes and gestures
  { id: 'formats', from: 9, to: 15 }, // 0:18 1-on-1, panel, group → flips into the result: scored
  { id: 'plan', from: 15, to: 21 }, // 0:30 date → plan to the day → daily check-in; the offer on the drop (bar 19)
  { id: 'ending', from: 21, to: 24 }, // 0:42 slogan, "Let's prep!" clicked
] as const;

export type SceneId = (typeof BARS)[number]['id'];

export const SCENES = BARS.map((s) => {
  const start = Math.round(b(s.from * 4));
  return { id: s.id as SceneId, start, frames: Math.round(b(s.to * 4)) - start };
});

export const TOTAL = SCENES.reduce((n, s) => n + s.frames, 0);

/** First frame of each scene. */
export const START = Object.fromEntries(SCENES.map((s) => [s.id, s.start])) as Record<SceneId, number>;
