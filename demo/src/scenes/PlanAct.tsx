// Act 3 (6 bars): set the date (cursor on the real form) → the path scrolls to interview day → the daily check-in →
// flash → the offer. Runs over the build of the breakdown (beats 0–16); the flash hits on the drop (beat 16).
// Every cursor click lands on a beat. Timings in beats (b(n)).
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { Celebrate, OfferPhone } from '../art';
import { BrowserFrame, Chip, Icon, usePop } from '../components';
import { b, FPB } from '../beat';
import { kf, prog } from '../motion';
import { clickAt, RECS, Rec, RecName } from '../recs';
import { C } from '../theme';
import sizes from '../../public/shots/sizes.json';
import { Caption, frameH } from './RoomAct';
import { Wipe } from './Wipe';

const HOME_H = Math.round(((sizes as Record<string, number[]>)['practice-home-full']?.[1] ?? 4658) / 2);

/** Centre (CSS px) of a recording's clicks, used as the zoom target. */
function clickCentre(name: RecName, labels?: string[]) {
  const cs = RECS[name].clicks.filter((c) => !labels || labels.includes(c.label ?? ''));
  if (!cs.length) return { x: 720, y: 450 };
  return { x: cs.reduce((s, c) => s + c.x, 0) / cs.length, y: cs.reduce((s, c) => s + c.y, 0) / cs.length };
}

function Screen({
  w,
  y,
  url,
  zoom = 1,
  origin = { x: 720, y: 450 },
  tilt = 0,
  spin = 0,
  children,
}: {
  w: number;
  y: number;
  url: string;
  zoom?: number;
  origin?: { x: number; y: number };
  tilt?: number;
  spin?: number;
  children: React.ReactNode;
}) {
  return (
    <div style={{ position: 'absolute', inset: 0, perspective: 2400 }}>
      <div style={{ position: 'absolute', left: 960 - w / 2, top: y, transform: `rotateX(${tilt}deg) rotateY(${spin}deg)`, transformOrigin: '50% 50%' }}>
        <BrowserFrame width={w} url={url}>
          <div style={{ position: 'absolute', inset: 0, transform: `scale(${zoom})`, transformOrigin: `${(origin.x / 1440) * 100}% ${(origin.y / 900) * 100}%` }}>{children}</div>
        </BrowserFrame>
      </div>
    </div>
  );
}

/* Confetti that bursts out of the centre between the person and the phone, never into the caption at the top. */
const CX = 960;
const CY = 560;
const BURST = Array.from({ length: 30 }, (_, i) => {
  const rnd = (k: number) => {
    const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const a = (i / 30) * Math.PI * 2 + (rnd(1) - 0.5) * 0.35;
  const dx = Math.cos(a);
  const dy = Math.sin(a) * 0.72;
  let d = 380 + rnd(2) * 560;
  if (CY + dy * d < 230) d = (230 + rnd(3) * 50 - CY) / dy; // stays below the caption
  if (CY + dy * d > 1040) d = (1040 - CY) / dy;
  if (CX + dx * d > 1870) d = (1870 - CX) / dx;
  if (CX + dx * d < 50) d = (50 - CX) / dx;
  return {
    dx,
    dy,
    d,
    c: [C.pink, C.amber, C.mint, C.accent][i % 4],
    s: 30 + rnd(4) * 26,
    shape: (['circle', 'square', 'pill'] as const)[i % 3],
    spin: (rnd(5) - 0.5) * 720,
    delay: rnd(6) * 4,
  };
});

function Burst({ f }: { f: number }) {
  if (f < 0) return null;
  const wave = Math.min(1, f / 18);
  return (
    <>
      {wave < 1 && (
        <div style={{ position: 'absolute', left: CX - 640 * wave, top: CY - 640 * wave * 0.72, width: 1280 * wave, height: 1280 * wave * 0.72, borderRadius: '50%', border: `10px solid ${C.amber}`, opacity: 1 - wave }} />
      )}
      {BURST.map((p, i) => {
        const t = Math.max(0, f - p.delay);
        const k = 1 - Math.pow(1 - Math.min(1, t / 24), 3);
        const settle = Math.min(1, t / 24);
        const x = CX + p.dx * p.d * k + Math.sin((t + i * 9) / 14) * 6 * settle;
        const y = CY + p.dy * p.d * k + Math.max(0, t - 24) * 0.45;
        const size: React.CSSProperties =
          p.shape === 'circle' ? { width: p.s, height: p.s, borderRadius: p.s } : p.shape === 'square' ? { width: p.s, height: p.s, borderRadius: p.s * 0.22 } : { width: p.s * 1.8, height: p.s * 0.8, borderRadius: p.s };
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              ...size,
              background: p.c,
              border: `4px solid ${C.outline}`,
              transform: `translate(-50%, -50%) scale(${Math.min(1, t / 5)}) rotate(${p.spin * k + t * 1.2}deg)`,
            }}
          />
        );
      })}
    </>
  );
}

/** Slowly turning rays behind the phone once the offer opens. */
function Rays({ f, open }: { f: number; open: number }) {
  if (open <= 0) return null;
  const n = 14;
  return (
    <svg width={1000} height={1000} viewBox="-500 -500 1000 1000" style={{ position: 'absolute', left: 1225 - 500, top: 550 - 500, opacity: open * 0.85, transform: `scale(${0.6 + open * 0.4}) rotate(${f * 0.35}deg)` }}>
      {Array.from({ length: n }, (_, i) => {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = a0 + Math.PI / n;
        return <path key={i} d={`M0 0 L${Math.cos(a0) * 480} ${Math.sin(a0) * 480} L${Math.cos(a1) * 480} ${Math.sin(a1) * 480} Z`} fill={C.amber} opacity={0.55} />;
      })}
      <circle r={210} fill={C.amber} opacity={0.35} />
    </svg>
  );
}

export function PlanAct() {
  const f = useCurrentFrame();

  /* 1. plan form (0–6.5): the frame turns in from the right, cursor picks the date (beat 3) and saves (4.5) */
  const formIn = prog(f, 0, b(1.5));
  const saveT = clickAt('planform', 'save');
  const formT = kf(f, [[b(1), 0], [b(3), clickAt('planform', 'date')], [b(4.5), saveT], [b(5.5), saveT + 60]], (x) => x); // hold before the redirect's blank page (~90 ms after the click)
  const formOut = prog(f, b(5.5), b(6.5));
  /* 2. the path (5.5–10.5): practice home scrolls to interview day */
  const pathIn = prog(f, b(5.5), b(6.5));
  const scroll = kf(f, [[b(6.5), 0], [b(9.75), Math.max(0, HOME_H - 900)]]);
  /* 3. daily (10–16), checked in on beat 13 */
  const daily = 'daily' as RecName;
  const dc = clickCentre(daily);
  const dailyT = kf(f, [[b(11), 0], [b(13), clickAt(daily, 'checkin')], [b(15), RECS.daily.marks.end ?? 3000]], (x) => x);
  const dailyZoom = kf(f, [[b(11), 1], [b(12.5), 2.1], [b(16), 2.1]]);
  /* 4. flash on the drop (16) → the offer → iris out (22–24) */
  const flash = prog(f, b(15.25), b(16)) - prog(f, b(16.25), b(17.25));
  const phone = usePop(b(17), { damping: 11 });
  const note = prog(f, b(18), b(18) + 16);
  // the notification bumps on beats 19 and 20
  const since = (f - b(19)) / FPB;
  const bump = since >= 0 && since < 2 ? Math.exp(-((since % 1) * FPB) / 5) : 0;
  const person = usePop(b(16.5), { damping: 12 });
  const iris = prog(f, b(22), b(24), (x) => x * x);

  const screenW = 1220;
  const screenY = 160;

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      <Caption f={f} from={b(0.5)} to={b(6)} text="Set your interview date." highlight={['date.']} />
      <Caption f={f} from={b(6)} to={b(10.25)} text="Get a plan, all the way to the day." highlight={['plan,']} size={64} />
      <Caption f={f} from={b(10.25)} to={b(15.5)} text="Every day: check in and practise." highlight={['Every', 'day:']} size={64} />

      {f < b(6.5) + 2 && (
        <div style={{ opacity: 1 - formOut, position: 'absolute', inset: 0, transform: `translateX(${(1 - formIn) * 900 - formOut * 400}px)` }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/plan" spin={(1 - formIn) * -32 + formOut * 20} zoom={kf(f, [[b(1), 1], [b(2.5), 1.25], [b(6), 1.25]])} origin={{ x: 900, y: 420 }}>
            <Rec name="planform" t={formT} cursor />
          </Screen>
        </div>
      )}

      {f >= b(5.5) && f < b(10.75) + 2 && (
        <div style={{ position: 'absolute', inset: 0, opacity: pathIn - prog(f, b(9.75), b(10.75)), transform: `translateX(${(1 - pathIn) * 600}px)` }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/practice" spin={(1 - pathIn) * -26}>
            <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', transform: `translateY(${-scroll * ((screenW - 10) / 1440)}px)` }}>
              <Img src={staticFile('shots/practice-home-full.jpg')} style={{ width: '100%', display: 'block' }} />
            </div>
          </Screen>
        </div>
      )}

      {f >= b(9.75) && f < b(16) + 2 && (
        <div style={{ position: 'absolute', inset: 0, opacity: prog(f, b(9.75), b(10.75)) }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/practice" zoom={dailyZoom} origin={{ x: dc.x, y: dc.y + 120 }} tilt={kf(f, [[b(9.75), 14], [b(11.25), 0]])}>
            <Rec name={daily} t={dailyT} cursor />
          </Screen>
        </div>
      )}
      {f >= b(15.75) && (
        <AbsoluteFill style={{ background: C.selection }}>
          <Rays f={f} open={note} />
          <Burst f={f - b(17)} />
          <div style={{ position: 'absolute', left: 330, top: 300, width: 520, height: 640, transform: `translateY(${(1 - person) * 400}px)` }}>
            <Celebrate lift={prog(f, b(17.25), b(17.25) + 24)} />
          </div>
          <div style={{ position: 'absolute', left: 1060, top: 250, transform: `translateY(${(1 - phone) * 700}px) rotate(${(6 - phone * 2) * (1 - note)}deg) scale(${1 + 0.1 * note})` }}>
            <OfferPhone open={note} pulse={bump} />
          </div>
          <div style={{ position: 'absolute', left: 1430, top: 760, transform: `scale(${prog(f, b(20), b(20) + 12)}) rotate(-6deg)` }}>
            <Chip bg={C.mint} size={36} icon={<Icon name="check" size={36} stroke={3} />}>
              You got the job
            </Chip>
          </div>
        </AbsoluteFill>
      )}
      <Caption f={f} from={b(17.5)} to={b(23.5)} text="Walk in ready. Walk out with the offer." highlight={['ready.', 'offer.']} size={72} />
      {flash > 0 && <AbsoluteFill style={{ background: '#fff', opacity: flash }} />}
      {f >= b(22) && <AbsoluteFill style={{ background: C.accent, clipPath: `circle(${iris * 130}% at 64% 52%)` }} />}

      <Wipe p={1} reveal={prog(f, 0, b(1.5))} />
      <span style={{ display: 'none' }}>{frameH(screenW)}</span>
    </AbsoluteFill>
  );
}
