import { Easing, interpolate } from 'remotion';

export const ease = Easing.bezier(0.65, 0, 0.35, 1);
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeIn = Easing.bezier(0.7, 0, 0.84, 0);

/** Keyframes: [[frame, value], ...] eased between each pair, clamped at both ends. */
export function kf(f: number, keys: [number, number][], easing = ease) {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [f1, v1] = keys[i];
    const [f0, v0] = keys[i - 1];
    if (f <= f1) return interpolate(f, [f0, f1], [v0, v1], { easing, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  }
  return keys[keys.length - 1][1];
}

/** 0→1 over [a, b], eased. */
export const prog = (f: number, a: number, b: number, easing = ease) =>
  interpolate(f, [a, b], [0, 1], { easing, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

/** Visible only inside [a, b] frames (with a short fade at both ends). */
export const window_ = (f: number, a: number, b: number, fade = 6) =>
  Math.min(prog(f, a, a + fade), 1 - prog(f, b - fade, b));
