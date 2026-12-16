// Renders preview stills (out/stills/*.jpg) at the given frames, bundling once.
// Usage: node scripts/stills.mjs [frame ...]   (default: two frames per scene)
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'out', 'stills');
mkdirSync(OUT, { recursive: true });

const serveUrl = await bundle({ entryPoint: join(ROOT, 'src', 'index.ts') });
// `--comp <id>` picks another composition (default PrepDemo)
const args = process.argv.slice(2);
const ci = args.indexOf('--comp');
const compId = ci >= 0 ? args.splice(ci, 2)[1] : 'PrepDemo';
const composition = await selectComposition({ serveUrl, id: compId });
let frames = args.map(Number);
if (!frames.length) {
  const { SCENES } = await import('../src/timeline.ts').catch(() => ({ SCENES: null }));
  frames = [];
  let at = 0;
  for (const s of SCENES ?? []) {
    frames.push(at + Math.round(s.frames * 0.45), at + s.frames - 14);
    at += s.frames;
  }
}
for (const frame of frames) {
  const output = join(OUT, `${compId === 'PrepDemo' ? '' : compId + '-'}f${String(frame).padStart(4, '0')}.jpg`);
  await renderStill({ serveUrl, composition, frame, output, imageFormat: 'jpeg', jpegQuality: 85 });
  console.log('still', frame, '→', output);
}
