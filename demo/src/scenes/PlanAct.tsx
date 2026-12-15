// Act 3: set the date (cursor on the real form) → the path scrolls to interview day → the countdown runs
// 28 → 3 days while the daily tasks get checked → the prep list gets ticked → flash → the offer.
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { Celebrate, OfferPhone } from '../art';
import { BrowserFrame, Chip, Confetti, Icon, usePop } from '../components';
import { kf, prog } from '../motion';
import { clickAt, RECS, Rec, RecName } from '../recs';
import { C, FONT_DISPLAY } from '../theme';
import sizes from '../../public/shots/sizes.json';
import { Caption, frameH } from './RoomAct';
import { Wipe } from './Wipe';

export const PLAN_ACT = 750;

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
  const p = prog(f, 0, 70, (x) => 1 - Math.pow(1 - x, 2));
  const n = Math.round(28 - 25 * p);
  const pop = prog(f, -10, 4);
  const shake = f >= 70 && f < 80 ? Math.sin(f * 2.4) * 6 : 0;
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

const CONFETTI = [
  { x: 180, y: 180, c: C.pink, s: 54, shape: 'circle' as const },
  { x: 420, y: 110, c: C.amber, s: 44, shape: 'square' as const, r: 20 },
  { x: 760, y: 170, c: C.mint, s: 40, shape: 'pill' as const, r: -20 },
  { x: 1180, y: 120, c: C.accent, s: 46, shape: 'circle' as const },
  { x: 1520, y: 200, c: C.pink, s: 50, shape: 'square' as const, r: 35 },
  { x: 1740, y: 420, c: C.amber, s: 42, shape: 'pill' as const, r: 60 },
  { x: 120, y: 640, c: C.mint, s: 48, shape: 'square' as const, r: -15 },
  { x: 1690, y: 820, c: C.accent, s: 40, shape: 'square' as const, r: 15 },
  { x: 300, y: 900, c: C.amber, s: 44, shape: 'circle' as const },
  { x: 980, y: 960, c: C.pink, s: 38, shape: 'pill' as const, r: 10 },
];

export function PlanAct() {
  const f = useCurrentFrame();

  /* 1. plan form (0–140): the frame turns in from the right, cursor picks the date and saves */
  const formIn = prog(f, 0, 30);
  const formT = kf(f, [[24, 0], [120, clickAt('planform', 'save') + 150]], (x) => x);
  const formOut = prog(f, 122, 146);
  /* 2. the path (130–260): practice home scrolls to interview day */
  const pathIn = prog(f, 128, 152);
  const scroll = kf(f, [[150, 0], [244, Math.max(0, HOME_H - 900)]]);
  /* 3. countdown + daily (240–440) */
  const daily = 'daily' as RecName;
  const dc = clickCentre(daily);
  const dailyT = kf(f, [[310, 0], [410, RECS.daily.marks.end ?? 3000]], (x) => x);
  const dailyZoom = kf(f, [[296, 1], [330, 2.1], [412, 2.1], [440, 1]]);
  /* 4. prep list (440–580) */
  const prep = 'prep' as RecName;
  const pc = clickCentre(prep);
  const prepT = kf(f, [[452, 0], [566, RECS.prep.marks.end ?? 4000]], (x) => x);
  const prepZoom = kf(f, [[440, 1], [470, 1.7], [580, 1.7]]);
  /* 5. flash → the offer (580–750) */
  const flash = prog(f, 572, 584) - prog(f, 588, 604);
  const phone = usePop(612, { damping: 11 });
  const note = prog(f, 640, 656);
  const person = usePop(600, { damping: 12 });
  const iris = prog(f, 716, 748, (x) => x * x);

  const screenW = 1300;
  const screenY = 200;

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      <Caption f={f} from={14} to={128} text="Set your interview date." highlight={['date.']} />
      <Caption f={f} from={134} to={250} text="Get a plan: week by week, all the way to the day." highlight={['plan:']} size={60} />
      <Caption f={f} from={256} to={440} text="Every day: check in, one session, a one-minute drill." highlight={['Every', 'day:']} size={60} />
      <Caption f={f} from={446} to={576} text="Days before: a prep list. Nothing left to chance." highlight={['prep', 'list.']} size={60} />

      {f < 150 && (
        <div style={{ opacity: 1 - formOut, position: 'absolute', inset: 0, transform: `translateX(${(1 - formIn) * 900 - formOut * 400}px)` }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/plan" spin={(1 - formIn) * -32 + formOut * 20} zoom={kf(f, [[30, 1], [60, 1.25], [118, 1.25]])} origin={{ x: 900, y: 420 }}>
            <Rec name="planform" t={formT} cursor />
          </Screen>
        </div>
      )}

      {f >= 128 && f < 262 && (
        <div style={{ position: 'absolute', inset: 0, opacity: pathIn - prog(f, 246, 262), transform: `translateX(${(1 - pathIn) * 600}px)` }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/practice" spin={(1 - pathIn) * -26}>
            <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', transform: `translateY(${-scroll * ((screenW - 10) / 1440)}px)` }}>
              <Img src={staticFile('shots/practice-home-full.jpg')} style={{ width: '100%', display: 'block' }} />
            </div>
          </Screen>
        </div>
      )}

      {f >= 250 && f < 450 && (
        <div style={{ position: 'absolute', inset: 0, opacity: prog(f, 280, 296) - prog(f, 436, 450) }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/practice" zoom={dailyZoom} origin={{ x: dc.x, y: dc.y + 120 }} tilt={kf(f, [[280, 14], [306, 0]])}>
            <Rec name={daily} t={dailyT} cursor />
          </Screen>
        </div>
      )}
      {f >= 250 && f < 330 && (
        <div style={{ position: 'absolute', top: 400, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: 1 - prog(f, 312, 328), transform: `translateY(${prog(f, 312, 328) * -200}px)` }}>
          <Countdown f={f - 256} />
        </div>
      )}

      {f >= 436 && f < 592 && (
        <div style={{ position: 'absolute', inset: 0, opacity: prog(f, 436, 452), transform: `translateY(${(1 - prog(f, 436, 456)) * 500}px)` }}>
          <Screen w={screenW} y={screenY} url="letsprepit.vercel.app/plan" zoom={prepZoom} origin={{ x: 1440, y: pc.y }} tilt={(1 - prog(f, 436, 460)) * 30}>
            <Rec name={prep} t={prepT} cursor />
          </Screen>
        </div>
      )}

      {f >= 580 && (
        <AbsoluteFill style={{ background: C.selection }}>
          <Confetti delay={604} items={CONFETTI} />
          <div style={{ position: 'absolute', left: 330, top: 300, width: 520, height: 640, transform: `translateY(${(1 - person) * 400}px)` }}>
            <Celebrate lift={prog(f, 616, 640)} />
          </div>
          <div style={{ position: 'absolute', left: 1060, top: 250, transform: `translateY(${(1 - phone) * 700}px) rotate(${6 - phone * 2}deg)` }}>
            <OfferPhone open={note} />
          </div>
          <div style={{ position: 'absolute', left: 1430, top: 760, transform: `scale(${prog(f, 664, 676)}) rotate(-6deg)` }}>
            <Chip bg={C.mint} size={36} icon={<Icon name="check" size={36} stroke={3} />}>
              You got the job
            </Chip>
          </div>
        </AbsoluteFill>
      )}
      <Caption f={f} from={622} to={720} text="Walk in ready. Walk out with the offer." highlight={['ready.', 'offer.']} size={72} />
      {flash > 0 && <AbsoluteFill style={{ background: '#fff', opacity: flash }} />}
      {f >= 716 && <AbsoluteFill style={{ background: C.accent, clipPath: `circle(${iris * 130}% at 64% 52%)` }} />}

      <Wipe p={1} reveal={prog(f, 0, 22)} />
      <span style={{ display: 'none' }}>{frameH(screenW)}</span>
    </AbsoluteFill>
  );
}
