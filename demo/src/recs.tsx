// Screencasts captured by capture/capture.mjs, played back by time, with a cursor redrawn from the recorded clicks.
import React from 'react';
import { Img, staticFile } from 'remotion';
import { C } from './theme';
import oneonone from '../public/rec/oneonone/rec.json';
import group from '../public/rec/group/rec.json';
import panel from '../public/rec/panel/rec.json';
import planform from '../public/rec/planform/rec.json';
import daily from '../public/rec/daily/rec.json';
import prep from '../public/rec/prep/rec.json';

type RecData = { frames: { n: number; t: number }[]; marks: Record<string, number>; clicks: { t: number; x: number; y: number; label?: string }[] };
export const RECS = { oneonone, group, panel, planform, daily, prep } as unknown as Record<RecName, RecData>;
export type RecName = 'oneonone' | 'group' | 'panel' | 'planform' | 'daily' | 'prep';

export const mark = (name: RecName, k: string) => RECS[name].marks[k] ?? 0;
export const clickAt = (name: RecName, label: string) => RECS[name].clicks.find((c) => c.label === label)?.t ?? 0;

function frameAt(name: RecName, t: number) {
  const F = RECS[name].frames;
  let lo = 0;
  let hi = F.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (F[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return F[lo].n;
}

/** One frame of a recording at `t` ms, filling its box (1440×900 page). */
export function Rec({ name, t, cursor = false, style }: { name: RecName; t: number; cursor?: boolean; style?: React.CSSProperties }) {
  const n = frameAt(name, t);
  return (
    <div style={{ position: 'absolute', inset: 0, ...style }}>
      <Img src={staticFile(`rec/${name}/${String(n).padStart(4, '0')}.jpg`)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      {cursor && <Cursor name={name} t={t} />}
    </div>
  );
}

const W = 1440;
const H = 900;
const MOVE = 650; // ms the cursor travels before a click

/** A cursor that glides to each recorded click and taps it. Coordinates are page CSS px. */
export function Cursor({ name, t }: { name: RecName; t: number }) {
  const clicks = RECS[name].clicks;
  if (!clicks.length) return null;
  const first = clicks[0];
  let x = first.x + 220;
  let y = first.y + 160;
  let press = 0;
  let ripple = -1;
  for (const c of clicks) {
    const a = c.t - MOVE;
    if (t >= c.t) {
      x = c.x;
      y = c.y;
      const since = t - c.t;
      if (since < 220) press = 1 - since / 220;
      if (since < 520) ripple = since / 520;
      continue;
    }
    if (t > a) {
      const p = (t - a) / MOVE;
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      x = x + (c.x - x) * e;
      y = y + (c.y - y) * e;
      if (t > c.t - 120) press = (t - (c.t - 120)) / 120;
    }
    break;
  }
  return (
    <div style={{ position: 'absolute', left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, pointerEvents: 'none' }}>
      {ripple >= 0 && (
        <div
          style={{
            position: 'absolute',
            left: -40 * (0.4 + ripple),
            top: -40 * (0.4 + ripple),
            width: 80 * (0.4 + ripple),
            height: 80 * (0.4 + ripple),
            borderRadius: '50%',
            border: `5px solid ${C.accent}`,
            opacity: 1 - ripple,
          }}
        />
      )}
      <svg width={40} height={46} viewBox="0 0 20 23" style={{ transform: `scale(${1 - press * 0.15})`, transformOrigin: '2px 2px', filter: 'drop-shadow(3px 4px 0 rgba(37,43,58,.35))' }}>
        <path d="M2 2 L2 18 L6.5 14 L9.5 21 L12.5 19.8 L9.6 13 L15.5 13 Z" fill="#fff" stroke={C.outline} strokeWidth={1.6} strokeLinejoin="round" />
      </svg>
    </div>
  );
}
