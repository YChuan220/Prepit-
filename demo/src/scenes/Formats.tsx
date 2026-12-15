// Act 2b: the room shrinks into a 3D carousel of the three formats, each playing its own recording; the group card
// flips over into the result page, which scrolls from the scores down to the one thing to work on next.
// Seven bars; each turn of the carousel arrives on a downbeat. Timings in beats (b(n)).
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { BrowserFrame, Chip, Icon } from '../components';
import { b } from '../beat';
import { kf, prog } from '../motion';
import { mark, Rec, RecName } from '../recs';
import { C } from '../theme';
import { Caption, contentH } from './RoomAct';
import { Wipe } from './Wipe';
import reviewSize from '../../public/shots/sizes.json';
import boxes from '../../public/shots/boxes.json';

const CARDS: { rec: RecName; label: string; color: string; url: string }[] = [
  { rec: 'oneonone', label: '1-on-1', color: C.mint, url: 'letsprepit.vercel.app/room' },
  { rec: 'panel', label: 'Panel · three interviewers', color: C.amber, url: 'letsprepit.vercel.app/room?format=panel' },
  { rec: 'group', label: 'Group · other candidates jump in', color: C.pink, url: 'letsprepit.vercel.app/room?format=group' },
];

/** Recording time shown on card i at frame f. */
function recTime(i: number, f: number) {
  if (i === 0) {
    const base = Math.min(mark('oneonone', 'end') - 200, mark('oneonone', 'eyesOn') + 7600);
    return base + Math.max(0, f) * 33;
  }
  if (i === 1) {
    // from the question to the first answer
    const a = mark('panel', 'answer0') || 7000;
    return kf(f, [[b(4), a - 4200], [b(13), a + 2000]], (x) => x);
  }
  // group: the user hesitates, someone else cuts in
  const h = mark('group', 'hesitate') || 20000;
  return kf(f, [[b(10), h + 1500], [b(19.5), h + 9500]], (x) => x);
}

const REVIEW_W = 1440;
const REVIEW_H = Math.round((reviewSize as Record<string, number[]>)['review-full'][1] / 2);
// CSS px boxes on the review page (from capture: shots/boxes.json).
const BOX = boxes as Record<string, { x: number; y: number; w: number; h: number }>;

export function Formats() {
  const f = useCurrentFrame();
  /* the one-on-one frame shrinks into the carousel */
  const into = prog(f, 0, b(2.25));
  const theta = kf(f, [[0, 0], [b(6.25), 0], [b(8), -120], [b(12.25), -120], [b(14), -240]]);
  const R = 880;
  const W0 = 1340;
  const W1 = 940;
  const cardW = W0 + (W1 - W0) * into;
  /* flip + grow into the review */
  const flip = prog(f, b(19), b(19) + 26);
  const grow = prog(f, b(20), b(22));
  const ringOut = prog(f, b(18.5), b(19.75));
  const front = theta > -60 ? 0 : theta > -180 ? 1 : 2;

  const reviewW = W1 + (1340 - W1) * grow;
  const ch = contentH(reviewW);
  const scale = (reviewW - 10) / REVIEW_W;
  const scroll = kf(f, [[b(22), 0], [b(24), 0], [b(25.5), Math.min(REVIEW_H - 900, BOX.work ? BOX.work.y - 300 : 1700)]]);
  const ring = (name: string, a: number, b: number) => {
    const bx = BOX[name];
    if (!bx) return null;
    const p = prog(f, a, a + 10) - prog(f, b - 6, b);
    if (p <= 0) return null;
    return (
      <div
        style={{
          position: 'absolute',
          left: (bx.x - 10) * scale,
          top: (bx.y - 10 - scroll) * scale,
          width: (bx.w + 20) * scale,
          height: (bx.h + 20) * scale,
          borderRadius: 26,
          border: `7px solid ${C.accent}`,
          boxShadow: `0 0 0 ${9999}px rgba(37,43,58,${0.35 * p})`,
          opacity: p,
          transform: `scale(${1.06 - p * 0.06})`,
        }}
      />
    );
  };

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      <Caption f={f} from={b(2)} to={b(6.75)} text="1-on-1: just you and the interviewer." highlight={['1-on-1:']} size={60} />
      <Caption f={f} from={b(8)} to={b(12.75)} text="Panel: three interviewers, three reactions." highlight={['Panel:']} size={60} />
      <Caption f={f} from={b(14)} to={b(19.25)} text="Group: other candidates jump in." highlight={['Group:']} size={60} />
      <Caption f={f} from={b(21)} to={b(24.5)} text="Every session: your eyes and hands, scored." highlight={['scored.']} size={60} />
      <Caption f={f} from={b(24.5)} to={b(28) + 6} text="…and the one thing to work on next." highlight={['one', 'thing']} size={60} />

      {/* carousel */}
      <div style={{ position: 'absolute', inset: 0, perspective: 2600, perspectiveOrigin: '50% 45%' }}>
        {CARDS.map((c, i) => {
          if (i !== 2 && ringOut >= 1) return null;
          if (i !== 0 && into <= 0) return null;
          // cover-flow: the card in front faces you, the others turn away to the sides (never past 50°)
          const pos = -theta / 120;
          const off = (i - pos) * (i === 0 ? 1 : into);
          const x = off * R * 0.8;
          const z = -Math.min(1.4, Math.abs(off)) * 420;
          const isGroup = i === 2;
          const g = isGroup ? grow : 0;
          const w = isGroup ? cardW + (reviewW - cardW) * g : cardW;
          const top = 160 + (300 - 160) * into + (160 - 300) * g;
          const angle = Math.max(-50, Math.min(50, -off * 42)) + (isGroup ? flip * 180 : 0);
          const showBack = isGroup && flip >= 0.5;
          const visibleAngle = showBack ? angle - 180 : angle;
          const fade = i === 2 ? 1 : 1 - ringOut;
          // as the carousel lands on the panel and the group cards, that card zooms up toward you, then settles back
          const focus =
            i === 1
              ? kf(f, [[b(7.5), 0], [b(9), 1], [b(11.5), 1], [b(12.5), 0]])
              : i === 2
                ? kf(f, [[b(13.5), 0], [b(15), 1], [b(17.75), 1], [b(18.75), 0]])
                : 0;
          return (
            <div
              key={c.rec}
              style={{
                position: 'absolute',
                left: 960 - w / 2,
                top,
                transform: `translateY(${-50 * focus}px) scale(${1 + 0.42 * focus}) translateX(${x * (1 - g)}px) translateZ(${z * (1 - g)}px) rotateY(${visibleAngle}deg)`,
                opacity: fade,
                zIndex: Math.round(1000 + z),
              }}
            >
              <BrowserFrame width={w} url={showBack ? 'letsprepit.vercel.app/review' : c.url}>
                {showBack ? (
                  <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', transform: `translateY(${-scroll * ((w - 10) / REVIEW_W)}px)` }}>
                    <Img src={staticFile('shots/review-full.jpg')} style={{ width: '100%', display: 'block' }} />
                  </div>
                ) : (
                  <Rec name={c.rec} t={recTime(i, f)} />
                )}
                {showBack && (
                  <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
                    {ring('scores', b(21.5), b(24))}
                    {ring('work', b(25.5), b(28) + 6)}
                  </div>
                )}
              </BrowserFrame>
              {!showBack && (
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: -86, display: 'flex', justifyContent: 'center', opacity: i === front && into > 0.9 ? prog(f, b(2), b(2) + 10) * (1 - ringOut) * (1 - focus) : 0 }}>
                  <Chip bg={c.color} size={34} icon={<Icon name={i === 0 ? 'target' : i === 1 ? 'eye' : 'zap'} size={34} />}>
                    {c.label}
                  </Chip>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Wipe p={prog(f, b(26.75), b(28))} />
      <span style={{ display: 'none' }}>{ch}</span>
    </AbsoluteFill>
  );
}
