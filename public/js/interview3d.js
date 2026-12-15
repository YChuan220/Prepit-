// The interview room in 3D (three.js), seen from the candidate's chair.
// Interviewers are geometric figures with detailed faces: brows, lids, irises, a two-part mouth,
// cheeks and head pose are all driven by continuous parameters from face-model.js.
import * as THREE from '../vendor/three/three.module.min.js';
import { faceTarget, easeFace, blinkAt, voiceEnvelope } from './face-model.js';
import { fitFov } from './view-core.js';

const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const matCache = new Map();
function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...extra }));
  return matCache.get(key);
}
function box(w, h, d, color, extra) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, extra));
}

/* Shared geometry. Head radius is 0.105; the face sits on its front. */
const G = {
  torso: new THREE.CapsuleGeometry(0.17, 0.3, 6, 16),
  neck: new THREE.CylinderGeometry(0.04, 0.045, 0.08, 12),
  head: new THREE.SphereGeometry(0.105, 32, 24),
  ear: new THREE.SphereGeometry(0.022, 12, 10),
  hairCap: new THREE.SphereGeometry(0.111, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
  bun: new THREE.SphereGeometry(0.04, 14, 10),
  sclera: new THREE.SphereGeometry(0.0175, 20, 14),
  iris: new THREE.CircleGeometry(0.0092, 20),
  pupil: new THREE.CircleGeometry(0.0048, 16),
  glint: new THREE.CircleGeometry(0.0022, 10),
  lid: new THREE.SphereGeometry(0.0192, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
  brow: new THREE.CapsuleGeometry(0.0055, 0.03, 4, 8),
  nose: new THREE.ConeGeometry(0.012, 0.034, 10),
  noseTip: new THREE.SphereGeometry(0.011, 12, 10),
  lipHalf: (() => {
    // One half of the lip line, pivoting at the middle of the mouth.
    const g = new THREE.CapsuleGeometry(0.0042, 0.024, 4, 8);
    g.rotateZ(Math.PI / 2);
    g.translate(0.012, 0, 0);
    return g;
  })(),
  mouthInside: new THREE.SphereGeometry(0.02, 18, 12),
  teeth: new THREE.BoxGeometry(0.026, 0.006, 0.004),
  cheek: new THREE.SphereGeometry(0.016, 12, 10),
  arm: new THREE.CapsuleGeometry(0.045, 0.3, 4, 10),
  hand: new THREE.SphereGeometry(0.042, 14, 10),
  collar: new THREE.ConeGeometry(0.06, 0.09, 3),
  tie: new THREE.BoxGeometry(0.04, 0.2, 0.01),
  lens: new THREE.TorusGeometry(0.021, 0.0028, 8, 24),
  bridge: new THREE.CylinderGeometry(0.0022, 0.0022, 0.018, 6),
};
const INK = new THREE.MeshStandardMaterial({ color: '#16181f', roughness: 0.5 });
const WHITE = new THREE.MeshStandardMaterial({ color: '#fbfaf7', roughness: 0.35 });
const MOUTH = new THREE.MeshStandardMaterial({ color: '#3a1518', roughness: 0.9 });

/* Interviewer looks: suit, skin, hair; a strict one in dark tailoring with glasses, a warm one lighter. */
const LOOKS = {
  strict: [
    { skin: '#e3b08b', hair: '#2a211c', suit: '#2b3242', shirt: '#f4f2ee', tie: '#7d2f3a', glasses: true, bun: false, iris: '#3b2a21' },
    { skin: '#a0694a', hair: '#141210', suit: '#3a3d45', shirt: '#e9edf2', tie: '#2f4a6b', glasses: false, bun: false, iris: '#2a1c14' },
  ],
  warm: [
    { skin: '#f1c7a5', hair: '#5a3e2b', suit: '#8b5e75', shirt: '#fbf6ee', tie: null, glasses: false, bun: true, iris: '#4a3524' },
    { skin: '#c98d68', hair: '#3b2a21', suit: '#3e6b6b', shirt: '#f6f1e6', tie: null, glasses: true, bun: false, iris: '#33261b' },
  ],
};

/* Other candidates in a group interview: smart-casual, no ties. Order matches group-core CANDIDATES. */
const CANDIDATE_LOOKS = [
  { skin: '#d9a27e', hair: '#1d1714', suit: '#c2533f', shirt: '#f5efe6', tie: null, glasses: false, bun: false, iris: '#2b1d15' }, // bold
  { skin: '#f0c9a8', hair: '#6b4a32', suit: '#5f7fb8', shirt: '#fbf7f0', tie: null, glasses: false, bun: true, iris: '#3d2b1f' }, // steady
  { skin: '#b97c58', hair: '#2b211b', suit: '#6d8a55', shirt: '#f2eee5', tie: null, glasses: true, bun: false, iris: '#2a1c14' }, // slow
];

function makeInterviewer(look) {
  const skin = mat(look.skin);
  const root = new THREE.Group();
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.47;
  root.add(torsoPivot);

  const torso = new THREE.Mesh(G.torso, mat(look.suit));
  torso.scale.set(1.05, 1, 0.66);
  torso.position.y = 0.3;
  torsoPivot.add(torso);
  const shirt = new THREE.Mesh(G.collar, mat(look.shirt));
  shirt.rotation.x = Math.PI;
  shirt.position.set(0, 0.56, 0.1);
  shirt.scale.set(1, 1, 0.4);
  torsoPivot.add(shirt);
  if (look.tie) {
    const tie = new THREE.Mesh(G.tie, mat(look.tie));
    tie.position.set(0, 0.44, 0.118);
    torsoPivot.add(tie);
  }
  const neck = new THREE.Mesh(G.neck, skin);
  neck.position.y = 0.62;
  torsoPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.66;
  // Stylised: a larger head so the face reads at interview distance.
  headPivot.scale.setScalar(1.28);
  torsoPivot.add(headPivot);
  const head = new THREE.Mesh(G.head, skin);
  head.scale.set(0.93, 1.1, 0.98);
  head.position.y = 0.1;
  headPivot.add(head);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(G.ear, skin);
    ear.scale.set(0.55, 1, 0.8);
    ear.position.set(sx * 0.097, 0.1, -0.005);
    headPivot.add(ear);
  }
  const hair = new THREE.Mesh(G.hairCap, mat(look.hair));
  hair.position.set(0, 0.125, -0.01);
  hair.rotation.x = -0.42;
  hair.scale.set(0.97, 1.05, 1.02);
  headPivot.add(hair);
  if (look.bun) {
    const bun = new THREE.Mesh(G.bun, mat(look.hair));
    bun.position.set(0, 0.2, -0.08);
    headPivot.add(bun);
  }

  // The face: everything below is positioned on the front of the head (z ≈ 0.095).
  const face = new THREE.Group();
  face.position.set(0, 0.1, 0);
  headPivot.add(face);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(sx * 0.036, 0.016, 0.089); // in front of the head surface (≈0.095 at this spot)
    const sclera = new THREE.Mesh(G.sclera, WHITE);
    sclera.scale.set(1.15, 0.92, 0.7);
    eye.add(sclera);
    const irisGroup = new THREE.Group();
    irisGroup.position.z = 0.0127;
    const iris = new THREE.Mesh(G.iris, mat(look.iris));
    const pupil = new THREE.Mesh(G.pupil, INK);
    pupil.position.z = 0.0004;
    const glint = new THREE.Mesh(G.glint, WHITE);
    glint.position.set(0.003, 0.003, 0.0008);
    irisGroup.add(iris, pupil, glint);
    eye.add(irisGroup);
    // Upper lid: a skin dome that rotates down over the eye. Lower lid: a thin rim.
    const lid = new THREE.Mesh(G.lid, skin);
    lid.scale.set(1.2, 1, 0.75);
    eye.add(lid);
    const lower = new THREE.Mesh(G.lid, skin);
    lower.scale.set(1.2, 1, 0.7);
    lower.rotation.x = Math.PI + 1.25;
    eye.add(lower);
    const brow = new THREE.Group();
    brow.position.set(sx * 0.001, 0.034, 0.012);
    const browBar = new THREE.Mesh(G.brow, mat(look.hair));
    browBar.rotation.z = Math.PI / 2;
    browBar.scale.set(1, 1.15, 0.9);
    brow.add(browBar);
    eye.add(brow);
    face.add(eye);
    eyes.push({ sx, group: eye, irisGroup, lid, lower, brow });
  }

  const nose = new THREE.Mesh(G.nose, skin);
  nose.position.set(0, -0.006, 0.097);
  nose.rotation.x = 0.25;
  const noseTip = new THREE.Mesh(G.noseTip, skin);
  noseTip.position.set(0, -0.02, 0.104);
  face.add(nose, noseTip);

  // Cheeks get their own material so one interviewer can flush without the others.
  const cheekBase = new THREE.Color(look.skin).multiplyScalar(0.94);
  const cheekMat = new THREE.MeshStandardMaterial({ color: cheekBase.clone(), roughness: 0.78, metalness: 0 });
  const cheeks = [];
  for (const sx of [-1, 1]) {
    const c = new THREE.Mesh(G.cheek, cheekMat);
    c.scale.set(1.3, 0.75, 0.32);
    c.position.set(sx * 0.053, -0.02, 0.076);
    face.add(c);
    cheeks.push(c);
  }

  // Mouth: upper and lower lip lines, each two halves that bend at the corners; a dark opening between.
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.046, 0.091);
  face.add(mouth);
  const lipMat = mat(new THREE.Color(look.skin).lerp(new THREE.Color('#8a3b3b'), 0.55).getStyle());
  const lip = (y) => {
    const g = new THREE.Group();
    g.position.y = y;
    const r = new THREE.Mesh(G.lipHalf, lipMat);
    const l = new THREE.Mesh(G.lipHalf, lipMat);
    l.rotation.y = Math.PI; // mirror: extends to -x
    g.add(r, l);
    mouth.add(g);
    return { g, r, l };
  };
  const upper = lip(0.002);
  const lower = lip(-0.002);
  const inside = new THREE.Mesh(G.mouthInside, MOUTH);
  inside.scale.set(1.15, 0.05, 0.3);
  inside.position.z = -0.003;
  const teeth = new THREE.Mesh(G.teeth, WHITE);
  teeth.position.set(0, 0.0015, 0.001);
  mouth.add(inside, teeth);

  if (look.glasses) {
    for (const sx of [-1, 1]) {
      const lens = new THREE.Mesh(G.lens, INK);
      lens.position.set(sx * 0.036, 0.118, 0.1);
      headPivot.add(lens);
    }
    const bridge = new THREE.Mesh(G.bridge, INK);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.12, 0.102);
    headPivot.add(bridge);
  }

  // Arms resting on the desk, hands in front.
  const arms = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.22, 0.52, 0);
    const arm = new THREE.Mesh(G.arm, mat(look.suit));
    arm.position.y = -0.17;
    pivot.add(arm);
    const hand = new THREE.Mesh(G.hand, skin);
    hand.scale.set(1, 0.7, 1.2);
    hand.position.y = -0.36;
    pivot.add(hand);
    pivot.rotation.set(-1.2, 0, -sx * 0.32);
    torsoPivot.add(pivot);
    arms.push(pivot);
  }

  return { root, torsoPivot, headPivot, eyes, mouth, upper, lower, inside, teeth, cheeks, cheekMat, cheekBase, arms };
}

/* Apply one set of face parameters to the meshes. */
const FLUSH = new THREE.Color('#d8453f');
function applyFace(parts, f, blink) {
  const open = Math.max(0, f.eyeOpen * (1 - blink));
  for (const e of parts.eyes) {
    // Upper lid: a dome tilted back (-1.0 rad) shows the whole eye; tilted forward (1.55 rad) shuts it.
    e.lid.rotation.x = -1.0 + (1 - Math.min(1.25, open)) * 2.55 - Math.max(0, open - 1) * 0.6;
    // Lower lid rises with a squint (a real smile, a glare): from tucked back to covering the lower third.
    e.lower.rotation.x = Math.PI + 1.25 - (f.squint || 0) * 0.85;
    e.irisGroup.position.x = f.gazeX * 0.0065;
    e.irisGroup.position.y = f.gazeY * 0.0045;
    // Brows: height, the inner end up (worried, surprised) or down (frowning, angry), and a sceptical tilt
    // that raises one brow and lowers the other. Positive browIn raises the inner end.
    e.brow.position.y = 0.032 + f.browY * 0.012 + Math.max(0, open - 1) * 0.004 + e.sx * (f.browTilt || 0) * 0.006;
    e.brow.rotation.z = -e.sx * f.browIn * 0.55;
    // Frowning draws the brows together and down onto the lid.
    e.brow.position.x = e.sx * Math.min(0, f.browIn) * 0.005;
  }
  // Mouth corners bend with the smile; mouthSide lifts one corner and drops the other.
  const bend = f.smile * 0.5; // more than this and the corners sink into the curved face
  const sideBend = (f.mouthSide || 0) * 0.35;
  const press = f.lipPress || 0;
  const part = f.mouthOpen * 0.011;
  // The left half is mirrored with rotation.y = π, so the same z rotation lifts both corners.
  // A closed smile curves both lips together; once the mouth opens, the lower lip curves more. A frown or a pressed,
  // pulled mouth moves both lips together so they stay closed.
  const upperK = bend > 0 ? 1 - 0.45 * Math.min(1, f.mouthOpen * 3) : 1;
  parts.upper.r.rotation.z = bend * upperK + sideBend;
  parts.upper.l.rotation.z = bend * upperK - sideBend;
  parts.lower.r.rotation.z = bend + sideBend;
  parts.lower.l.rotation.z = bend - sideBend;
  // Pressed lips: thinner and closer together.
  for (const lip of [parts.upper, parts.lower]) {
    lip.r.scale.y = lip.l.scale.y = 1 - press * 0.45;
  }
  parts.upper.g.position.y = 0.002 - press * 0.0009 + part * 0.35;
  parts.lower.g.position.y = -0.002 + press * 0.0009 - part;
  parts.inside.scale.y = 0.05 + f.mouthOpen * 0.55;
  parts.inside.position.y = -part * 0.4;
  parts.teeth.visible = f.mouthOpen > 0.22;
  // Width: a wide smile stretches the mouth; a frown or pressed lips pinch it. It also shifts to the pulled side.
  parts.mouth.scale.x = 1 + Math.max(0, f.smile) * 0.16 - Math.max(0, -f.smile) * 0.08 - press * 0.12;
  parts.mouth.position.x = (f.mouthSide || 0) * 0.005;
  // Cheeks lift with a real smile, and redden with anger.
  parts.cheeks.forEach((c) => (c.position.y = -0.022 + Math.max(0, f.smile) * 0.009 + (f.squint || 0) * 0.003));
  parts.cheekMat.color.copy(parts.cheekBase).lerp(FLUSH, (f.flush || 0) * 0.55);
}

/* Rooms. Each returns seats [{x, z, yaw}] for interviewers, optional candidate seats, and the camera. */
const ROOMS = {
  oneOnOne(scene) {
    shell(scene, { w: 4.4, d: 3.6, h: 2.7, wall: '#e7e1d6', floor: '#8c7a66' });
    desk(scene, { w: 1.5, d: 0.75, z: -0.6 });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.04, 16), mat('#2f333b'));
    lamp.position.set(-0.55, 0.79, -0.78);
    const laptop = box(0.32, 0.012, 0.22, '#30343d');
    laptop.position.set(0.45, 0.776, -0.8);
    const screen = box(0.32, 0.21, 0.012, '#30343d');
    screen.position.set(0.45, 0.885, -0.91);
    screen.rotation.x = -0.15;
    scene.add(lamp, laptop, screen);
    artwork(scene, -0.7, 1.75, -3.58);
    shelf(scene, 1.45, -3.35);
    plant(scene, -1.75, -3.0);
    return { seats: [{ x: 0, z: -1.12 }], cam: { pos: [0, 1.22, 0.2], look: [0, 1.12, -1.12], fov: 40 } };
  },
  panel(scene) {
    shell(scene, { w: 6, d: 5.4, h: 2.8, wall: '#e6e4de', floor: '#7d8288' });
    desk(scene, { w: 3.2, d: 0.85, z: -1.1 });
    for (let i = 0; i < 3; i++) {
      const pad = box(0.22, 0.008, 0.3, '#f6f4ef');
      pad.position.set(-1 + i, 0.775, -1.38);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.1, 14), mat('#cfe3f2', { transparent: true, opacity: 0.7 }));
      glass.position.set(-0.72 + i, 0.82, -1.5);
      scene.add(pad, glass);
    }
    windowWall(scene, -2.98, -2.4);
    artwork(scene, 0.9, 1.75, -5.38);
    return {
      seats: [{ x: -1, z: -1.65, yaw: 0.18 }, { x: 0, z: -1.72 }, { x: 1, z: -1.65, yaw: -0.18 }],
      cam: { pos: [0, 1.2, 0.35], look: [0, 1.0, -1.7], fov: 52, hfov: 62 },
    };
  },
  // Group: the panel across the desk; three other candidates sit in a row with you, facing them.
  // Group: one long table. Three interviewers on the far side; you and three other candidates
  // in one row on the near side, everyone the same distance from the panel.
  group(scene) {
    shell(scene, { w: 6.4, d: 5.4, h: 2.8, wall: '#e6e4de', floor: '#7d8288' });
    const front = -0.72; // the table edge in front of the candidates
    const depth = 1.3;
    desk(scene, { w: 4.8, d: depth, z: front });
    const panelZ = front - depth - 0.32; // interviewers sit behind the far edge
    const seats = [{ x: -1.15, z: panelZ + 0.04, yaw: 0.14 }, { x: 0, z: panelZ }, { x: 1.15, z: panelZ + 0.04, yaw: -0.14 }];
    const paper = (x, z, rot = 0) => {
      const pad = box(0.22, 0.008, 0.3, '#f6f4ef');
      pad.position.set(x, 0.775, z);
      pad.rotation.y = rot;
      scene.add(pad);
    };
    const glass = (x, z) => {
      const g = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.1, 14), mat('#cfe3f2', { transparent: true, opacity: 0.7 }));
      g.position.set(x, 0.82, z);
      scene.add(g);
    };
    for (const s of seats) {
      paper(s.x, front - depth + 0.35, 0.05);
      glass(s.x + 0.28, front - depth + 0.28);
    }
    // The candidates' row: you in the middle, two on your left, one on your right.
    const rowZ = -0.36;
    const cands = [
      { x: -0.95, z: rowZ }, // bold: right next to you on the left
      { x: -1.9, z: rowZ }, // steady: further left
      { x: 0.95, z: rowZ }, // slow: next to you on the right
    ].map((c) => ({ ...c, yaw: Math.PI + Math.atan2(c.x, panelZ - c.z) * -0.15 }));
    for (const x of [-1.9, -0.95, 0, 0.95]) {
      paper(x, front - 0.22, x * -0.03);
      glass(x + 0.3, front - 0.16);
    }
    windowWall(scene, -3.18, -2.6);
    artwork(scene, 0.9, 1.75, -5.38);
    return { seats, cands, cam: { pos: [0, 1.2, rowZ + 0.08], look: [0, 1.0, panelZ], fov: 56, hfov: 64 } };
  },
};

function shell(scene, { w, d, h, wall, floor }) {
  const z0 = 2;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d + z0), mat(floor));
  fl.rotation.x = -Math.PI / 2;
  fl.position.set(0, 0, -(d - z0) / 2);
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(w, d + z0), mat('#f3f0e8', { emissive: '#f3f0e8', emissiveIntensity: 0.5 }));
  cl.rotation.x = Math.PI / 2;
  cl.position.set(0, h, -(d - z0) / 2);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(wall));
  back.position.set(0, h / 2, -d);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(d + z0, h), mat(wall));
  left.rotation.y = Math.PI / 2;
  left.position.set(-w / 2, h / 2, -(d - z0) / 2);
  const right = left.clone();
  right.rotation.y = -Math.PI / 2;
  right.position.x = w / 2;
  scene.add(fl, cl, back, left, right);
}
function desk(scene, { w, d, z }) {
  const top = box(w, 0.06, d, '#6b5643');
  top.position.set(0, 0.74, z - d / 2);
  const front = box(w, 0.66, 0.04, '#5b4838');
  front.position.set(0, 0.4, z + 0.02);
  scene.add(top, front);
}
function artwork(scene, x, y, z) {
  const frame = box(0.9, 0.62, 0.03, '#2f333b');
  frame.position.set(x, y, z);
  const art = box(0.8, 0.52, 0.01, '#9bf1cd');
  art.position.set(x, y, z + 0.02);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), mat('#ff78c5'));
  dot.position.set(x + 0.15, y + 0.05, z + 0.03);
  scene.add(frame, art, dot);
}
function shelf(scene, x, z) {
  const s = box(1.0, 1.8, 0.35, '#7a6450');
  s.position.set(x, 0.9, z);
  scene.add(s);
  for (let i = 0; i < 3; i++) {
    const b = box(0.7, 0.03, 0.3, '#5e4c3c');
    b.position.set(x, 0.5 + i * 0.45, z + 0.02);
    scene.add(b);
  }
}
function plant(scene, x, z) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.4, 16), mat('#c9b8a2'));
  pot.position.set(x, 0.2, z);
  const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), mat('#557a4b'));
  leaves.position.set(x, 0.72, z);
  scene.add(pot, leaves);
}
function windowWall(scene, x, z) {
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.3), mat('#cfe3f2', { emissive: '#bcd8ee', emissiveIntensity: 0.55 }));
  glass.rotation.y = Math.PI / 2;
  glass.position.set(x, 1.6, z);
  scene.add(glass);
}
function chair(scene, x, z) {
  const back = box(0.5, 0.75, 0.06, '#2f333b');
  back.position.set(x, 1.0, z - 0.3);
  scene.add(back);
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ format: 'oneOnOne'|'panel', personality: 'strict'|'warm', seed?: number }} opts
 */
export function createInterviewStage(canvas, { format = 'oneOnOne', personality = 'warm', seed = 7 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e9e4d8');
  scene.add(new THREE.HemisphereLight('#fffaf0', '#8a7f72', 1.2));
  const key = new THREE.DirectionalLight('#fff3e0', 1.45);
  key.position.set(-1.5, 3.5, 2.5);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#dfe8ff', 0.5);
  fill.position.set(2.5, 2, 1);
  scene.add(fill);

  const layout = (ROOMS[format] || ROOMS.oneOnOne)(scene);
  const other = personality === 'strict' ? 'warm' : 'strict';
  const people = layout.seats.map((s, i) => {
    // The panel mixes personalities: the chosen one leads (middle) and sits at one end.
    const pers = layout.seats.length === 1 ? personality : [personality, personality, other][[1, 0, 2][i]];
    const look = LOOKS[pers][(i + seed) % 2];
    const parts = makeInterviewer(look);
    parts.root.position.set(s.x, 0, s.z);
    parts.root.rotation.y = s.yaw || 0;
    scene.add(parts.root);
    chair(scene, s.x, s.z);
    return {
      i,
      role: 'interviewer',
      seat: s,
      parts,
      personality: pers,
      mode: 'listen',
      regard: 0,
      impatience: 0,
      impressed: 0,
      nodT: 0,
      seed: seed * 13 + i * 7 + 1,
      face: faceTarget({ personality: pers }),
      look: 'you', // you | person index | down
    };
  });

  const interviewers = people.length;
  // Group interviews: the other candidates are people too (indices after the interviewers), facing the panel.
  (layout.cands || []).forEach((c, k) => {
    const parts = makeInterviewer(CANDIDATE_LOOKS[k % CANDIDATE_LOOKS.length]);
    parts.root.position.set(c.x, -0.04, c.z);
    parts.root.rotation.y = c.yaw;
    parts.root.scale.setScalar(0.96);
    scene.add(parts.root);
    const seatBox = box(0.46, 0.08, 0.44, '#3a3f4a');
    seatBox.position.set(c.x, 0.44, c.z + 0.05);
    scene.add(seatBox);
    people.push({
      i: interviewers + k,
      role: 'candidate',
      seat: c,
      parts,
      personality: 'warm',
      mode: 'listen',
      regard: 0.2,
      impatience: 0,
      impressed: 0,
      nodT: 0,
      seed: seed * 17 + k * 11 + 3,
      face: faceTarget({ personality: 'warm' }),
      look: 1, // the middle interviewer
    });
  });

  const camera = new THREE.PerspectiveCamera(layout.cam.fov, 16 / 9, 0.05, 60);
  const camBase = new THREE.Vector3(...layout.cam.pos);
  const lookAt = new THREE.Vector3(...layout.cam.look);
  camera.position.copy(camBase);
  camera.lookAt(lookAt);

  let zoom = 1;
  function resize() {
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 360;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Portrait or narrow screens: widen the view so the interviewer (or the whole panel) still fits.
    camera.fov = fitFov({ fov: layout.cam.fov, hfov: layout.cam.hfov, aspect: camera.aspect }) * zoom;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const head = { x: 0, y: 0, tx: 0, ty: 0 };
  // A glance: you turn your head toward someone in your row while they talk (and lean in a little
  // for someone further along); whoever sits between you and them leans back.
  const glance = { yaw: 0, tyaw: 0, lean: 0, tlean: 0 };
  const UP = new THREE.Vector3(0, 1, 0);
  const viewDir = new THREE.Vector3();
  const world = new THREE.Vector3();
  let raf = 0;
  let last = performance.now();
  let running = true;

  function headToward(p, target) {
    p.parts.headPivot.getWorldPosition(world);
    const dx = target.x - world.x;
    const dz = target.z - world.z;
    const dy = target.y - (world.y + 0.1);
    let yaw = Math.atan2(dx, dz) - (p.seat.yaw || 0);
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    return { yaw, pitch: -Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  let simT = 0;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  function update(dt) {
    simT += dt;
    const t = simT;
    head.x = damp(head.x, head.tx, 6, dt);
    head.y = damp(head.y, head.ty, 6, dt);
    glance.yaw = damp(glance.yaw, glance.tyaw, 3, dt);
    glance.lean = damp(glance.lean, glance.tlean, 3, dt);
    camera.position.set(camBase.x + head.x * 0.2, camBase.y + head.y * 0.08, camBase.z - glance.lean);
    viewDir.set(lookAt.x + head.x * 0.05 - camBase.x, lookAt.y - camBase.y, lookAt.z - camBase.z).applyAxisAngle(UP, glance.yaw);
    camera.lookAt(camera.position.x + viewDir.x, camera.position.y + viewDir.y, camera.position.z + viewDir.z);

    for (const p of people) {
      p.impressed = Math.max(0, p.impressed - dt * 0.35);
      const voice = p.mode === 'speak' ? voiceEnvelope(t, p.seed) : 0;
      const target = faceTarget({ personality: p.personality, mode: p.mode, regard: p.regard, impatience: p.impatience, impressed: p.impressed, voice, t, seed: p.seed });
      easeFace(p.face, target, dt, p.mode === 'speak' ? 14 : 5);
      // The mouth follows the voice quickly; everything else eases.
      if (p.mode === 'speak') p.face.mouthOpen = damp(p.face.mouthOpen, target.mouthOpen, 22, dt);
      applyFace(p.parts, p.face, blinkAt(t, p.seed));

      // Head: look at the candidate (camera) or at whoever is talking, plus the face's own head pose.
      const lookTarget = typeof p.look === 'number' && people[p.look] ? people[p.look].parts.headPivot.getWorldPosition(new THREE.Vector3()) : camera.position;
      const aim = headToward(p, lookTarget);
      let nod = 0;
      if (p.nodT > 0) {
        p.nodT -= dt;
        nod = Math.sin((1.1 - p.nodT) * 10) * 0.12 * Math.min(1, p.nodT * 3);
      }
      const hp = p.parts.headPivot;
      hp.rotation.x = damp(hp.rotation.x, aim.pitch * 0.8 + p.face.headPitch + nod, 6, dt);
      hp.rotation.y = damp(hp.rotation.y, aim.yaw * 0.85 + p.face.headYaw, 5, dt);
      hp.rotation.z = p.face.headRoll;
      p.yieldBack = damp(p.yieldBack || 0, p.yielding ? 1 : 0, 3, dt);
      p.parts.torsoPivot.rotation.x = p.face.lean + Math.sin(t * 0.9 + p.seed) * 0.006 + (p.role === 'candidate' && p.mode === 'speak' ? 0.06 : 0) - p.yieldBack * 0.28;
      // Hands: a little movement while talking.
      const talk = p.mode === 'speak' ? Math.sin(t * 2.3 + p.seed) * 0.12 : 0;
      p.parts.arms[0].rotation.x = damp(p.parts.arms[0].rotation.x, -1.2 + talk, 4, dt);
      p.parts.arms[1].rotation.x = damp(p.parts.arms[1].rotation.x, -1.2 - talk * 0.6, 4, dt);
    }
  }
  raf = requestAnimationFrame(frame);

  return {
    people,
    /** Interviewers only; other candidates come after them in `people`. */
    count: interviewers,
    /** listen | speak | think | idle */
    setMode(i, mode) {
      if (people[i]) people[i].mode = mode;
    },
    /** Who each interviewer looks at: 'you' or another interviewer's index. */
    setLook(i, target) {
      if (people[i]) people[i].look = target;
    },
    setRegard(value, i = null) {
      for (const p of people) if (p.role === 'interviewer' && (i === null || p.i === i)) p.regard = value;
    },
    /** 0 (patient) .. 1 (impatient), for one interviewer or all. */
    setImpatience(value, i = null) {
      for (const p of people) if (p.role === 'interviewer' && (i === null || p.i === i)) p.impatience = value;
    },
    /** Index of the k-th other candidate in a group interview (null when there is none). */
    candidate(k) {
      const p = people[interviewers + k];
      return p ? p.i : null;
    },
    impress(i) {
      if (people[i]) people[i].impressed = 1;
    },
    nod(i) {
      if (people[i] && people[i].nodT <= 0) people[i].nodT = 1.1;
    },
    /** Dev only: narrow the view to inspect faces (1 = normal). */
    setZoom(k, y = null) {
      zoom = Math.max(0.2, Math.min(1, k));
      if (y !== null) lookAt.y = y;
      resize();
    },
    /** Dev only: advance the scene by some seconds and draw it, even in a background tab. */
    step(seconds = 1) {
      for (let n = Math.round(seconds * 30); n > 0; n--) update(1 / 30);
      renderer.render(scene, camera);
    },
    /** Turn the view toward person i (a candidate beside you), or back to the panel with null. */
    glanceAt(i) {
      const p = i === null ? null : people[i];
      const sp = p && p.role === 'candidate' ? p : null;
      for (const q of people) q.yielding = Boolean(sp && q.role === 'candidate' && q !== sp && Math.sign(q.seat.x) === Math.sign(sp.seat.x) && Math.abs(q.seat.x) < Math.abs(sp.seat.x));
      if (!sp) {
        glance.tyaw = 0;
        glance.tlean = 0;
        return;
      }
      const far = people.some((q) => q.yielding);
      glance.tlean = far ? 0.22 : 0.06;
      // Angle from straight ahead (-z) to the speaker's head; turn nearly all the way so they land mid-screen.
      const dx = sp.seat.x - camBase.x;
      const dz = sp.seat.z - (camBase.z - glance.tlean);
      glance.tyaw = -Math.atan2(dx, -dz) * 0.88;
    },
    faceOf(i) {
      return people[i] ? { ...people[i].face } : null;
    },
    setHead(x, y) {
      head.tx = Math.max(-1, Math.min(1, x));
      head.ty = Math.max(-1, Math.min(1, y));
    },
    pause(paused) {
      running = !paused;
      if (running) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      } else cancelAnimationFrame(raf);
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
    },
  };
}
