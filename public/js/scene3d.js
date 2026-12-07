// Procedural 3D practice rooms (three.js), seen from the presenter's position.
// Each listener is a simple figure with a readable face up close and readable posture far away:
// engaged people lean in and nod, bored ones lean back and look away, some check their phone,
// and in larger rooms people stand up and walk out.
import * as THREE from '../vendor/three/three.module.min.js';

/* ---------- small helpers ---------- */
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

const SKIN = ['#f1c7a5', '#e3b08b', '#c98d68', '#a0694a', '#7a4a33', '#f6d6bd'];
const HAIR = ['#1f1a17', '#3b2a21', '#5a3e2b', '#8a6a4a', '#b9b1a6', '#2c2c2c', '#6b4a2f'];
const SHIRT = ['#2f3e55', '#5b6670', '#e9e5dc', '#6f7b5a', '#7d3b3b', '#c9a54a', '#3e6b6b', '#9a8f80', '#4a4f7a', '#d8d2c6', '#8b5e75'];
const PANTS = ['#2b2f3a', '#3d3a36', '#4a5563', '#1f2633', '#5b5248'];

const matCache = new Map();
function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...extra }));
  return matCache.get(key);
}

/* Shared geometry (one copy for every person). */
const G = {
  torso: new THREE.CapsuleGeometry(0.17, 0.3, 6, 12),
  head: new THREE.SphereGeometry(0.105, 24, 18),
  hair: new THREE.SphereGeometry(0.112, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
  arm: new THREE.CapsuleGeometry(0.045, 0.36, 4, 8),
  leg: new THREE.CapsuleGeometry(0.06, 0.72, 4, 8),
  eye: new THREE.SphereGeometry(0.013, 10, 8),
  brow: new THREE.BoxGeometry(0.038, 0.008, 0.008),
  smile: new THREE.TorusGeometry(0.032, 0.0055, 6, 16, Math.PI),
  flat: new THREE.BoxGeometry(0.05, 0.007, 0.006),
  oMouth: new THREE.TorusGeometry(0.013, 0.005, 6, 14),
  phone: new THREE.BoxGeometry(0.075, 0.14, 0.012),
  nose: new THREE.SphereGeometry(0.016, 8, 6),
};
const DARK = new THREE.MeshStandardMaterial({ color: '#1d1f26', roughness: 0.6 });
const LIP = new THREE.MeshStandardMaterial({ color: '#7a3b3b', roughness: 0.7 });
const PHONE = new THREE.MeshStandardMaterial({ color: '#111318', emissive: '#9fc4ff', emissiveIntensity: 0.9, roughness: 0.4 });

/* ---------- a person ---------- */
function makePerson(seed, { face = true, legs = true } = {}) {
  const r = rng(seed * 7919 + 13);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const skin = mat(pick(SKIN));
  const root = new THREE.Group();
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.47;
  root.add(torsoPivot);

  const scale = 0.92 + r() * 0.16;
  root.scale.setScalar(scale);

  const torso = new THREE.Mesh(G.torso, mat(pick(SHIRT)));
  torso.scale.set(1, 1, 0.68);
  torso.position.y = 0.3;
  torsoPivot.add(torso);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.64;
  torsoPivot.add(headPivot);
  const head = new THREE.Mesh(G.head, skin);
  head.scale.set(0.94, 1.08, 1);
  head.position.y = 0.1;
  headPivot.add(head);
  const hair = new THREE.Mesh(G.hair, mat(pick(HAIR)));
  hair.position.set(0, 0.12, -0.012);
  hair.rotation.x = -0.35 - r() * 0.25;
  headPivot.add(hair);

  const parts = { root, torsoPivot, headPivot, arms: [], legs: [], eyes: [], brows: [], mouths: {}, phone: null };

  if (face) {
    const f = new THREE.Group();
    f.position.set(0, 0.1, 0);
    headPivot.add(f);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(G.eye, DARK);
      eye.position.set(sx * 0.036, 0.018, 0.098);
      f.add(eye);
      parts.eyes.push(eye);
      const brow = new THREE.Mesh(G.brow, mat(pick(HAIR)));
      brow.position.set(sx * 0.037, 0.05, 0.096);
      f.add(brow);
      parts.brows.push(brow);
    }
    const nose = new THREE.Mesh(G.nose, skin);
    nose.position.set(0, -0.005, 0.104);
    f.add(nose);
    const smile = new THREE.Mesh(G.smile, LIP);
    smile.position.set(0, -0.035, 0.094);
    smile.rotation.z = Math.PI; // U shape
    const frown = new THREE.Mesh(G.smile, LIP);
    frown.position.set(0, -0.055, 0.092);
    const flat = new THREE.Mesh(G.flat, LIP);
    flat.position.set(0, -0.045, 0.097);
    const o = new THREE.Mesh(G.oMouth, LIP);
    o.position.set(0, -0.048, 0.097);
    Object.assign(parts.mouths, { smile, frown, flat, o });
    [smile, frown, flat, o].forEach((m) => {
      m.visible = m === flat;
      f.add(m);
    });
  }

  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.215, 0.5, 0);
    const arm = new THREE.Mesh(G.arm, torso.material);
    arm.position.y = -0.2;
    pivot.add(arm);
    torsoPivot.add(pivot);
    parts.arms.push(pivot);
  }
  const phone = new THREE.Mesh(G.phone, PHONE);
  phone.position.set(0, 0.26, 0.3);
  phone.rotation.x = -0.9;
  phone.visible = false;
  torsoPivot.add(phone);
  parts.phone = phone;

  if (legs) addLegs(parts, pick(PANTS));
  return parts;
}

function addLegs(parts, color = PANTS[0]) {
  if (parts.legs.length) return;
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.09, 0.47, 0);
    const leg = new THREE.Mesh(G.leg, mat(color));
    leg.position.y = -0.42;
    pivot.add(leg);
    pivot.rotation.x = -1.35;
    pivot.visible = false; // seated legs are hidden by desks and seats; shown when someone stands
    parts.root.add(pivot);
    parts.legs.push(pivot);
  }
}

/* ---------- furniture ---------- */
function box(w, h, d, color, extra) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, extra));
}

/** Seats as instanced meshes: one draw call for all seats, one for all backs. */
function seatRow(scene, seats, color = '#3a3f4b') {
  if (!seats.length) return;
  const seat = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), mat(color), seats.length);
  const back = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.5, 0.05), mat(color), seats.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  seats.forEach((s, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw || 0);
    const off = new THREE.Vector3(0, 0, -0.22).applyQuaternion(q);
    m.compose(new THREE.Vector3(s.x, s.y + 0.44, s.z), q, one);
    seat.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(s.x + off.x, s.y + 0.72, s.z + off.z), q, one);
    back.setMatrixAt(i, m);
  });
  scene.add(seat, back);
}

function room(scene, { w, d, h, wall = '#e9e4d8', floor = '#9b8f7f', ceiling = '#f3f0e8', z0 = 2 }) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d + z0), mat(floor));
  fl.rotation.x = -Math.PI / 2;
  fl.position.set(0, 0, -(d - z0) / 2);
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(w, d + z0), mat(ceiling, { emissive: ceiling, emissiveIntensity: 0.55 }));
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

function windowPanel(scene, x, y, z, w, h, yaw = 0) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#cfe3f2', { emissive: '#bcd8ee', emissiveIntensity: 0.55 }));
  const frame = box(w + 0.08, 0.06, 0.06, '#f5f3ee');
  frame.position.y = 0;
  g.add(glass, frame);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  scene.add(g);
}

function door(scene, x, z, yaw, exitSign = false) {
  const g = new THREE.Group();
  g.add(box(0.95, 2.1, 0.06, '#7b6650'));
  g.children[0].position.y = 1.05;
  if (exitSign) {
    const sign = box(0.42, 0.16, 0.04, '#1f7a4d', { emissive: '#2fd17f', emissiveIntensity: 1.2 });
    sign.position.y = 2.35;
    g.add(sign);
  }
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  scene.add(g);
}

/* ---------- venue layouts ---------- */
// Every layout returns seats [{x, y, z, yaw}], the camera, exits and a floor-height function.
const LAYOUTS = {
  office(scene, count) {
    room(scene, { w: 4.6, d: 3.6, h: 2.7, wall: '#e8e2d6', floor: '#8c7a66' });
    const desk = box(1.6, 0.06, 0.8, '#6b5643');
    desk.position.set(0, 0.74, -1.25);
    const deskFront = box(1.6, 0.7, 0.04, '#5b4838');
    deskFront.position.set(0, 0.38, -0.87);
    const laptop = box(0.34, 0.012, 0.24, '#30343d');
    laptop.position.set(0.35, 0.78, -1.3);
    const screen = box(0.34, 0.22, 0.012, '#30343d');
    screen.position.set(0.35, 0.89, -1.42);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 16), mat('#e8e6e1'));
    mug.position.set(-0.45, 0.82, -1.15);
    scene.add(desk, deskFront, laptop, screen, mug);
    windowPanel(scene, -0.6, 1.6, -3.58, 1.6, 1.1);
    const shelf = box(1.1, 1.8, 0.35, '#7a6450');
    shelf.position.set(1.55, 0.9, -3.4);
    scene.add(shelf);
    const plant = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), mat('#557a4b'));
    plant.position.set(-1.8, 0.75, -3.1);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.4, 16), mat('#c9b8a2'));
    pot.position.set(-1.8, 0.2, -3.1);
    scene.add(plant, pot);
    door(scene, 2.28, -2.2, -Math.PI / 2);
    const seats = count >= 2 ? [{ x: -0.42, y: 0, z: -1.85 }, { x: 0.42, y: 0, z: -1.85 }] : [{ x: 0, y: 0, z: -1.85 }];
    return { seats, cam: { pos: [0, 1.22, 0.15], look: [0, 1.0, -1.9], fov: 52 }, exits: [[2.3, -2.2]], floorY: () => 0, room: { w: 4.6 } };
  },

  meeting(scene, count) {
    room(scene, { w: 5.6, d: 7.4, h: 2.8, wall: '#e7e5df', floor: '#7d8288' });
    const table = box(1.5, 0.06, 4.6, '#d9d2c4');
    table.position.set(0, 0.74, -3.4);
    const base = box(0.4, 0.7, 3.8, '#9a9184');
    base.position.set(0, 0.37, -3.4);
    scene.add(table, base);
    const wb = box(2.4, 1.1, 0.04, '#fbfbf8');
    wb.position.set(0, 1.55, -7.36);
    scene.add(wb);
    windowPanel(scene, -2.78, 1.6, -3.6, 4.6, 1.3, Math.PI / 2);
    door(scene, 2.78, -6.3, -Math.PI / 2);
    const all = [
      { x: -1.05, y: 0, z: -1.9, yaw: Math.PI / 2 },
      { x: 1.05, y: 0, z: -1.9, yaw: -Math.PI / 2 },
      { x: -1.05, y: 0, z: -3.2, yaw: Math.PI / 2 },
      { x: 1.05, y: 0, z: -3.2, yaw: -Math.PI / 2 },
      { x: -1.05, y: 0, z: -4.5, yaw: Math.PI / 2 },
      { x: 1.05, y: 0, z: -4.5, yaw: -Math.PI / 2 },
      { x: 0, y: 0, z: -6.1, yaw: 0 },
    ];
    // Fill from the far end so the person "chairing" is always there.
    const seats = count >= 7 ? all : [all[6], ...all.slice(0, Math.max(0, count - 1))];
    return { seats, cam: { pos: [0, 1.62, 0.2], look: [0, 1.05, -4], fov: 55 }, exits: [[2.7, -6.3]], floorY: () => 0, room: { w: 5.6 } };
  },

  classroom(scene, count) {
    room(scene, { w: 9, d: 10, h: 3.1, wall: '#efe9dc', floor: '#a89574' });
    for (let i = 0; i < 4; i++) windowPanel(scene, -4.48, 1.7, -2.2 - i * 2.1, 1.6, 1.3, Math.PI / 2);
    const board = box(3.2, 1.1, 0.04, '#2f4a3c');
    board.position.set(0, 1.6, -9.96);
    scene.add(board);
    door(scene, 4.48, -8.6, -Math.PI / 2);
    const seats = [];
    const cols = 6;
    for (let row = 0; seats.length < count && row < 7; row++) {
      for (let c = 0; c < cols && seats.length < count; c++) {
        const x = (c - (cols - 1) / 2) * 1.35 + (c >= cols / 2 ? 0.35 : -0.35);
        seats.push({ x, y: 0, z: -2.6 - row * 1.15 });
      }
    }
    seats.forEach((s) => {
      const desk = box(0.62, 0.04, 0.45, '#c9b18a');
      desk.position.set(s.x, 0.72, s.z + 0.38);
      const leg = box(0.04, 0.7, 0.04, '#6c6c6c');
      leg.position.set(s.x, 0.36, s.z + 0.38);
      scene.add(desk, leg);
    });
    return { seats, cam: { pos: [0, 1.66, 0.6], look: [0, 1.0, -6], fov: 58 }, exits: [[4.4, -8.6]], floorY: () => 0, room: { w: 9 } };
  },

  lecture(scene, count) {
    const rows = 9;
    const per = 12;
    const rise = 0.32;
    room(scene, { w: 13, d: 15, h: 6.2, wall: '#ddd5c7', floor: '#6f5f52' });
    const floorY = (z) => Math.max(0, Math.min(rows, Math.floor((-z - 2.6) / 1.05) + 1)) * rise;
    const seats = [];
    for (let row = 0; row < rows && seats.length < count; row++) {
      const y = (row + 1) * rise;
      const z = -3.1 - row * 1.05;
      const tier = box(13, y, 1.05, '#6f5f52');
      tier.position.set(0, y / 2, z - 0.05);
      const strip = box(11.6, 0.05, 0.34, '#8a7058');
      strip.position.set(0, y + 0.74, z + 0.42);
      scene.add(tier, strip);
      for (let c = 0; c < per && seats.length < count; c++) {
        const x = (c - (per - 1) / 2) * 0.82 + (c >= per / 2 ? 0.45 : -0.45);
        seats.push({ x, y, z });
      }
    }
    for (let i = 0; i < 3; i++) windowPanel(scene, -6.48, 3.4, -4 - i * 3.6, 2.2, 2, Math.PI / 2);
    door(scene, -6.0, -14.9, 0, true);
    door(scene, 6.0, -14.9, 0, true);
    return {
      seats,
      cam: { pos: [0, 1.66, 0.4], look: [0, 2.0, -8], fov: 60 },
      exits: [[-6.0, -14.6], [6.0, -14.6]],
      aisles: [-5.6, 0, 5.6],
      floorY,
      room: { w: 13 },
    };
  },

  conference(scene, count) {
    const rows = 13;
    const per = 20;
    room(scene, { w: 22, d: 22, h: 8, wall: '#2a2c36', floor: '#3a3236', ceiling: '#1c1d24', z0: 3 });
    const stage = box(10, 0.9, 3.2, '#202229');
    stage.position.set(0, 0.45, 0.6);
    const lip = box(10, 0.06, 0.06, '#c9a54a', { emissive: '#c9a54a', emissiveIntensity: 0.4 });
    lip.position.set(0, 0.92, -1.0);
    scene.add(stage, lip);
    const floorY = (z) => Math.max(0, Math.floor((-z - 3.5) / 0.95)) * 0.11;
    const seats = [];
    for (let row = 0; row < rows && seats.length < count; row++) {
      const z = -4 - row * 0.95;
      const y = row * 0.11;
      if (row > 0) {
        const tier = box(22, y, 0.95, '#3a3236');
        tier.position.set(0, y / 2, z);
        scene.add(tier);
      }
      for (let c = 0; c < per && seats.length < count; c++) {
        const block = c < 4 ? -1 : c >= per - 4 ? 1 : 0;
        const x = (c - (per - 1) / 2) * 0.62 + block * 0.9;
        seats.push({ x, y, z });
      }
    }
    door(scene, -10.8, -16, Math.PI / 2, true);
    door(scene, 10.8, -16, -Math.PI / 2, true);
    return {
      seats,
      cam: { pos: [0, 2.55, 0.3], look: [0, 1.2, -10], fov: 60 },
      exits: [[-10.6, -16], [10.6, -16]],
      aisles: [-7.6, 7.6],
      floorY,
      room: { w: 22 },
      dark: true,
    };
  },
};

function light(scene, dark) {
  if (dark) {
    scene.add(new THREE.HemisphereLight('#9aa3c7', '#2a2230', 0.75));
    const key = new THREE.DirectionalLight('#ffe7c4', 1.1);
    key.position.set(0, 9, 6);
    scene.add(key);
    const fill = new THREE.PointLight('#ffd9a0', 30, 30, 1.6);
    fill.position.set(0, 6, -6);
    scene.add(fill);
    scene.fog = new THREE.Fog('#16171d', 10, 30);
    scene.background = new THREE.Color('#16171d');
  } else {
    scene.add(new THREE.HemisphereLight('#fffaf0', '#8a7f72', 1.25));
    const key = new THREE.DirectionalLight('#fff3e0', 1.35);
    key.position.set(-3, 6, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight('#dfe8ff', 0.45);
    fill.position.set(4, 3, -2);
    scene.add(fill);
    scene.fog = new THREE.Fog('#e9e4d8', 14, 34);
    scene.background = new THREE.Color('#e9e4d8');
  }
}

/* ---------- moods -> poses ---------- */
// lean: torso pitch (+ forward), look: weight of looking at the presenter, yaw/pitch offsets when looking away.
const POSE = {
  engaged: { lean: 0.14, look: 1, armX: -0.75, armZ: 0.12, mouth: 'smile', brow: 0.006 },
  neutral: { lean: 0.03, look: 1, armX: -0.65, armZ: 0.1, mouth: 'flat', brow: 0 },
  confused: { lean: 0.02, look: 0.9, tilt: 0.22, armX: -0.65, armZ: 0.1, mouth: 'o', brow: 0.01, browTilt: 0.35 },
  bored: { lean: -0.16, look: 0.15, awayYaw: 0.6, awayPitch: 0.12, armX: -1.15, armZ: 0.95, mouth: 'flat', brow: -0.004 },
  phone: { lean: 0.08, look: 0, awayPitch: 0.55, armX: -1.2, armZ: 0.38, mouth: 'flat', brow: -0.004, phone: true },
  annoyed: { lean: -0.12, look: 0.85, armX: -1.15, armZ: 0.95, mouth: 'frown', brow: -0.008, browTilt: -0.3 },
};

/* ---------- the stage ---------- */
export function createStage(canvas, { venue, count, seed = 7 }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const layout = LAYOUTS[venue](scene, count);
  light(scene, layout.dark);
  seatRow(scene, layout.seats, layout.dark ? '#5a2f3a' : '#3a3f4b');

  const camera = new THREE.PerspectiveCamera(layout.cam.fov, 16 / 9, 0.05, 80);
  const camBase = new THREE.Vector3(...layout.cam.pos);
  const lookAt = new THREE.Vector3(...layout.cam.look);
  camera.position.copy(camBase);
  camera.lookAt(lookAt);

  // People. Faces only where they can be read; legs only where they can be seen.
  const people = layout.seats.map((s, i) => {
    const near = Math.hypot(s.x, s.z) < 9;
    const parts = makePerson(seed + i * 31, { face: near, legs: layout.seats.length <= 30 });
    parts.root.position.set(s.x, s.y, s.z);
    parts.root.rotation.y = s.yaw || 0;
    scene.add(parts.root);
    const r = rng(seed * 101 + i);
    return {
      i,
      seat: s,
      parts,
      mood: 'neutral',
      state: 'seated', // seated | standing | walking | gone
      nodT: 0,
      blinkT: r() * 4,
      phase: r() * Math.PI * 2,
      walk: null,
      cur: { lean: 0, yaw: 0, pitch: 0, tilt: 0, armX: -0.65, armZ: 0.1, rise: 0 },
      raise: 0,
      whisper: 0,
    };
  });

  // Where each person sits in the view (-1 left .. 1 right) and how far away they are.
  const tmp = new THREE.Vector3();
  people.forEach((p) => {
    tmp.set(p.seat.x, p.seat.y + 1.1, p.seat.z).project(camera);
    p.viewX = Math.max(-1, Math.min(1, tmp.x));
    p.dist = Math.hypot(p.seat.x - camBase.x, p.seat.z - camBase.z);
  });

  const head = { x: 0, y: 0, tx: 0, ty: 0 };
  let leftCb = () => {};
  let raf = 0;
  let last = performance.now();
  let running = true;

  function resize() {
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 360;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const headWorld = new THREE.Vector3();
  function poseFor(p, dt, t) {
    const P = POSE[p.mood] || POSE.neutral;
    const c = p.cur;
    const parts = p.parts;
    const bodyYaw = p.seat.yaw || 0;

    // Look toward the presenter (camera), blended with looking away.
    parts.headPivot.getWorldPosition(headWorld);
    const dx = camera.position.x - headWorld.x;
    const dz = camera.position.z - headWorld.z;
    const dy = camera.position.y - (headWorld.y + 0.1);
    let toYaw = Math.atan2(dx, dz) - bodyYaw;
    toYaw = Math.atan2(Math.sin(toYaw), Math.cos(toYaw));
    const toPitch = -Math.atan2(dy, Math.hypot(dx, dz));
    const side = p.i % 2 ? 1 : -1;
    const awayYaw = (P.awayYaw || 0) * side + (p.whisper ? 0.9 * side : 0);
    const targetYaw = lerp(awayYaw, toYaw, P.look * (p.whisper ? 0.1 : 1)) * 0.85;
    const targetPitch = lerp(P.awayPitch || 0.05, toPitch, P.look) + (P.awayPitch && P.look < 0.5 ? 0 : 0);

    // Idle life: breathing sway and small head drift so nobody is a statue.
    const sway = Math.sin(t * 0.9 + p.phase) * 0.02;
    let nod = 0;
    if (p.nodT > 0) {
      p.nodT -= dt;
      nod = Math.sin((1.2 - p.nodT) * 11) * 0.16 * Math.min(1, p.nodT * 3);
    }

    c.lean = damp(c.lean, P.lean, 3, dt);
    c.yaw = damp(c.yaw, targetYaw, 3.5, dt);
    c.pitch = damp(c.pitch, targetPitch, 3.5, dt);
    c.tilt = damp(c.tilt, P.tilt || 0, 3, dt);
    c.armX = damp(c.armX, p.raise > 0 ? -2.85 : P.armX, 4, dt);
    c.armZ = damp(c.armZ, P.armZ, 4, dt);

    parts.torsoPivot.rotation.x = c.lean + sway * 0.3;
    parts.headPivot.rotation.set(c.pitch + nod + sway * 0.4, c.yaw + Math.sin(t * 0.37 + p.phase) * 0.04, c.tilt);
    // Arms: the right arm (index 1) is the one that raises or holds the phone.
    parts.arms[0].rotation.set(c.armX * (p.raise > 0 ? 0.6 : 1), 0, c.armZ);
    parts.arms[1].rotation.set(c.armX, 0, -c.armZ);
    parts.phone.visible = Boolean(P.phone);

    // Face.
    const m = parts.mouths;
    if (m.smile) {
      for (const k of Object.keys(m)) m[k].visible = k === P.mouth;
      parts.brows.forEach((b, j) => {
        b.position.y = 0.05 + (P.brow || 0);
        b.rotation.z = (P.browTilt || 0) * (j ? -1 : 1);
      });
      p.blinkT -= dt;
      const blink = p.blinkT < 0.12 && p.blinkT > 0;
      if (p.blinkT <= 0) p.blinkT = 2.5 + ((p.i * 37) % 30) / 10;
      parts.eyes.forEach((e) => (e.scale.y = blink ? 0.15 : 1));
    }
    if (p.raise > 0) p.raise -= dt;
    if (p.whisper > 0) p.whisper -= dt;
  }

  function walkStep(p, dt, t) {
    const w = p.walk;
    const parts = p.parts;
    if (w.phase === 'stand') {
      w.k = Math.min(1, w.k + dt * 1.4);
      parts.torsoPivot.position.y = 0.47 + 0.45 * w.k;
      parts.legs.forEach((l) => {
        l.rotation.x = lerp(-1.35, 0, w.k);
        l.position.y = lerp(0.47, 0.9, w.k); // hips rise as they stand
      });
      parts.torsoPivot.rotation.x = lerp(parts.torsoPivot.rotation.x, 0, w.k);
      parts.arms.forEach((a) => a.rotation.set(-0.1, 0, 0));
      parts.phone.visible = false;
      if (w.k >= 1) w.phase = 'walk';
      return;
    }
    const target = w.path[0];
    if (!target) {
      p.state = 'gone';
      parts.root.visible = false;
      leftCb(p.i);
      return;
    }
    const pos = parts.root.position;
    const dx = target[0] - pos.x;
    const dz = target[1] - pos.z;
    const dist = Math.hypot(dx, dz);
    const speed = 1.15;
    if (dist < 0.08) {
      w.path.shift();
      return;
    }
    const step = Math.min(dist, speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
    pos.y = damp(pos.y, layout.floorY(pos.z), 8, dt);
    parts.root.rotation.y = damp(parts.root.rotation.y, Math.atan2(dx, dz), 8, dt);
    const swing = Math.sin(t * 7 + p.phase) * 0.45;
    parts.legs[0].rotation.x = swing;
    parts.legs[1].rotation.x = -swing;
    parts.arms[0].rotation.x = -swing * 0.6;
    parts.arms[1].rotation.x = swing * 0.6;
    parts.headPivot.rotation.set(0.05, 0, 0);
    parts.torsoPivot.position.y = 0.92 + Math.abs(Math.sin(t * 7 + p.phase)) * 0.02;
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    // Head-coupled view: moving your head shifts the view like looking through a window.
    head.x = damp(head.x, head.tx, 6, dt);
    head.y = damp(head.y, head.ty, 6, dt);
    camera.position.set(camBase.x + head.x * 0.32, camBase.y + head.y * 0.14, camBase.z);
    camera.lookAt(lookAt.x + head.x * 0.08, lookAt.y, lookAt.z);
    for (const p of people) {
      if (p.state === 'gone') continue;
      if (p.state === 'walking') walkStep(p, dt, t);
      else poseFor(p, dt, t);
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  function pathOut(p) {
    const s = p.seat;
    const pos = p.parts.root.position;
    const exits = layout.exits;
    const exit = exits.reduce((a, b) => (Math.abs(b[0] - pos.x) < Math.abs(a[0] - pos.x) ? b : a));
    if (layout.aisles) {
      const aisle = layout.aisles.reduce((a, b) => (Math.abs(b - s.x) < Math.abs(a - s.x) ? b : a));
      return [[aisle, s.z], [aisle, exit[1] + 0.6], exit];
    }
    return [[exit[0] - Math.sign(exit[0]) * 0.6, s.z], [exit[0] - Math.sign(exit[0]) * 0.6, exit[1]], exit];
  }

  return {
    people,
    small: false,
    setMood(i, mood) {
      const p = people[i];
      if (p && p.state === 'seated' && POSE[mood]) p.mood = mood;
    },
    nod(i) {
      const p = people[i];
      if (p && p.state === 'seated') p.nodT = 1.2;
    },
    raiseHand(i, seconds = 4) {
      const p = people[i];
      if (p && p.state === 'seated') p.raise = seconds;
    },
    whisper(i, seconds = 3) {
      const p = people[i];
      if (p && p.state === 'seated') p.whisper = seconds;
    },
    stand(i) {
      // Small rooms: the listener stands up to end the meeting, but does not walk out.
      const p = people[i];
      if (!p || p.state !== 'seated') return;
      addLegs(p.parts);
      p.parts.torsoPivot.position.y = 0.92;
      p.parts.legs.forEach((l) => {
        l.rotation.x = 0;
        l.position.y = 0.9;
        l.visible = true;
      });
      p.mood = 'annoyed';
    },
    leave(i) {
      const p = people[i];
      if (!p || p.state !== 'seated') return false;
      addLegs(p.parts);
      p.parts.legs.forEach((l) => (l.visible = true));
      p.state = 'walking';
      p.walk = { phase: 'stand', k: 0, path: pathOut(p) };
      return true;
    },
    onLeft(cb) {
      leftCb = cb;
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
