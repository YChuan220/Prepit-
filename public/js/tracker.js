// On-device eye, head, body and voice tracking.
// Uses MediaPipe Face Landmarker (iris + blendshapes) and Pose Landmarker in the browser.
// Nothing leaves the device. If the models cannot load (offline, blocked camera, old browser)
// the tracker switches to a clearly labelled simulated mode so the room still works.
const MODEL_CDN = {
  face: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  pose: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
};
const LOCAL = { face: 'models/face_landmarker.task', pose: 'models/pose_landmarker_lite.task' };
const CALIB_KEY = 'prep:calib';

const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);

async function modelUrl(kind) {
  try {
    const res = await fetch(LOCAL[kind], { method: 'HEAD' });
    if (res.ok && Number(res.headers.get('content-length') || 1) > 0) return new URL(LOCAL[kind], location.href).href;
  } catch {
    /* fall through to the CDN */
  }
  return MODEL_CDN[kind];
}

export function loadCalibration() {
  try {
    return JSON.parse(sessionStorage.getItem(CALIB_KEY) || 'null');
  } catch {
    return null;
  }
}
function saveCalibration(c) {
  try {
    sessionStorage.setItem(CALIB_KEY, JSON.stringify(c));
  } catch {
    /* ignore */
  }
}

/**
 * @param {{video: HTMLVideoElement, stream: MediaStream|null, pose?: boolean}} opts
 */
export function createTracker({ video, stream, pose = true }) {
  const signals = {
    simulated: true,
    face: false,
    eyeOn: false,
    down: false,
    gazeX: 0,
    headX: 0,
    headY: 0,
    gesture: 0,
    handsVisible: false,
    speaking: false,
    level: 0,
  };
  const listeners = new Set();
  const emit = () => listeners.forEach((cb) => cb(signals));
  let status = 'loading'; // loading | ready | simulated
  let reason = '';
  let face = null;
  let poser = null;
  let raf = 0;
  let stopped = false;
  let override = null;
  let calib = loadCalibration();
  const recentDown = []; // rolling samples for an automatic baseline before calibration
  let collecting = null; // { samples: [] } while calibrating

  /* ---------- voice ---------- */
  let audioCtx = null;
  let analyser = null;
  let floor = 0.01;
  const buf = new Float32Array(1024);
  if (stream && stream.getAudioTracks().length) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      audioCtx.createMediaStreamSource(stream).connect(analyser);
    } catch {
      analyser = null;
    }
  }
  function readVoice() {
    if (!analyser) return;
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    const rms = Math.sqrt(sum / buf.length);
    floor = rms < floor ? rms : floor + (rms - floor) * 0.002; // slow-rising noise floor
    signals.level = clamp(rms * 12, 0, 1);
    signals.speaking = rms > Math.max(0.012, floor * 2.6);
  }

  /* ---------- face + pose ---------- */
  let lastWrists = null;
  let lastPoseT = 0;
  let energy = 0;

  // Smoothed raw values: gx grows as the user looks to their left (image right, unmirrored),
  // dn grows as they look down. Calibration turns them into screen positions.
  let gx = null;
  let dn = null;
  const recentGx = [];
  const lerp1 = (prev, v, k) => (prev == null ? v : prev + (v - prev) * k);

  /** Map a raw horizontal value to the room's view (-1 left .. 1 right) through calibrated points. */
  function viewX(g) {
    const c = calib;
    if (c && c.left != null && c.right != null && c.center != null && Math.abs(c.right - c.left) > 0.04) {
      const pts = [
        [c.left, -0.76],
        [c.center, 0],
        [c.right, 0.76],
      ].sort((p, q) => p[0] - q[0]);
      const seg = g <= pts[1][0] ? [pts[0], pts[1]] : [pts[1], pts[2]];
      const k = (g - seg[0][0]) / (seg[1][0] - seg[0][0] || 1e-6);
      return seg[0][1] + k * (seg[1][1] - seg[0][1]);
    }
    // Uncalibrated: centre on the typical value, user-left maps to the left of the room.
    const sorted = [...recentGx].sort((p, q) => p - q);
    const mid = c?.center ?? sorted[Math.floor(sorted.length / 2)] ?? g;
    return -(g - mid) / 0.32;
  }

  function faceSignals(res) {
    const lm = res.faceLandmarks?.[0];
    if (!lm) {
      signals.face = false;
      signals.eyeOn = false;
      signals.down = false;
      return;
    }
    signals.face = true;
    const rOut = lm[33];
    const rIn = lm[133];
    const lIn = lm[362];
    const lOut = lm[263];
    const span = Math.abs(lOut.x - rOut.x) || 0.12;
    const midX = (rOut.x + lOut.x) / 2;
    const eyeY = (rOut.y + lOut.y) / 2;
    const fh = Math.abs(lm[152].y - eyeY) || 0.2;

    // Head turn (nose against the eye line) and eye turn (iris inside each eye), same direction.
    const headYaw = (lm[1].x - midX) / span;
    let eyeX = 0;
    if (lm[473]) {
      const rr = (lm[468].x - rOut.x) / (rIn.x - rOut.x || 1e-6);
      const rl = (lm[473].x - lIn.x) / (lOut.x - lIn.x || 1e-6);
      eyeX = (rr + rl) / 2 - 0.5;
    }
    const bs = {};
    (res.faceBlendshapes?.[0]?.categories || []).forEach((c) => (bs[c.categoryName] = c.score));
    const eyeLeft = ((bs.eyeLookOutLeft || 0) + (bs.eyeLookInRight || 0)) / 2 - ((bs.eyeLookInLeft || 0) + (bs.eyeLookOutRight || 0)) / 2;
    const rawGx = headYaw + eyeX * 1.4 + eyeLeft * 0.25;

    // Looking down: head pitch, eyelids and the eyes' own downward look.
    const pitch = (lm[1].y - eyeY) / fh;
    const eyeDown = ((bs.eyeLookDownLeft || 0) + (bs.eyeLookDownRight || 0)) / 2 - ((bs.eyeLookUpLeft || 0) + (bs.eyeLookUpRight || 0)) / 4;
    const lids = ((bs.eyeBlinkLeft || 0) + (bs.eyeBlinkRight || 0)) / 2; // lids drop when reading
    const rawDn = pitch + eyeDown * 0.25 + lids * 0.08;

    gx = lerp1(gx, rawGx, 0.35);
    dn = lerp1(dn, rawDn, 0.3);
    if (collecting) collecting.samples.push({ gx, dn });
    recentDown.push(dn);
    if (recentDown.length > 300) recentDown.shift();
    recentGx.push(gx);
    if (recentGx.length > 300) recentGx.shift();

    let threshold;
    let band;
    if (calib?.threshold != null) {
      threshold = calib.threshold;
      band = Math.max(0.006, (calib.gap || 0.06) * 0.15);
    } else {
      const sorted = [...recentDown].sort((p, q) => p - q);
      threshold = (sorted[Math.floor(sorted.length * 0.25)] ?? dn) + 0.06;
      band = 0.012;
    }
    // Hysteresis: a quick glance does not flip the state back and forth.
    signals.down = signals.down ? dn > threshold - band : dn > threshold + band;
    signals.gazeX = clamp(viewX(gx), -1.5, 1.5);
    signals.eyeOn = !signals.down && Math.abs(signals.gazeX) < 1.25;
    signals.raw = { gx: +gx.toFixed(3), dn: +dn.toFixed(3), thr: +threshold.toFixed(3) };
    signals.headX = clamp(-(midX - 0.5) * 3.2);
    signals.headY = clamp(-(eyeY - 0.42) * 3.2);
  }

  function poseSignals(res, t) {
    const lm = res.landmarks?.[0];
    if (!lm) {
      signals.handsVisible = false;
      energy *= 0.9;
      signals.gesture = clamp(energy, 0, 1);
      return;
    }
    const sw = Math.abs(lm[11].x - lm[12].x) || 0.2;
    const wrists = [lm[15], lm[16]];
    signals.handsVisible = wrists.some((w) => (w.visibility ?? 1) > 0.5 && w.y < 1);
    if (lastWrists && t > lastPoseT) {
      const dt = (t - lastPoseT) / 1000;
      let move = 0;
      wrists.forEach((w, i) => {
        if ((w.visibility ?? 1) > 0.4) move += Math.hypot(w.x - lastWrists[i].x, w.y - lastWrists[i].y) / sw;
      });
      const speed = move / Math.max(dt, 0.016);
      energy = energy * 0.85 + clamp(speed / 2.4, 0, 1) * 0.15;
    }
    lastWrists = wrists.map((w) => ({ x: w.x, y: w.y }));
    lastPoseT = t;
    signals.gesture = clamp(energy, 0, 1);
  }

  /* ---------- simulated mode ---------- */
  let simT = 0;
  let simDownUntil = 0;
  function simulate(t) {
    simT = t / 1000;
    if (simT > simDownUntil && Math.random() < 0.004) simDownUntil = simT + 2 + Math.random() * 4;
    const down = simT < simDownUntil;
    signals.face = true;
    signals.down = down;
    signals.eyeOn = !down;
    signals.gazeX = Math.sin(simT * 0.35) * 0.7;
    signals.headX = Math.sin(simT * 0.2) * 0.3;
    signals.headY = 0;
    signals.gesture = 0.3 + Math.sin(simT * 0.8) * 0.2;
    signals.handsVisible = true;
    if (!analyser) signals.speaking = Math.sin(simT * 0.9) > -0.6;
  }

  /* ---------- loop ---------- */
  let lastFace = 0;
  function loop(t) {
    if (stopped) return;
    readVoice();
    if (status === 'ready' && video.readyState >= 2 && t - lastFace > 70) {
      lastFace = t;
      try {
        faceSignals(face.detectForVideo(video, t));
        if (poser && t - lastPoseT > 160) poseSignals(poser.detectForVideo(video, t), t);
      } catch {
        /* a dropped frame is fine */
      }
    } else if (status === 'simulated') simulate(t);
    if (override) Object.assign(signals, override);
    emit();
    raf = requestAnimationFrame(loop);
  }

  async function init() {
    if (!stream || !stream.getVideoTracks().length) {
      status = 'simulated';
      reason = 'no-camera';
      return;
    }
    try {
      const vision = await import('../vendor/mediapipe/vision_bundle.mjs');
      const files = await vision.FilesetResolver.forVisionTasks(new URL('vendor/mediapipe/wasm', location.href).href);
      const make = async (Klass, kind, extra, delegate) =>
        Klass.createFromOptions(files, {
          baseOptions: { modelAssetPath: await modelUrl(kind), delegate },
          runningMode: 'VIDEO',
          ...extra,
        });
      const faceOpts = { numFaces: 1, outputFaceBlendshapes: true };
      try {
        face = await make(vision.FaceLandmarker, 'face', faceOpts, 'GPU');
      } catch {
        face = await make(vision.FaceLandmarker, 'face', faceOpts, 'CPU');
      }
      if (pose) {
        try {
          poser = await make(vision.PoseLandmarker, 'pose', { numPoses: 1 }, 'GPU');
        } catch {
          poser = null; // body tracking is optional; eye tracking still works
        }
      }
      status = 'ready';
      signals.simulated = false;
    } catch (err) {
      status = 'simulated';
      reason = 'model';
      console.warn('[tracker] falling back to simulated signals:', err?.message || err);
    }
  }

  const ready = init().then(() => {
    raf = requestAnimationFrame(loop);
    return status;
  });

  return {
    signals,
    ready,
    get status() {
      return status;
    },
    get reason() {
      return reason;
    },
    get calibrated() {
      return Boolean(calib && calib.center != null && calib.left != null && calib.right != null && calib.notes != null);
    },
    hasPose: () => Boolean(poser),
    onUpdate(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    /** Test hook and manual control: force some signals (null to clear). */
    setOverride(o) {
      override = o;
    },
    /**
     * Collect samples while the user looks at one target.
     * kind: 'room' (the audience on screen) or 'notes' (the slides panel below).
     */
    /**
     * Collect samples while the user looks at one target:
     * 'center' (middle of the room), 'left', 'right' (edges of the room), 'notes' (the panel below).
     */
    async calibrate(kind, ms = 1400) {
      if (status !== 'ready') return { ok: false };
      collecting = { samples: [] };
      await new Promise((r) => setTimeout(r, ms));
      const samples = collecting.samples;
      collecting = null;
      if (samples.length < 4) return { ok: false };
      const g = avg(samples.map((x) => x.gx));
      const d = avg(samples.map((x) => x.dn));
      const next = { ...(calib || {}) };
      if (kind === 'center') Object.assign(next, { center: g, room: d });
      if (kind === 'left') next.left = g;
      if (kind === 'right') next.right = g;
      if (kind === 'notes') next.notes = d;
      if (next.room != null) {
        const gap = next.notes != null ? next.notes - next.room : 0;
        next.gap = gap > 0.02 ? gap : 0.06;
        next.threshold = gap > 0.02 ? next.room + gap * 0.5 : next.room + 0.06;
      }
      calib = next;
      saveCalibration(calib);
      return { ok: true, value: kind === 'notes' ? d : g };
    },
    /** Left/right calibration worked if looking left and right gave clearly different values. */
    get horizontalOk() {
      return Boolean(calib && calib.left != null && calib.right != null && Math.abs(calib.right - calib.left) > 0.04);
    },
    resetCalibration() {
      calib = null;
      try {
        sessionStorage.removeItem(CALIB_KEY);
      } catch {
        /* ignore */
      }
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      audioCtx?.close().catch(() => {});
      try {
        face?.close();
        poser?.close();
      } catch {
        /* ignore */
      }
    },
  };
}
