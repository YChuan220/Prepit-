// Act 2b: the room shrinks into a 3D carousel of the three formats, each playing its own recording; the group card
// flips over into the result page, which scrolls from the scores down to the one thing to work on next.
// Six bars; each turn of the carousel arrives on a beat. Timings in beats (b(n)).
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { BrowserFrame } from '../components';
import { b } from '../beat';
import { kf, prog } from '../motion';
import { mark, Rec, RecName } from '../recs';
import { C } from '../theme';
import { Caption, contentH } from './RoomAct';
import { Wipe } from './Wipe';
import boxes from '../../public/shots/boxes.json';

const CARDS: { rec: RecName; label: string; color: string; url: string }[] = [
  { rec: 'oneonone', label: '1-on-1', color: C.mint, url: 'letsprepit.vercel.app/room' },
  { rec: 'panel', label: 'Panel · three interviewers', color: C.amber, url: 'letsprepit.vercel.app/room?format=panel' },
  { rec: 'group', label: 'Group · other candidates jump in', color: C.pink, url: 'letsprepit.vercel.app/room?format=group' },
];

/** Recording time shown on card i at frame f. */
function recTime(i: number, f: number) {
  if (i === 0) {
    const base = Math.min(mark('oneonone', 'end') - 200, mark('oneonone', 'eyesOn') + 5000); // where RoomAct leaves it
    return base + Math.max(0, f) * 33;
  }
  if (i === 1) {
    // from the question to the first answer
    const a = mark('panel', 'answer0') || 7000;
    return kf(f, [[b(2), a - 3500], [b(9), a + 1500]], (x) => x);
  }
  // group: the user hesitates, someone else cuts in
  const h = mark('group', 'hesitate') || 20000;
  return kf(f, [[b(6), h + 2000], [b(14), h + 9000]], (x) => x);
}

const REVIEW_W = 1440;
// CSS px boxes on the review page (from capture: shots/boxes.json).
const BOX = boxes as Record<string, { x: number; y: number; w: number; h: number }>;

export function Formats() {
  const f = useCurrentFrame();
  /* the one-on-one frame shrinks into the carousel */
  const into = prog(f, 0, b(2));
  const theta = kf(f, [[0, 0], [b(4), 0], [b(5.5), -120], [b(8.5), -120], [b(10), -240]]);
  const R = 880;
  const W0 = 1240; // the room frame as RoomAct leaves it
  const W1 = 940;
  const cardW = W0 + (W1 - W0) * into;
  /* flip + grow into the review */
  const flip = prog(f, b(14), b(14) + 26);
  const grow = prog(f, b(15), b(17));
  const ringOut = prog(f, b(13.5), b(14.75));

  const reviewW = W1 + (1240 - W1) * grow;
  const ch = contentH(reviewW);
  const scale = (reviewW - 10) / REVIEW_W;
  const scroll = 0; // (the scroll down to "work on next" was cut for the 48 s version)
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
      <Caption f={f} from={b(1)} to={b(5)} text="1-on-1: just you and the interviewer." highlight={['1-on-1:']} size={60} />
      <Caption f={f} from={b(5.5)} to={b(9.5)} text="Panel: three interviewers, three reactions." highlight={['Panel:']} size={60} />
      <Caption f={f} from={b(10)} to={b(14.25)} text="Group: other candidates jump in." highlight={['Group:']} size={60} />
      <Caption f={f} from={b(16)} to={b(22.5)} text="After every session: your eyes and hands, scored." highlight={['scored.']} size={60} />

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
          const top = 150 + (240 - 150) * into + (150 - 240) * g;
          const angle = Math.max(-50, Math.min(50, -off * 42)) + (isGroup ? flip * 180 : 0);
          const showBack = isGroup && flip >= 0.5;
          const visibleAngle = showBack ? angle - 180 : angle;
          const fade = i === 2 ? 1 : 1 - ringOut;
          // as the carousel lands on the panel and the group cards, that card zooms up toward you, then settles back
          const focus =
            i === 1
              ? kf(f, [[b(5), 0], [b(6.25), 1], [b(8), 1], [b(9), 0]])
              : i === 2
                ? kf(f, [[b(10), 0], [b(11.25), 1], [b(12.75), 1], [b(13.75), 0]])
                : 0;
          return (
            <div
              key={c.rec}
              style={{
                position: 'absolute',
                left: 960 - w / 2,
                top,
                transform: `scale(${1 + 0.3 * focus}) translateX(${x * (1 - g)}px) translateZ(${z * (1 - g)}px) rotateY(${visibleAngle}deg)`,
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
                    {ring('scores', b(16.5), b(22.5))}
                  </div>
                )}
              </BrowserFrame>
            </div>
          );
        })}
      </div>
      <Wipe p={prog(f, b(22.75), b(24))} />
      <span style={{ display: 'none' }}>{ch}</span>
    </AbsoluteFill>
  );
}
