// Scene order and length (frames at 30 fps). Scenes hand over to each other without fades: each one starts
// exactly where the previous one ends (purple iris, the room frame, a wipe, purple again).
export const FPS = 30;

export const SCENES = [
  { id: 'opening', frames: 540 }, // 0:00 Act 1: the pains (alone / friends / no feedback)
  { id: 'room', frames: 630 }, // 0:18 Act 2: brand, the room, camera feedback, the interviewer reacts
  { id: 'formats', frames: 420 }, // 0:39 Act 2: one-on-one, panel, group → the result
  { id: 'plan', frames: 750 }, // 0:53 Act 3: plan, daily tasks, prep list, the offer
  { id: 'ending', frames: 270 }, // 1:18 Act 4: core value and slogan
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
