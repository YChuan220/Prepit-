// Act 4: on purple, the core value; then the purple shrinks into the Prep! tile (a match cut) and the slogan lands.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Headline, usePop } from '../components';
import { kf, prog } from '../motion';
import { C, FONT_DISPLAY, FONT_READING } from '../theme';

export const ENDING = 270;

export function Ending() {
  const f = useCurrentFrame();
  // purple full screen → the logo tile (left of the wordmark)
  const s = prog(f, 112, 146);
  const TILE = 220;
  const tileX = 735;
  const tileY = 360;
  const r = s;
  const inset = {
    top: tileY * r,
    left: (tileX - TILE / 2) * r,
    right: (1920 - (tileX + TILE / 2)) * r,
    bottom: (1080 - (tileY + TILE)) * r,
  };
  const textOut = prog(f, 100, 114);
  const p = usePop(140, { damping: 10 });
  const word = usePop(150);
  const tag = prog(f, 166, 182);
  const sub = prog(f, 182, 198);
  const url = usePop(200);
  const nudge = kf(f, [[140, 0], [150, 1]]);

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      {/* final lockup */}
      <div style={{ position: 'absolute', left: tileX + TILE / 2 + 50, top: tileY + 6, opacity: word, transform: `translateX(${(1 - word) * 40}px)` }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 190, lineHeight: 1, letterSpacing: '-0.045em', color: C.ink }}>Prep!</div>
      </div>
      <div style={{ position: 'absolute', top: 640, width: '100%', textAlign: 'center' }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 84, letterSpacing: '-0.025em', color: C.ink, opacity: tag, transform: `translateY(${(1 - tag) * 24}px)` }}>
          Practice before it <span style={{ color: C.accent }}>matters.</span>
        </div>
        <div style={{ marginTop: 18, fontFamily: FONT_READING, fontSize: 40, color: C.muted, opacity: sub, transform: `translateY(${(1 - sub) * 16}px)` }}>
          From preparation to presentation.
        </div>
        <div
          style={{
            marginTop: 44,
            display: 'inline-block',
            transform: `scale(${url})`,
            padding: '16px 40px',
            borderRadius: 999,
            background: C.mint,
            border: `5px solid ${C.outline}`,
            boxShadow: `7px 7px 0 0 ${C.outline}`,
            fontFamily: FONT_DISPLAY,
            fontWeight: 800,
            fontSize: 40,
            color: C.ink,
          }}
        >
          prepit-xi.vercel.app
        </div>
      </div>

      {/* the purple: full screen, then shrinking into the tile */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: C.accent,
          clipPath: `inset(${inset.top}px ${inset.right}px ${inset.bottom}px ${inset.left}px round ${s * TILE * 0.24}px)`,
        }}
      />
      {s >= 1 && (
        <div
          style={{
            position: 'absolute',
            left: tileX - TILE / 2,
            top: tileY,
            width: TILE,
            height: TILE,
            borderRadius: TILE * 0.24,
            border: `8px solid ${C.outline}`,
            boxShadow: `${15 * nudge}px ${15 * nudge}px 0 0 ${C.outline}`,
            background: C.accent,
            display: 'grid',
            placeItems: 'center',
            fontFamily: FONT_DISPLAY,
            fontWeight: 800,
            fontSize: TILE * 0.56,
            color: '#fff',
            transform: `translate(${-15 * nudge + 15 * nudge}px, 0) rotate(${(1 - p) * -12}deg)`,
          }}
        >
          <span style={{ transform: `scale(${p})` }}>P</span>
        </div>
      )}
      {f < 116 && (
        <AbsoluteFill style={{ justifyContent: 'center', opacity: 1 - textOut, transform: `scale(${1 - textOut * 0.06})` }}>
          <Headline text="No more guessing." size={120} color="#fff" delay={8} />
          <div style={{ height: 34 }} />
          <Headline text="Know exactly what to fix — before it matters." size={66} color="#fff" delay={30} stagger={2} highlight={[]} />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}
