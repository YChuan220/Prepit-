// Scene order and length (frames at 30 fps). Change a number here and everything after it shifts.
export const FPS = 30;

export const SCENES = [
  { id: 'prepared', frames: 180 }, // 0:00 You've prepared every answer.
  { id: 'interview', frames: 270 }, // 0:06 Then the interview starts… nobody tells you what they saw.
  { id: 'pains', frames: 165 }, // 0:15 Three missing things
  { id: 'brand', frames: 120 }, // 0:20 Prep! logo
  { id: 'room', frames: 360 }, // 0:24 Real room footage, the interviewer reacts
  { id: 'privacy', frames: 165 }, // 0:36 On-device tracking
  { id: 'result', frames: 270 }, // 0:41 First result, fix this one first
  { id: 'plan', frames: 240 }, // 0:50 Practice path and plan
  { id: 'cta', frames: 210 }, // 0:58 Practice before it matters.
] as const;

export type SceneId = (typeof SCENES)[number]['id'];

export const TOTAL = SCENES.reduce((n, s) => n + s.frames, 0);

/** First frame of each scene. */
export const START: Record<SceneId, number> = (() => {
  let at = 0;
  const out = {} as Record<SceneId, number>;
  for (const s of SCENES) {
    out[s.id] = at;
    at += s.frames;
  }
  return out;
})();
