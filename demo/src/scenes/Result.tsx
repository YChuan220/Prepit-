// Act 2, end (2 bars): the room frame flips over into the real result page and the scores get ringed, then the
// three-band wipe hands over to the plan. Timings in beats (b(n)).
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { BrowserFrame } from '../components';
import { b } from '../beat';
import { prog } from '../motion';
import { mark, Rec } from '../recs';
import { C } from '../theme';
import { Caption } from './RoomAct';
import { Wipe } from './Wipe';
import boxes from '../../public/shots/boxes.json';

const REVIEW_W = 1440;
const BOX = boxes as Record<string, { x: number; y: number; w: number; h: number }>;
const W = 1240; // the room frame as RoomAct leaves it
const TOP = 150;

export function Result() {
  const f = useCurrentFrame();
  const flip = prog(f, b(0.25), b(0.25) + 22, (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2));
  const showBack = flip >= 0.5;
  const angle = flip * 180 - (showBack ? 180 : 0);
  const scale = (W - 10) / REVIEW_W;
  const endT = Math.min(mark('oneonone', 'end') - 200, mark('oneonone', 'eyesOn') + 5000);

  const ring = (name: string, a: number, z: number) => {
    const bx = BOX[name];
    if (!bx) return null;
    const p = prog(f, a, a + 10) - prog(f, z - 6, z);
    if (p <= 0) return null;
    return (
      <div
        style={{
          position: 'absolute',
          left: (bx.x - 10) * scale,
          top: (bx.y - 10) * scale,
          width: (bx.w + 20) * scale,
          height: (bx.h + 20) * scale,
          borderRadius: 26,
          border: `7px solid ${C.accent}`,
          boxShadow: `0 0 0 9999px rgba(37,43,58,${0.35 * p})`,
          opacity: p,
          transform: `scale(${1.06 - p * 0.06})`,
        }}
      />
    );
  };

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      <Caption f={f} from={b(1)} to={b(7)} text="After every session: your eyes and hands, scored." highlight={['scored.']} size={60} />
      <div style={{ position: 'absolute', inset: 0, perspective: 2600 }}>
        <div style={{ position: 'absolute', left: 960 - W / 2, top: TOP, transform: `rotateY(${angle}deg)` }}>
          <BrowserFrame width={W}>
            {showBack ? (
              <>
                <Img src={staticFile('shots/review-full.jpg')} style={{ width: '100%', display: 'block' }} />
                <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>{ring('scores', b(2), b(7))}</div>
              </>
            ) : (
              <Rec name="oneonone" t={endT} />
            )}
          </BrowserFrame>
        </div>
      </div>
      <Wipe p={prog(f, b(6.75), b(8))} />
    </AbsoluteFill>
  );
}
