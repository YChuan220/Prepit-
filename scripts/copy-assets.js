// Copies self-hosted fonts, the Lucide icon script and PDF.js from node_modules into public/.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const copies = [
  ['node_modules/@fontsource-variable/host-grotesk/files/host-grotesk-latin-wght-normal.woff2', 'public/fonts/host-grotesk-latin.woff2'],
  ['node_modules/@fontsource-variable/host-grotesk/files/host-grotesk-latin-ext-wght-normal.woff2', 'public/fonts/host-grotesk-latin-ext.woff2'],
  ['node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2', 'public/fonts/instrument-sans-latin.woff2'],
  ['node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-ext-wght-normal.woff2', 'public/fonts/instrument-sans-latin-ext.woff2'],
  ['node_modules/lucide/dist/umd/lucide.min.js', 'public/vendor/lucide.min.js'],
  ['node_modules/pdfjs-dist/build/pdf.min.mjs', 'public/vendor/pdf.min.mjs'],
  ['node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'public/vendor/pdf.worker.min.mjs'],
  // 3D practice rooms
  ['node_modules/three/build/three.module.min.js', 'public/vendor/three/three.module.min.js'],
  // Eye, head and body tracking (runs on-device; the SIMD build covers current browsers)
  ['node_modules/@mediapipe/tasks-vision/vision_bundle.mjs', 'public/vendor/mediapipe/vision_bundle.mjs'],
  ['node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', 'public/vendor/mediapipe/wasm/vision_wasm_internal.js'],
  ['node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm', 'public/vendor/mediapipe/wasm/vision_wasm_internal.wasm'],
];

for (const [from, to] of copies) {
  const src = path.join(root, from);
  const dest = path.join(root, to);
  if (!fs.existsSync(src)) {
    console.warn(`[assets] missing ${from} (run npm install)`);
    continue;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}
console.log('[assets] fonts, icons, PDF.js, three.js and MediaPipe copied to public/');
