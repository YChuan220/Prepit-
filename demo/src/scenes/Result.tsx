import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BrowserFrame, Headline, Shot, usePop } from '../components';
import { C } from '../theme';

// Where "Fix this one first" sits in result-first.jpg, in CSS px of the 1440×900 page.
const FIX = { x: 281, y: 566, w: 882, h: 110 };
const W = 1440;
const H = 900;

export function Result() {
  const f = useCurrentFrame();
  const frame = usePop(0, { damping: 16 });
  // Zoom from the whole page onto the "fix this one first" card.
  const z = interpolate(f, [110, 150], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ease = z * z * (3 - 2 * z);
  const scale = 1 + ease * 0.42;
  const cx = FIX.x + FIX.w / 2;
  const cy = FIX.y + FIX.h / 2;
  const ox = (cx / W) * 100;
  const oy = (cy / H) * 100;
  const ring = usePop(150, { damping: 10 });
  const pulse = 1 + Math.sin(Math.max(0, f - 150) / 6) * 0.01;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 44, width: '100%' }}>
        <Headline text="Then get the one thing to fix first." size={68} highlight={['one', 'thing']} />
      </div>
      <div style={{ position: 'absolute', left: (1920 - 1380) / 2, top: 150, transform: `translateY(${(1 - frame) * 80}px)`, opacity: frame }}>
        <BrowserFrame width={1380} url="prepit-xi.vercel.app/review">
          <div style={{ position: 'absolute', inset: 0, transform: `scale(${scale})`, transformOrigin: `${ox}% ${oy}%` }}>
            <Shot name="result-first" />
            <div
              style={{
                position: 'absolute',
                left: `${((FIX.x - 14) / W) * 100}%`,
                top: `${((FIX.y - 14) / H) * 100}%`,
                width: `${((FIX.w + 28) / W) * 100}%`,
                height: `${((FIX.h + 28) / H) * 100}%`,
                border: `6px solid ${C.accent}`,
                borderRadius: 30,
                opacity: ring,
                transform: `scale(${(0.9 + ring * 0.1) * pulse})`,
                boxShadow: `0 0 0 10px rgba(100,52,223,.18)`,
              }}
            />
          </div>
        </BrowserFrame>
      </div>
    </AbsoluteFill>
  );
}
