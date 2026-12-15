import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Confetti, Logo, ramp, usePop } from '../components';
import { C, FONT_DISPLAY, FONT_READING } from '../theme';

/** Prep! reveal. Also used (with `cta`) as the closing card. */
export function Brand({ tagline = 'From preparation to presentation.', cta = false }: { tagline?: string; cta?: boolean }) {
  const f = useCurrentFrame();
  const logo = usePop(4, { damping: 9, stiffness: 160 });
  const word = usePop(14);
  const tag = ramp(f, 28, 44);
  const url = usePop(52);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Confetti
        delay={10}
        items={[
          { x: 520, y: 250, c: C.amber, s: 46, shape: 'square', r: 14 },
          { x: 1380, y: 230, c: C.pink, s: 52, shape: 'circle' },
          { x: 1440, y: 760, c: C.accent, s: 40, shape: 'pill', r: -18 },
          { x: 470, y: 760, c: C.mint, s: 44, shape: 'circle' },
          { x: 960, y: 170, c: C.mint, s: 26, shape: 'square', r: 30 },
          { x: 900, y: 880, c: C.amber, s: 28, shape: 'circle' },
        ]}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 50 }}>
        <div style={{ transform: `scale(${logo}) rotate(${(1 - logo) * -25}deg)` }}>
          <Logo size={210} />
        </div>
        <div
          style={{
            fontFamily: FONT_DISPLAY,
            fontWeight: 800,
            fontSize: 190,
            letterSpacing: '-0.04em',
            color: C.ink,
            opacity: word,
            transform: `translateX(${(1 - word) * 80}px)`,
          }}
        >
          Prep!
        </div>
      </div>
      <div
        style={{
          marginTop: 56,
          fontFamily: cta ? FONT_DISPLAY : FONT_READING,
          fontWeight: cta ? 800 : 500,
          fontSize: cta ? 72 : 52,
          color: cta ? C.ink : C.muted,
          opacity: tag,
          transform: `translateY(${(1 - tag) * 20}px)`,
        }}
      >
        {tagline}
      </div>
      {cta && (
        <div
          style={{
            marginTop: 50,
            transform: `scale(${url})`,
            background: C.accent,
            color: '#fff',
            border: `5px solid ${C.outline}`,
            boxShadow: `10px 10px 0 0 ${C.outline}`,
            borderRadius: 999,
            padding: '26px 60px',
            fontFamily: FONT_DISPLAY,
            fontWeight: 800,
            fontSize: 52,
          }}
        >
          prepit-xi.vercel.app
        </div>
      )}
    </AbsoluteFill>
  );
}
