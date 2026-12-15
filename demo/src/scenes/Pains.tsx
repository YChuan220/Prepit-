import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Card, Headline, Icon, ICONS, Sub, Tile, usePop } from '../components';
import { C, FONT_DISPLAY } from '../theme';

const PAINS: { icon: keyof typeof ICONS; bg: string; title: string; body: string; rot: number }[] = [
  { icon: 'eyeOff', bg: C.pink, title: 'No honest feedback', body: 'Friends are too polite.', rot: -3 },
  { icon: 'zap', bg: C.amber, title: 'No real pressure', body: 'A mirror never reacts to you.', rot: 2 },
  { icon: 'target', bg: C.mint, title: 'No idea what to fix first', body: 'Ten tips, and no first step.', rot: -1.5 },
];

function PainCard({ i }: { i: number }) {
  const p = PAINS[i];
  const s = usePop(22 + i * 16, { damping: 11, stiffness: 190 });
  return (
    <div style={{ transform: `scale(${1.5 - 0.5 * s}) rotate(${p.rot * s}deg)`, opacity: Math.min(1, s * 1.4) }}>
      <Card style={{ width: 500, height: 430, padding: 44, display: 'flex', flexDirection: 'column', gap: 26 }}>
        <Tile bg={p.bg} size={110}>
          <Icon name={p.icon} size={58} stroke={2.4} />
        </Tile>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 48, lineHeight: 1.08, color: C.ink }}>{p.title}</div>
        <Sub size={32}>{p.body}</Sub>
      </Card>
    </div>
  );
}

export function Pains() {
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 120, width: '100%' }}>
        <Headline text="Practice alone, and three things are missing." size={76} highlight={['missing.']} />
      </div>
      <div style={{ position: 'absolute', top: 390, width: '100%', display: 'flex', justifyContent: 'center', gap: 60 }}>
        {PAINS.map((_, i) => (
          <PainCard key={i} i={i} />
        ))}
      </div>
    </AbsoluteFill>
  );
}
