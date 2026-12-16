// Renders the 2× versions (src/Fast.tsx), each with sound and silent, into out/fast/:
//   prep-demo-fast.mp4  the whole video at double speed (~40 s)
//   features-fast.mp4   practice + plan + slogan (bars 8–40.5) at double speed (~32 s)
// The picture plays at 2× (a Sequence with playbackRate 2); the music stays at its own tempo
// (public/audio/<name>.wav from scripts/audio.mjs). Run `npm run fast`.
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'out', 'fast');
mkdirSync(OUT, { recursive: true });

const serveUrl = await bundle({ entryPoint: join(ROOT, 'src', 'index.ts') });
for (const id of ['prep-demo-fast', 'features-fast']) {
  const composition = await selectComposition({ serveUrl, id });
  for (const muted of [false, true]) {
    const outputLocation = join(OUT, `${id}${muted ? '-silent' : ''}.mp4`);
    await renderMedia({ serveUrl, composition, codec: 'h264', outputLocation, muted });
    console.log('fast →', outputLocation, `(${(composition.durationInFrames / composition.fps).toFixed(1)} s)`);
  }
}
