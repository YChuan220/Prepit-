// Clips for slides, cut from the full video by bars (see timeline.ts). Keep in step with CLIPS in
// scripts/audio.mjs, which builds each clip's soundtrack from the same bars.
import { b } from './beat';

export const CLIPS = {
  // pains → straight into the ending (Act 1 closes into purple, the ending opens on purple)
  'clip1-problem': [[0, 8], [35, 40.5]],
  // the practice room, the three formats, the result
  'clip2-practice': [[8, 24]],
  // plan → daily tasks → prep list → offer → slogan
  'clip3-plan': [[24, 40.5]],
  // the two key features back to back: practice room + formats, then plan → offer → slogan (~64 s)
  'clip4-features': [[8, 40.5]],
} as const;

export type ClipId = keyof typeof CLIPS;

const frameOfBar = (bar: number) => Math.round(b(bar * 4));

/** [from, to) frames of the full video for each segment of a clip. */
export const clipSegments = (id: ClipId) => CLIPS[id].map(([a, z]) => [frameOfBar(a), frameOfBar(z)] as const);
export const clipLength = (id: ClipId) => clipSegments(id).reduce((n, [a, z]) => n + z - a, 0);
