import React from 'react';
import { AbsoluteFill } from 'remotion';
import { BrowserFrame, Chip, Headline, Icon, Shot, Sub, Tile, usePop } from '../components';
import { C } from '../theme';

export function Privacy() {
  const frame = usePop(0, { damping: 16 });
  const shield = usePop(10, { damping: 9 });
  const sub = usePop(34);
  const chips = [usePop(48, { damping: 10 }), usePop(56, { damping: 10 }), usePop(64, { damping: 10 })];
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 80, top: 170, transform: `translateX(${(1 - frame) * -120}px)`, opacity: frame }}>
        <BrowserFrame width={1000} url="prepit-xi.vercel.app/room">
          <Shot name="room-camera-card" />
        </BrowserFrame>
      </div>
      <div style={{ position: 'absolute', left: 1170, top: 200, width: 680 }}>
        <div style={{ transform: `scale(${shield}) rotate(${(1 - shield) * 20}deg)`, transformOrigin: 'left center' }}>
          <Tile bg={C.mint} size={130}>
            <Icon name="shield" size={74} stroke={2.2} />
          </Tile>
        </div>
        <Headline text="Read on your device. Nothing is uploaded." size={70} align="left" delay={14} highlight={['device.']} style={{ marginTop: 40 }} />
        <div style={{ opacity: sub, transform: `translateY(${(1 - sub) * 16}px)` }}>
          <Sub size={32} style={{ marginTop: 26 }}>
            Eye contact and gestures are measured right in your browser.
          </Sub>
        </div>
        <div style={{ display: 'flex', gap: 18, marginTop: 40, flexWrap: 'wrap' }}>
          {[
            { label: 'Eye contact', bg: C.mint, icon: 'eye' as const },
            { label: 'Gestures', bg: C.amber, icon: 'hand' as const },
            { label: 'No uploads', bg: C.pink, icon: 'cloudOff' as const },
          ].map((c, i) => (
            <div key={c.label} style={{ transform: `scale(${chips[i]})` }}>
              <Chip bg={c.bg} size={28} icon={<Icon name={c.icon} size={30} />}>
                {c.label}
              </Chip>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
}
