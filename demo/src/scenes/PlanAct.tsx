// Act 3: set the date (cursor on the real form) → the path scrolls to interview day → the countdown runs
// 28 → 3 days while the daily tasks get checked → the prep list gets ticked → flash → the offer.
// Runs over the quiet breakdown (beats 0–32); the prep list is ticked on beats 26–29 as the music builds, and the
// flash hits on the drop (beat 32). Every cursor click lands on a beat. Timings in beats (b(n)).
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { Celebrate, OfferPhone } from '../art';
import { BrowserFrame, Chip, Icon, usePop } from '../components';
import { b, FPB } from '../beat';
import { kf, prog } from '../motion';
import { clickAt, RECS, Rec, RecName } from '../recs';
import { C, FONT_DISPLAY } from '../theme';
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

function Countdown({ f }: { f: number }) {
  // counts down over three beats, lands on 3 with a shake
  const p = prog(f, 0, b(3), (x) => 1 - Math.pow(1 - x, 2));
  const n = Math.round(28 - 25 * p);
  const pop = prog(f, -10, 4);
  const shake = f >= b(3) && f < b(3) + 10 ? Math.sin(f * 2.4) * 6 : 0;
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 28,
        padding: '26px 48px',
        borderRadius: 999,
        background: C.amber,
        border: `7px solid ${C.outline}`,
        boxShadow: `12px 12px 0 0 ${C.outline}`,
        transform: `scale(${0.6 + pop * 0.4}) rotate(${shake * 0.3}deg)`,
        opacity: pop,
      }}
    >
      <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 150, lineHeight: 1, color: C.ink, minWidth: 180, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{n}</span>
      <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 64, color: C.ink, lineHeight: 1.05 }}>
        days to your
        <br />
        interview
      </span>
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

  /* 1. plan form (beats 0–9.5): the frame turns in from the right, cursor picks the date (beat 4) and saves (beat 6) */
  const formIn = prog(f, 0, b(2));
  const saveT = clickAt('planform', 'save');
  const formT = kf(f, [[b(2), 0], [b(4), clickAt('planform', 'date')], [b(6), saveT], [b(8), saveT + 60]], (x) => x); // hold before the redirect's blank page (~90 ms after the click)
  const formOut = prog(f, b(8), b(9.5));
  /* 2. the path (8–16.5): practice home scrolls to interview day */
  const pathIn = prog(f, b(8), b(9.5));
  const scroll = kf(f, [[b(10), 0], [b(15.5), Math.max(0, HOME_H - 900)]]);
  /* 3. countdown (from 16) + daily (17–25), checked in on beat 21 */
  const daily = 'daily' as RecName;
  const dc = clickCentre(daily);
  const dailyT = kf(f, [[b(19), 0], [b(21), clickAt(daily, 'checkin')], [b(23.5), RECS.daily.marks.end ?? 3000]], (x) => x);
  const dailyZoom = kf(f, [[b(18.5), 1], [b(20.5), 2.1], [b(23.5), 2.1], [b(25), 1]]);
  /* 4. prep list (24–32), one tick a beat on 26–29 */
  const prep = 'prep' as RecName;
  const pc = clickCentre(prep);
  const ticks = [0, 1, 2, 3].map((i) => [b(26 + i), clickAt(prep, `prep${i}`)] as [number, number]);
  const prepT = kf(f, [[b(24.5), 0], ...ticks, [b(31), ticks[3][1] + 240]], (x) => x);
  const prepZoom = kf(f, [[b(24), 1], [b(26), 1.7], [b(32), 1.7]]);
  /* 5. flash on the drop (32) → the offer → iris out (42–44) */
  const flash = prog(f, b(31.25), b(32)) - prog(f, b(32.25), b(33.25));
  const phone = usePop(b(33), { damping: 11 });
  const note = prog(f, b(34), b(34) + 16);
  // the notification bumps on beats 35 and 36
  const since = (f - b(35)) / FPB;
  const bump = since >= 0 && since < 2 ? Math.exp(-((since % 1) * FPB) / 5) : 0;
  const person = usePop(b(32.5), { damping: 12 });
  const iris = prog(f, b(42), b(44), (x) => x * x);

  const screenW = 1220;
  const screenY = 160;

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      <Caption f={f} from={b(1)} to={b(8.5)} text="Set your interview date." highlight={['date.']} />
      <Caption f={f} from={b(9)} to={b(16)} text="Get a plan: week by week, all the way to the day." highlight={['plan:']} size={60} />
      <Caption f={f} from={b(16.5)} to={b(24)} text="Every day: check in, one session, a one-minute drill." highlight={['Every', 'day:']} size={60} />
      <Caption f={f} from={b(24.5)} to={b(31.75)} text="Days before: a prep list. Nothing left to chance." highlight={['prep', 'list.']} size={60} />

      {f < b(9.5) + 2 && (
        <div style={{ opacity: 1 - formOut, position: 'absolute', inset: 0, transform: `translateX(${(1 - formIn) * 900 - formOut * 400}px)` }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/plan" spin={(1 - formIn) * -32 + formOut * 20} zoom={kf(f, [[b(2), 1], [b(3.5), 1.25], [b(8), 1.25]])} origin={{ x: 900, y: 420 }}>
            <Rec name="planform" t={formT} cursor />
          </Screen>
        </div>
      )}

      {f >= b(8) && f < b(16.5) + 2 && (
        <div style={{ position: 'absolute', inset: 0, opacity: pathIn - prog(f, b(15.5), b(16.5)), transform: `translateX(${(1 - pathIn) * 600}px)` }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/practice" spin={(1 - pathIn) * -26}>
            <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', transform: `translateY(${-scroll * ((screenW - 10) / 1440)}px)` }}>
              <Img src={staticFile('shots/practice-home-full.jpg')} style={{ width: '100%', display: 'block' }} />
            </div>
          </Screen>
        </div>
      )}

      {f >= b(17) && f < b(25) + 2 && (
        <div style={{ position: 'absolute', inset: 0, opacity: prog(f, b(17.5), b(18.5)) - prog(f, b(24), b(25)) }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/practice" zoom={dailyZoom} origin={{ x: dc.x, y: dc.y + 120 }} tilt={kf(f, [[b(17.5), 14], [b(19.25), 0]])}>
            <Rec name={daily} t={dailyT} cursor />
          </Screen>
        </div>
      )}
      {f >= b(16) - 10 && f < b(21) + 2 && (
        <div style={{ position: 'absolute', top: 400, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: 1 - prog(f, b(20), b(21)), transform: `translateY(${prog(f, b(20), b(21)) * -200}px)` }}>
          <Countdown f={f - b(16)} />
        </div>
      )}

      {f >= b(24) && f < b(32.75) && (
        <div style={{ position: 'absolute', inset: 0, opacity: prog(f, b(24), b(25)), transform: `translateY(${(1 - prog(f, b(24), b(25.5))) * 500}px)` }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/plan" zoom={prepZoom} origin={{ x: 1440, y: pc.y }} tilt={(1 - prog(f, b(24), b(25.5))) * 30}>
            <Rec name={prep} t={prepT} cursor />
          </Screen>
        </div>
      )}

      {f >= b(31.75) && (
        <AbsoluteFill style={{ background: C.selection }}>
          <Rays f={f} open={note} />
          <Burst f={f - b(33)} />
          <div style={{ position: 'absolute', left: 330, top: 300, width: 520, height: 640, transform: `translateY(${(1 - person) * 400}px)` }}>
            <Celebrate lift={prog(f, b(33.25), b(33.25) + 24)} />
          </div>
          <div style={{ position: 'absolute', left: 1060, top: 250, transform: `translateY(${(1 - phone) * 700}px) rotate(${(6 - phone * 2) * (1 - note)}deg) scale(${1 + 0.1 * note})` }}>
            <OfferPhone open={note} pulse={bump} />
          </div>
          <div style={{ position: 'absolute', left: 1430, top: 760, transform: `scale(${prog(f, b(36), b(36) + 12)}) rotate(-6deg)` }}>
            <Chip bg={C.mint} size={36} icon={<Icon name="check" size={36} stroke={3} />}>
              You got the job
            </Chip>
          </div>
        </AbsoluteFill>
      )}
      <Caption f={f} from={b(34)} to={b(41.5)} text="Walk in ready. Walk out with the offer." highlight={['ready.', 'offer.']} size={72} />
      {flash > 0 && <AbsoluteFill style={{ background: '#fff', opacity: flash }} />}
      {f >= b(42) && <AbsoluteFill style={{ background: C.accent, clipPath: `circle(${iris * 130}% at 64% 52%)` }} />}

      <Wipe p={1} reveal={prog(f, 0, b(1.5))} />
      <span style={{ display: 'none' }}>{frameH(screenW)}</span>
    </AbsoluteFill>
  );
}
