// Downloads the MediaPipe models used for eye, head and body tracking into public/models/.
// Best effort: if the network is unavailable the app falls back to loading them from Google's CDN.
const fs = require('node:fs');
const path = require('node:path');

const MODELS = [
  ['face_landmarker.task', 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'],
  ['pose_landmarker_lite.task', 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'],
];
const dir = path.join(__dirname, '..', 'public', 'models');

(async () => {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, url] of MODELS) {
    const dest = path.join(dir, name);
    if (fs.existsSync(dest) && fs.statSync(dest).size > 0) continue;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
      console.log(`[models] ${name} downloaded`);
    } catch (err) {
      console.warn(`[models] could not download ${name} (${err.message}); the app will load it from the CDN instead`);
    }
  }
})();
