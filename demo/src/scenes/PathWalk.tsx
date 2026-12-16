// The practice path as a floor you walk on, first person (Felix 12/16): the page has fallen back, its steps become
// 3D pads on a gently curving path, and the camera walks into the depth, faster and faster. Each pad it passes is
// stamped down, springs back and lights up (done); the last one is interview day. Projected by hand onto SVG
// (a pinhole camera over a flat floor), so every frame is deterministic and sharp.
import React from 'react';
import { kf } from '../motion';
import { C, FONT_DISPLAY, shadow } from '../theme';

const W = 1920;
const F = 1000; // focal length (px)
const H = 2.2; // eye height above the floor: high enough to look down the path and see it curve
const HORIZON = 190; // screen y of the horizon
const D = 3.0; // distance between pads
const DS = 4.2; // a pad is stamped when it is this far ahead (lower third of the frame)
const R = 0.55; // pad radius
const TALL = 0.32; // pad height

/** The path's sideways curve: one slow S over the walk. */
const pathX = (z: number) => 1.7 * Math.sin(z * 0.17 + 0.3) - 1.7 * Math.sin(0.3);

const ICON: Record<string, React.ReactNode> = {
  check: <path d="M20 6 9 17l-5-5" />,
  lock: (
    <>
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>
  ),
  mic: (
    <>
      <path d="M12 19v3" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <rect x="9" y="2" width="6" height="13" rx="3" />
    </>
  ),
  flag: <path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528" />,
  briefcase: (
    <>
      <path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      <rect width="20" height="14" x="2" y="6" rx="2" />
    </>
  ),
};

type Kind = 'current' | 'locked' | 'flag' | 'day';
const LOOK: Record<'current' | 'locked' | 'flag' | 'done' | 'day', { top: string; side: string; icon: keyof typeof ICON; ink: string }> = {
  current: { top: C.accent, side: '#4a22b5', icon: 'mic', ink: '#fff' },
  locked: { top: '#e6e8ee', side: '#c9cdd8', icon: 'lock', ink: '#8a91a3' },
  flag: { top: '#e6e8ee', side: '#c9cdd8', icon: 'flag', ink: '#8a91a3' }, // the end of a week, as on the site
  done: { top: C.amber, side: '#e9b23a', icon: 'check', ink: C.outline },
  day: { top: C.amber, side: '#e9b23a', icon: 'briefcase', ink: C.outline },
};

/** How far a pad is pressed in, t frames after it is stamped: down fast, then a springy return. */
function press(t: number) {
  if (t < 0) return 0;
  if (t < 3) return (t / 3) * 0.75;
  const u = t - 3;
  return 0.75 * Math.exp(-u / 4) * Math.cos(u / 2.6);
}

export function PathWalk({ f, start, stomps, opacity = 1 }: { f: number; start: number; stomps: number[]; opacity?: number }) {
  const n = stomps.length; // pads 0..n-1; pad 0 is today's (current), pad n-1 is interview day
  const padZ = (i: number) => i * D;
  // The camera reaches each pad's stamp distance on its beat; between beats it moves at a steady speed, so the
  // walk speeds up as the beats get closer together.
  const keys: [number, number][] = [[start, padZ(0) - DS - 2.6], ...stomps.map((T, i) => [T, padZ(i) - DS] as [number, number])];
  keys.push([stomps[n - 1] + 30, padZ(n - 1) - DS + 3.5]);
  const camZ = kf(f, keys, (x) => x);
  const camX = pathX(camZ + DS) * 0.8;
  // a small dip of the eye on every step
  const since = Math.min(...stomps.map((T) => (f >= T ? f - T : 1e9)));
  const dip = since < 3 ? since / 3 : since < 40 ? Math.exp(-(since - 3) / 5) : 0;
  const eye = H - 0.08 * dip;

  const proj = (x: number, y: number, z: number) => {
    const dz = z - camZ;
    return { x: W / 2 + (F * (x - camX)) / dz, y: HORIZON + (F * (eye - y)) / dz, dz };
  };
  const fog = (dz: number) => Math.max(0, Math.min(1, 1 - (dz - 16) / 12));

  // floor lines (they rush past, so the speed reads)
  const lines: React.ReactNode[] = [];
  const first = Math.ceil((camZ + 0.7) / 1.6);
  for (let k = first; k < first + 22; k++) {
    const p = proj(0, 0, k * 1.6);
    lines.push(<line key={k} x1={0} x2={W} y1={p.y} y2={p.y} stroke={C.outline} strokeOpacity={0.07 * fog(p.dz)} strokeWidth={Math.max(1, 30 / p.dz)} />);
  }
  // the path between the pads, as dots on the floor
  const dots: React.ReactNode[] = [];
  for (let z = Math.ceil((camZ + 0.8) / 0.55) * 0.55; z < camZ + 30 && z < padZ(n - 1); z += 0.55) {
    const near = Math.min(...Array.from({ length: n }, (_, i) => Math.abs(z - padZ(i))));
    if (near < R + 0.25) continue;
    const p = proj(pathX(z), 0, z);
    const rx = (F * 0.07) / p.dz;
    dots.push(<ellipse key={z.toFixed(2)} cx={p.x} cy={p.y} rx={rx} ry={rx * (H / p.dz)} fill={C.outline} opacity={0.28 * fog(p.dz)} />);
  }

  // pads, far to near
  const pads: React.ReactNode[] = [];
  const labels: React.ReactNode[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const z = padZ(i);
    const dz = z - camZ;
    if (dz < 1.3 || dz > 30) continue;
    const t = f - stomps[i];
    const isDay = i === n - 1;
    const kind: Kind = isDay ? 'day' : i === 0 ? 'current' : i % 3 === 0 ? 'flag' : 'locked';
    const look = LOOK[t >= 3 && !isDay ? 'done' : kind];
    const r = isDay ? R * 1.35 : R;
    const tall = TALL * (1 - press(t)) * (isDay ? 1.2 : 1);
    const x = pathX(z);
    const base = proj(x, 0, z);
    const top = proj(x, tall, z);
    const rx = (F * r) / dz;
    const ry = rx * (eye / dz) * 1.0;
    const sw = Math.max(1.5, rx * 0.045);
    const a = fog(dz);
    const glow = t >= 0 ? Math.max(0, 1 - t / 26) : 0;
    const ring = t >= 0 ? Math.min(1, t / 22) : 0;
    const iconW = rx * 0.95;
    pads.push(
      <g key={i} opacity={a}>
        {/* hard shadow, like the site's offset shadow */}
        <ellipse cx={base.x + rx * 0.09} cy={base.y + ry * 0.2} rx={rx} ry={ry} fill={C.outline} />
        {/* light ring on the floor once stamped */}
        {t >= 0 && ring < 1 && <ellipse cx={base.x} cy={base.y} rx={rx * (1 + ring * 0.9)} ry={ry * (1 + ring * 0.9)} fill="none" stroke={C.amber} strokeWidth={sw * 2.6 * (1 - ring)} opacity={1 - ring} />}
        <path d={`M${base.x - rx} ${top.y} L${base.x - rx} ${base.y} A${rx} ${ry} 0 0 0 ${base.x + rx} ${base.y} L${base.x + rx} ${top.y} Z`} fill={look.side} stroke={C.outline} strokeWidth={sw} />
        <ellipse cx={top.x} cy={top.y} rx={rx} ry={ry} fill={look.top} stroke={C.outline} strokeWidth={sw} />
        {kind === 'current' && t < 0 && <ellipse cx={top.x} cy={top.y} rx={rx * 1.22} ry={ry * 1.22} fill="none" stroke={C.accent} strokeOpacity={0.35} strokeWidth={sw * 2.2} />}
        <g transform={`translate(${top.x} ${top.y}) scale(1 ${ry / rx}) translate(${-iconW / 2} ${-iconW / 2})`}>
          <svg width={iconW} height={iconW} viewBox="0 0 24 24" fill="none" stroke={look.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" overflow="visible">
            <g transform="translate(5.4 5.4) scale(0.55)">{ICON[look.icon]}</g>
          </svg>
        </g>
        {/* the light that says "done": a glow on the top and a soft column rising from it */}
        {glow > 0 && (
          <>
            <ellipse cx={top.x} cy={top.y} rx={rx * 1.05} ry={ry * 1.05} fill="#fff" opacity={glow * 0.55} />
            <rect x={top.x - rx * 0.8} y={top.y - rx * 2.4} width={rx * 1.6} height={rx * 2.4} fill="url(#beam)" opacity={glow} />
          </>
        )}
      </g>,
    );
    if (isDay || (i === 0 && t < 0)) {
      const s = Math.max(0.45, Math.min(1.3, (isDay ? 16 : 5) / dz));
      labels.push(
        <div
          key={i}
          style={{
            position: 'absolute',
            left: top.x,
            top: top.y - rx * 0.9,
            transform: `translate(-50%, -100%) scale(${s})`,
            transformOrigin: '50% 100%',
            opacity: a,
            background: '#fff',
            border: `4px solid ${C.outline}`,
            boxShadow: shadow(6),
            borderRadius: 18,
            padding: '8px 18px',
            fontFamily: FONT_DISPLAY,
            fontWeight: 700,
            fontSize: 30,
            color: isDay ? C.ink : C.accent,
            letterSpacing: isDay ? 0 : '0.06em',
            whiteSpace: 'nowrap',
          }}
        >
          {isDay ? 'Interview day' : 'START'}
        </div>,
      );
    }
  }

  return (
    <div style={{ position: 'absolute', inset: 0, opacity }}>
      <svg width={W} height={1080} viewBox={`0 0 ${W} 1080`} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={C.selection} />
            <stop offset="1" stopColor={C.ground} />
          </linearGradient>
          <linearGradient id="beam" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor={C.amber} stopOpacity={0.75} />
            <stop offset="1" stopColor={C.amber} stopOpacity={0} />
          </linearGradient>
        </defs>
        <rect x={0} y={0} width={W} height={HORIZON + 4} fill="url(#sky)" />
        <rect x={0} y={HORIZON} width={W} height={1080 - HORIZON} fill={C.ground} />
        {lines}
        {dots}
        {pads}
      </svg>
      {labels}
    </div>
  );
}
