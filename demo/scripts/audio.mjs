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

// The video: 40.5 bars (see src/timeline.ts). The song plays straight to bar 36, then jumps to its outro at bar 52
// (bars 35 and 51 carry the same chords, so the cut is seamless), which ends at bar 56 = video bar 40.
const CUT_AT = 36 * 4; // video beat

// Scene starts in beats (bars × 4), as in src/timeline.ts.
const S = { opening: 0, room: 32, formats: 68, plan: 96, ending: 140 };

// Sound effects: [beat, sound, gain]. Beats are the scene start + the beat used in that scene's code.
// whoosh/riser: the loudest moment sits on the beat. click/pop/ding/chime: the attack sits on the beat.
const SFX = [
  // Act 1
  [S.opening + 7, 'pop', 0.35], // the purple "?" pops
  [S.opening + 10, 'whoosh', 0.5], // zoom through the "?"
  [S.opening + 16, 'whoosh', 0.3], // pan to "Friends"
  [S.opening + 19.5, 'whoosh', 0.25], // push in on the thought bubble
  [S.opening + 20, 'pop', 0.4], // "never looked up" gets marked
  [S.opening + 23, 'whoosh', 0.4], // whip out of the bubble to "Time"
  [S.opening + 25, 'alert', 0.3], // "0 feedback" alarm, three beats
  [S.opening + 26, 'alert', 0.25],
  [S.opening + 27, 'alert', 0.2],
  [S.opening + 32, 'whoosh', 0.45], // purple iris closes
  // Act 2a
  [S.room + 0, 'pop', 0.45], // the Prep! tile
  [S.room + 5.5, 'whoosh', 0.35], // purple slides away, the room rises
  [S.room + 14, 'click', 0.55], // "answer"
  [S.room + 28, 'whoosh', 0.3], // push in on the interviewer
  // Act 2b
  [S.formats + 8, 'whoosh', 0.35], // carousel → panel
  [S.formats + 14, 'whoosh', 0.35], // carousel → group
  [S.formats + 20, 'whoosh', 0.4], // flip into the result
  [S.formats + 21.5, 'ding', 0.3], // scores ringed
  [S.formats + 28, 'whoosh', 0.45], // wipe
  // Act 3
  [S.plan + 4, 'click', 0.5], // date
  [S.plan + 6, 'click', 0.5], // save
  [S.plan + 9, 'whoosh', 0.25], // the path
  [S.plan + 18, 'whoosh', 0.25], // daily
  [S.plan + 21, 'click', 0.5], // check in
  [S.plan + 25, 'whoosh', 0.25], // prep list
  [S.plan + 26, 'click', 0.5],
  [S.plan + 27, 'click', 0.5],
  [S.plan + 28, 'click', 0.5],
  [S.plan + 29, 'click', 0.5],
  [S.plan + 32, 'riser', 0.45], // flash on the drop
  [S.plan + 33, 'pop', 0.4], // confetti bursts
  [S.plan + 33, 'chime', 0.4], // the offer
  [S.plan + 44, 'whoosh', 0.45], // iris to purple
  // Act 4
  [S.ending + 9.5, 'whoosh', 0.35], // purple shrinks into the tile
  [S.ending + 9.5, 'pop', 0.4],
  [S.ending + 14, 'pop', 0.3], // the URL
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

/**
 * The soundtrack for video bars [fromBar, toBar) played at `speed`× (the music always at its own tempo, so at 2×
 * every old beat lands on an eighth note and every old bar on a half bar). The music starts at song bar `songBar`
 * and, where the video reaches bar 36, jumps to song bar `jumpTo`. Sound effects follow the video.
 */
function buildMix({ fromBar = 0, toBar = 40.5, speed = 1, songBar = 0, jumpTo = 52, fadeIn = 0, fadeOutS = 1.2 }) {
  const srcFrames = Math.round(toBar * 4 * FPB) - Math.round(fromBar * 4 * FPB);
  const N = Math.round((Math.ceil(srcFrames / speed) / FPS) * SR);
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const cutBar = (CUT_AT / 4 - fromBar) / speed; // the video's bar 36, in output bars
  // the cut sits 12 ms before the downbeat, with a 10 ms equal-power crossfade, so the drum hit stays whole
  const cut = Math.round((cutBar * 4 * BEAT + SONG_DOWNBEAT - 0.012) * SR);
  const off1 = Math.round(songBar * 4 * BEAT * SR);
  const off2 = Math.round((jumpTo - cutBar) * 4 * BEAT * SR);
  const XF = Math.round(0.01 * SR);
  const fin = Math.round(fadeIn * SR);
  const fout = Math.round(fadeOutS * SR);
  for (let i = 0; i < N; i++) {
    let gl;
    let gr;
    if (i < cut - XF) {
      gl = mL[i + off1] ?? 0;
      gr = mR[i + off1] ?? 0;
    } else if (i >= cut) {
      gl = mL[i + off2] ?? 0;
      gr = mR[i + off2] ?? 0;
    } else {
      const x = (i - (cut - XF)) / XF;
      const a = Math.cos((x * Math.PI) / 2);
      const c = Math.sin((x * Math.PI) / 2);
      gl = (mL[i + off1] ?? 0) * a + (mL[i + off2] ?? 0) * c;
      gr = (mR[i + off1] ?? 0) * a + (mR[i + off2] ?? 0) * c;
    }
    const g = Math.min(1, fin ? i / fin : 1, i > N - fout ? (N - i) / fout : 1);
    L[i] = gl * MUSIC_GAIN * g;
    R[i] = gr * MUSIC_GAIN * g;
  }

  let count = 0;
  for (const [beat, name, gain] of SFX) {
    const [sl, sr, peak] = SOUNDS[name]();
    const nb = (beat - fromBar * 4) / speed; // output beat
    const at = Math.round((nb * BEAT + SONG_DOWNBEAT - peak) * SR);
    if (at < 0 || beat >= toBar * 4) continue; // belongs to a part of the video that isn't in this cut
    count++;
    for (let i = 0; i < sl.length; i++) {
      const j = at + i;
      if (j >= N) break;
      L[j] += sl[i] * gain;
      R[j] += sr[i] * gain;
    }
  }
  return [L, R, count];
}

const [L, R, nSfx] = buildMix({});
writeWav(OUT, L, R);
console.log(`audio → ${OUT} (${(L.length / SR).toFixed(2)} s, ${nSfx} sound effects)`);

/* ---------- 2× versions (src/Fast.tsx, scripts/fast.mjs) ---------- */
// The drop stays on the flash: video bar 32 plays at output bar 16 (or 12), so the music starts 16 (or 20) bars in.
// The video's bar 36 then falls on song bar 34, which jumps to the outro at 52 (bars 33/51 and 34/52 carry the
// same chords: chroma similarity 0.965 and 0.969).
const FAST = {
  'prep-demo-fast': { speed: 2, songBar: 16 },
  'features-fast': { fromBar: 8, speed: 2, songBar: 20 },
};
for (const [id, opts] of Object.entries(FAST)) {
  const [fl, fr, n] = buildMix({ ...opts, fadeIn: 0.02, fadeOutS: 1 });
  const file = join(ROOT, 'public', 'audio', `${id}.wav`);
  writeWav(file, fl, fr);
  console.log(`audio → ${file} (${(fl.length / SR).toFixed(2)} s, ${n} sound effects)`);
}

/* ---------- the three clips for slides (bars as in src/clips.ts) ---------- */
const CLIPS = {
  'clip1-problem': [[0, 8], [35, 40.5]],
  'clip2-practice': [[8, 24]],
  'clip3-plan': [[24, 40.5]],
  'clip4-features': [[8, 40.5]],
};
const sampleOfBar = (bar) => Math.round((Math.round(bar * 4 * FPB) / FPS) * SR);
for (const [id, segs] of Object.entries(CLIPS)) {
  const parts = segs.map(([a, z]) => [sampleOfBar(a), sampleOfBar(z)]);
  const n = parts.reduce((s, [a, z]) => s + z - a, 0);
  const cl = new Float32Array(n);
  const cr = new Float32Array(n);
  const XJ = Math.round(0.06 * SR); // crossfade at a join, ending on the downbeat
  let at = 0;
  parts.forEach(([a, z], k) => {
    for (let i = a; i < z; i++, at++) {
      cl[at] = L[i];
      cr[at] = R[i];
    }
    if (k > 0) {
      // the end of the previous segment crossfades into this one's lead-in, so the join lands on the downbeat
      const j0 = at - (z - a);
      for (let i = 0; i < XJ; i++) {
        const x = (i + 1) / XJ;
        const g = Math.sin((x * Math.PI) / 2);
        const h = Math.cos((x * Math.PI) / 2);
        const j = j0 - XJ + i;
        cl[j] = cl[j] * h + (L[a - XJ + i] ?? 0) * g;
        cr[j] = cr[j] * h + (R[a - XJ + i] ?? 0) * g;
      }
    }
  });
  const fin = Math.round(0.02 * SR);
  const fout = Math.round(0.8 * SR);
  for (let i = 0; i < n; i++) {
    const g = Math.min(1, i / fin, (n - i) / fout);
    cl[i] *= g;
    cr[i] *= g;
  }
  const file = join(ROOT, 'public', 'audio', `${id}.wav`);
  writeWav(file, cl, cr);
  console.log(`audio → ${file} (${(n / SR).toFixed(2)} s)`);
}
