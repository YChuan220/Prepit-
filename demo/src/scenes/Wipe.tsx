import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C } from '../theme';

/**
 * Diagonal wipe in three bands (pink, amber, purple). p 0→1 covers the screen from the left,
 * `reveal` 0→1 uncovers it to the right. A scene ends with <Wipe p/> and the next starts with <Wipe reveal/>.
 */
export function Wipe({ p = 1, reveal = 0 }: { p?: number; reveal?: number }) {
  if (p <= 0 || reveal >= 1) return null;
  const bands = [C.pink, C.amber, C.accent];
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {bands.map((c, i) => {
        const lag = i * 0.12;
        const a = Math.min(1, Math.max(0, (p - lag) / (1 - 0.24)));
        const b = Math.min(1, Math.max(0, (reveal - (0.24 - lag)) / (1 - 0.24)));
        // the band spans [left, right] across a skewed strip that is 2600px wide
        const left = -700 + b * 3300;
        const right = -700 + a * 3300;
        if (right <= left) return null;
        return (
          <div
            key={c}
            style={{
              position: 'absolute',
              top: -100,
              bottom: -100,
              left,
              width: right - left,
              background: c,
              transform: 'skewX(-18deg)',
              borderLeft: `8px solid ${C.outline}`,
              borderRight: `8px solid ${C.outline}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
}
