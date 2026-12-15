import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Card, Confetti, Headline, usePop } from '../components';
import { C, FONT_DISPLAY } from '../theme';

const NOTES = [
  { title: 'Tell me about yourself', rot: -5, tint: C.selection },
  { title: 'Why this company?', rot: 2, tint: '#fff6d6' },
  { title: 'Your top 10 questions', rot: -2, tint: '#e3fbf0' },
];

function Note({ i }: { i: number }) {
  const n = NOTES[i];
  const enter = usePop(18 + i * 12);
  const check = usePop(62 + i * 14, { damping: 9, stiffness: 180 });
  const frame = useCurrentFrame();
  const draw = interpolate(frame, [66 + i * 14, 80 + i * 14], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ transform: `translateY(${(1 - enter) * 140}px) rotate(${n.rot}deg)`, opacity: enter }}>
      <Card style={{ width: 470, height: 330, padding: 40, background: n.tint, position: 'relative' }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 20, letterSpacing: '0.14em', color: C.muted }}>NOTES</div>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 40, lineHeight: 1.12, color: C.ink, marginTop: 14, width: 330 }}>
          {n.title}
        </div>
        {[0.92, 0.78, 0.6].map((w, k) => (
          <div key={k} style={{ height: 14, width: `${w * 100}%`, background: 'rgba(37,43,58,.14)', borderRadius: 7, marginTop: k ? 16 : 34 }} />
        ))}
        <div
          style={{
            position: 'absolute',
            right: -26,
            top: -26,
            width: 92,
            height: 92,
            borderRadius: 46,
            background: C.mint,
            border: `5px solid ${C.outline}`,
            display: 'grid',
            placeItems: 'center',
            transform: `scale(${check})`,
          }}
        >
          <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke={C.outline} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" pathLength={1} strokeDasharray={1} strokeDashoffset={draw} />
          </svg>
        </div>
      </Card>
    </div>
  );
}

export function Prepared() {
  return (
    <AbsoluteFill>
      <Confetti
        delay={40}
        items={[
          { x: 140, y: 140, c: C.amber, s: 38, shape: 'square', r: 18 },
          { x: 1720, y: 170, c: C.pink, s: 40, shape: 'circle' },
          { x: 1760, y: 860, c: C.accent, s: 34, shape: 'pill', r: -20 },
          { x: 120, y: 880, c: C.mint, s: 36, shape: 'circle' },
        ]}
      />
      <div style={{ position: 'absolute', top: 150, width: '100%' }}>
        <Headline text="You've prepared every answer." size={96} highlight={['every']} />
      </div>
      <div style={{ position: 'absolute', top: 450, width: '100%', display: 'flex', justifyContent: 'center', gap: 70 }}>
        {NOTES.map((_, i) => (
          <Note key={i} i={i} />
        ))}
      </div>
    </AbsoluteFill>
  );
}
