import { continueRender, delayRender, staticFile } from 'remotion';

/** Prep! design tokens (same values as src/input.css in the site). */
export const C = {
  ground: '#fffdf5',
  panel: '#ffffff',
  ink: '#253044',
  outline: '#252b3a',
  accent: '#6434df',
  pink: '#ff78c5',
  amber: '#ffd05b',
  mint: '#9bf1cd',
  selection: '#ede7ff',
  muted: '#5b6478',
  slate: '#f4f5f8',
};

/** Hard shadow, scaled up from the site's 5px for a 1080p frame. */
export const shadow = (n = 10) => `${n}px ${n}px 0 0 ${C.outline}`;
export const BORDER = 5;

export const FONT_DISPLAY = 'PrepDisplay, system-ui, sans-serif';
export const FONT_READING = 'PrepReading, system-ui, sans-serif';

let loaded = false;
export function loadFonts() {
  if (loaded || typeof document === 'undefined') return;
  loaded = true;
  const handle = delayRender('fonts');
  const faces = [
    new FontFace('PrepDisplay', `url(${staticFile('fonts/host-grotesk-latin.woff2')}) format('woff2')`, { weight: '300 800' }),
    new FontFace('PrepReading', `url(${staticFile('fonts/instrument-sans-latin.woff2')}) format('woff2')`, { weight: '400 700' }),
  ];
  Promise.all(faces.map((f) => f.load()))
    .then((list) => list.forEach((f) => document.fonts.add(f)))
    .catch((e) => console.error('font load failed', e))
    .finally(() => continueRender(handle));
}
