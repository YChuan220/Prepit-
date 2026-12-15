import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BrowserFrame, Headline, Shot, Sub, usePop } from '../components';

export function Plan() {
  const f = useCurrentFrame();
  const a = usePop(4, { damping: 15 });
  const b = usePop(70, { damping: 14 });
  const sub = usePop(30);
  const drift = interpolate(f, [0, 240], [0, -30]);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 80, top: 60, width: 760 }}>
        <Headline text="A practice path to interview day." size={76} align="left" highlight={['interview', 'day.']} />
        <div style={{ opacity: sub, transform: `translateY(${(1 - sub) * 16}px)` }}>
          <Sub size={32} style={{ marginTop: 28 }}>
            Sessions that get harder as the day gets closer, today’s tasks, and your plan with every result in one place.
          </Sub>
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 880,
          top: 70 + drift,
          transform: `translateX(${(1 - a) * 400}px) rotate(${2 - a * 1}deg)`,
          opacity: a,
        }}
      >
        <BrowserFrame width={980} url="prepit-xi.vercel.app/practice">
          <Shot name="practice-home" />
        </BrowserFrame>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 180,
          top: 470 - drift,
          transform: `translateY(${(1 - b) * 500}px) rotate(${-2 + b * 0.5}deg)`,
          opacity: b,
        }}
      >
        <BrowserFrame width={840} url="prepit-xi.vercel.app/plan">
          <Shot name="plan-overview" />
        </BrowserFrame>
      </div>
    </AbsoluteFill>
  );
}
