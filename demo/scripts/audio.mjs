// Builds the soundtrack, public/audio/mix.wav: the music cut to the video's length plus a few synthesised sound
// effects, every one placed on the beat grid (src/beat.ts) to the sample. Run by `npm run render` / `npm run studio`.
//
// Music: "What About Action?" by Diego Nava, from Mixkit (https://mixkit.co/free-stock-music/), under the Mixkit
// Stock Music Free License (free for commercial and non-commercial web and social video, no attribution needed;
// not for TV/radio broadcast, CDs/DVDs or video games). The mp3 is downloaded on first run and not kept in git.
// Sound effects are generated here from noise and sine waves, so they are ours.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUSIC_URL = 'https://assets.mixkit.co/music/474/474.mp3';
const MUSIC = join(ROOT, 'public', 'music', 'what-about-action.mp3');
const OUT = join(ROOT, 'public', 'audio', 'mix.wav');

const SR = 44100;
const BPM = 121; // keep in step with src/beat.ts
const BEAT = 60 / BPM;
const FPS = 30;
const FPB = (FPS * 60) / BPM;
const SONG_DOWNBEAT = 0.005; // s: the song's first downbeat

// The video: 24 bars (see src/timeline.ts), cut from the song at downbeats where the chords match (chroma similarity
// of the bars on either side of each cut, measured on the song):
//   video  0–15  ← song  5–20  end of the intro under the pain, the main section from the brand (bar 8)
//   video 15–16  ← song 24      the start of the quiet breakdown (19/23: 0.991, 20/24: 0.933)
//   video 16–21  ← song 29–34   the build, the drop (32) on the flash at video bar 19 (24/28: 0.984, 25/29: 0.928)
//   video 21–24  ← song 53–56   the song's own ending under the slogan (33/52: 0.978, 34/53: 0.983)
const SEGMENTS = [
  [0, 5],
  [15, 24],
  [16, 29],
  [21, 53],
]; // [video bar, song bar] where each stretch starts
const VIDEO_BARS = 24;

// Scene starts in beats (bars × 4), as in src/timeline.ts.
const S = { opening: 0, room: 12, formats: 36, plan: 60, ending: 84 };

// Sound effects: [beat, sound, gain]. Beats are the scene start + the beat used in that scene's code.
// whoosh/riser: the loudest moment sits on the beat. click/pop/ding/chime: the attack sits on the beat.
const SFX = [
  // Act 1
  [S.opening + 4, 'pop', 0.35], // "0 feedback beyond your words" lands
  [S.opening + 5, 'alert', 0.3], // … and goes off, three beats
  [S.opening + 6, 'alert', 0.25],
  [S.opening + 7, 'alert', 0.2],
  [S.opening + 12, 'whoosh', 0.45], // purple iris closes
  // Act 2
  [S.room + 0, 'pop', 0.45], // the Prep! tile
  [S.room + 4, 'whoosh', 0.35], // purple slides away, the room rises
  [S.room + 9, 'click', 0.55], // "answer"
  [S.formats + 5.5, 'whoosh', 0.35], // carousel → panel
  [S.formats + 10, 'whoosh', 0.35], // carousel → group
  [S.formats + 15, 'whoosh', 0.4], // flip into the result
  [S.formats + 16.5, 'ding', 0.3], // scores ringed
  [S.formats + 24, 'whoosh', 0.45], // wipe
  // Act 3
  [S.plan + 3, 'click', 0.5], // check in
  [S.plan + 5.5, 'whoosh', 0.25], // prep list
  [S.plan + 6, 'click', 0.5], // one tick a beat
  [S.plan + 7, 'click', 0.5],
  [S.plan + 8, 'click', 0.5],
  [S.plan + 9, 'click', 0.5],
  [S.plan + 11.75, 'whoosh', 0.4], // the path falls back into a floor
  ...[12, 13, 14, 14.5, 15, 15.25, 15.5, 15.75].map((x, i) => [S.plan + x, 'pop', 0.28 + i * 0.02]), // a stamp per pad
  [S.plan + 16, 'riser', 0.45], // flash on the drop
  [S.plan + 17, 'pop', 0.4], // confetti bursts
  [S.plan + 17, 'chime', 0.4], // the offer
  [S.plan + 24, 'whoosh', 0.45], // iris to purple
  // Act 4
  [S.ending + 1.75, 'whoosh', 0.35], // purple shrinks into the tile
  [S.ending + 1.75, 'pop', 0.4],
  [S.ending + 4.5, 'pop', 0.3], // the "Let’s prep!" button
  [S.ending + 8, 'click', 0.6], // … gets clicked
  [S.ending + 8, 'pop', 0.4], // … and jumps out
];

/* ---------- sound effects ---------- */
let seed = 7;
const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;

/** Band-passed noise sweeping up to `peak` s, then falling away. Returns [left, right, peakOffset]. */
function whoosh(dur, peak, lo = 350, hi = 2600) {
  const n = Math.round(dur * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  let low = 0;
  let band = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const up = Math.min(1, t / peak);
    const fc = t < peak ? lo * Math.pow(hi / lo, up * up) : hi * Math.pow(0.45, (t - peak) / (dur - peak));
    const f = 2 * Math.sin((Math.PI * fc) / SR);
    const high = noise() - low - 0.75 * band;
    band += f * high;
    low += f * band;
    const env = t < peak ? Math.pow(up, 2.2) : Math.exp(-(t - peak) * 7);
    const pan = -0.5 + (t / dur) * 1.0;
    const v = band * env * 0.9;
    L[i] = v * (1 - pan) * 0.8;
    R[i] = v * (1 + pan) * 0.8;
  }
  return [L, R, peak];
}

function mono(fn, dur) {
  const n = Math.round(dur * SR);
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = fn(i / SR);
  return [L, L, 0];
}

const click = () => mono((t) => noise() * Math.exp(-t * 700) * 0.5 + Math.sin(2 * Math.PI * 2300 * t) * Math.exp(-t * 260) * 0.45, 0.05);

function pop() {
  let ph = 0;
  return mono((t) => {
    ph += (2 * Math.PI * (380 + 420 * Math.exp(-t * 40))) / SR;
    return Math.sin(ph) * Math.min(1, t / 0.003) * Math.exp(-t * 32) * 0.9 + noise() * Math.exp(-t * 900) * 0.15;
  }, 0.2);
}

/** A soft bell: a few partials decaying at different rates. */
const bell = (f, t) =>
  Math.min(1, t / 0.004) *
  ([1, 2, 3, 4.07].reduce((s, k, i) => s + Math.sin(2 * Math.PI * f * k * t) * [1, 0.35, 0.16, 0.07][i] * Math.exp(-t * [3.2, 5, 7, 9][i]), 0));

const ding = () => mono((t) => bell(1244.51, t) * 0.5, 1.4); // D#6, in the song's key (B major)

function chime() {
  // B5 D#6 F#6 B6, a sixteenth note apart
  const notes = [987.77, 1244.51, 1479.98, 1975.53];
  const step = BEAT / 4;
  return mono((t) => notes.reduce((s, f, i) => (t >= i * step ? s + bell(f, t - i * step) * 0.32 : s), 0), 2);
}

/** Two short descending beeps, like a warning. */
function alert() {
  const tone = (t, f) => {
    const x = Math.sin(2 * Math.PI * f * t);
    return (x + Math.sin(2 * Math.PI * f * 3 * t) / 3) * Math.min(1, t / 0.004) * Math.exp(-t * 14);
  };
  const gap = BEAT / 4;
  return mono((t) => (t < gap ? tone(t, 988) : tone(t - gap, 784)) * 0.55, gap + 0.25);
}

const SOUNDS = {
  alert,
  whoosh: () => whoosh(0.75, 0.5),
  riser: () => whoosh(1.6, 1.4, 250, 3400),
  click,
  pop,
  ding,
  chime,
};

/* ---------- music ---------- */
async function ensureMusic() {
  if (existsSync(MUSIC)) return;
  console.log('downloading the music from Mixkit…');
  const res = await fetch(MUSIC_URL);
  if (!res.ok) throw new Error(`music download failed: ${res.status}`);
  mkdirSync(dirname(MUSIC), { recursive: true });
  writeFileSync(MUSIC, Buffer.from(await res.arrayBuffer()));
}

function decode(file) {
  const tmp = join(tmpdir(), `prep-demo-music-${process.pid}.wav`);
  const r = spawnSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-i', `"${file}"`, '-ac', '2', '-ar', String(SR), '-c:a', 'pcm_s16le', `"${tmp}"`], {
    cwd: ROOT,
    shell: true,
    stdio: 'inherit',
  });
  if (r.status !== 0) throw new Error('ffmpeg could not decode the music');
  const buf = readFileSync(tmp);
  rmSync(tmp);
  let p = 12;
  while (buf.toString('ascii', p, p + 4) !== 'data') p += 8 + buf.readUInt32LE(p + 4);
  const n = buf.readUInt32LE(p + 4) / 4;
  p += 8;
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = buf.readInt16LE(p + i * 4) / 32768;
    R[i] = buf.readInt16LE(p + i * 4 + 2) / 32768;
  }
  return [L, R];
}

function writeWav(file, L, R) {
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 4, 40);
  // soft knee above 0.9 instead of hard clipping
  const lim = (x) => {
    const a = Math.abs(x);
    return a <= 0.9 ? x : Math.sign(x) * (0.9 + 0.099 * Math.tanh((a - 0.9) / 0.099));
  };
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(lim(L[i]) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(lim(R[i]) * 32767), 46 + i * 4);
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, buf);
}

/* ---------- mix ---------- */
await ensureMusic();
const [mL, mR] = decode(MUSIC);
const MUSIC_GAIN = 0.72;

/** The soundtrack: the song cut together by SEGMENTS, plus the sound effects. */
function buildMix() {
  const N = Math.round((Math.round(VIDEO_BARS * 4 * FPB) / FPS) * SR);
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  // each segment: from output sample `at`, read the song at an offset; a cut sits 12 ms before the downbeat with a
  // 10 ms equal-power crossfade, so the drum hit stays whole
  const segs = SEGMENTS.map(([v, song], k) => ({
    at: k === 0 ? 0 : Math.round((v * 4 * BEAT + SONG_DOWNBEAT - 0.012) * SR),
    off: Math.round((song - v) * 4 * BEAT * SR),
  }));
  const XF = Math.round(0.01 * SR);
  const fin = Math.round(0.02 * SR);
  const fout = Math.round(1.2 * SR);
  let k = 0;
  for (let i = 0; i < N; i++) {
    while (k + 1 < segs.length && i >= segs[k + 1].at) k++;
    let gl = mL[i + segs[k].off] ?? 0;
    let gr = mR[i + segs[k].off] ?? 0;
    const next = segs[k + 1];
    if (next && i >= next.at - XF) {
      const x = (i - (next.at - XF)) / XF;
      const a = Math.cos((x * Math.PI) / 2);
      const c = Math.sin((x * Math.PI) / 2);
      gl = gl * a + (mL[i + next.off] ?? 0) * c;
      gr = gr * a + (mR[i + next.off] ?? 0) * c;
    }
    const g = Math.min(1, i / fin, i > N - fout ? (N - i) / fout : 1);
    L[i] = gl * MUSIC_GAIN * g;
    R[i] = gr * MUSIC_GAIN * g;
  }
  for (const [beat, name, gain] of SFX) {
    const [sl, sr, peak] = SOUNDS[name]();
    const at = Math.round((beat * BEAT + SONG_DOWNBEAT - peak) * SR);
    for (let i = 0; i < sl.length; i++) {
      const j = at + i;
      if (j < 0) continue;
      if (j >= N) break;
      L[j] += sl[i] * gain;
      R[j] += sr[i] * gain;
    }
  }
  return [L, R];
}

const [L, R] = buildMix();
writeWav(OUT, L, R);
console.log(`audio → ${OUT} (${(L.length / SR).toFixed(2)} s, ${SFX.length} sound effects)`);
