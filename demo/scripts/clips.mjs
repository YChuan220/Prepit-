// Renders the three ~30 s clips for slides (src/clips.ts), each with sound and silent:
// out/clips/clip1-problem.mp4, out/clips/clip1-problem-silent.mp4, …  Run `npm run clips` (builds the audio first).
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'out', 'clips');
mkdirSync(OUT, { recursive: true });

const serveUrl = await bundle({ entryPoint: join(ROOT, 'src', 'index.ts') });
for (const id of ['clip1-problem', 'clip2-practice', 'clip3-plan']) {
  const composition = await selectComposition({ serveUrl, id });
  for (const muted of [false, true]) {
    const outputLocation = join(OUT, `${id}${muted ? '-silent' : ''}.mp4`);
    await renderMedia({ serveUrl, composition, codec: 'h264', outputLocation, muted });
    console.log('clip →', outputLocation, `(${(composition.durationInFrames / composition.fps).toFixed(1)} s)`);
  }
}
