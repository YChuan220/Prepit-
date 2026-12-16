// Act 4: on purple, the core value; then the purple shrinks into the Prep! tile (a match cut) and the slogan lands.
// Plays over the song's outro (from beat 4); the slogan lands on a downbeat (12). Timings in beats (b(n)).
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Headline, usePop } from '../components';
import { b, FPB } from '../beat';
import { kf, prog } from '../motion';
import { C, FONT_DISPLAY } from '../theme';

export function Ending() {
  const f = useCurrentFrame();
  // purple full screen → the logo tile (left of the wordmark)
  const s = prog(f, b(7.5), b(7.5) + 33);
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
  const textOut = prog(f, b(7), b(8));
  const p = usePop(b(9.5), { damping: 10 });
  const word = usePop(b(10));
  const tag = prog(f, b(12), b(12) + 16);
  // the button pops in, the cursor glides onto it, and on the downbeat (16) it gets clicked: pressed into its
  // shadow, then it jumps out bigger with a ring and a burst
  const url = usePop(b(13));
  const CLICK = b(16);
  const glide = prog(f, b(14.5), CLICK - 2, (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2));
  const press = prog(f, CLICK - 3, CLICK) * (1 - prog(f, CLICK + 1, CLICK + 4));
  const jump = usePop(CLICK + 3, { damping: 7, stiffness: 180 });
  const after = f >= CLICK + 3 ? 1 + 0.12 * jump : 1;
  const wave = f >= CLICK ? prog(f, CLICK, CLICK + 22) : -1;
  const btnScale = url * (1 - 0.08 * press) * after;
  const sh = 7 * (1 - press);
  const nudge = kf(f, [[b(9.5), 0], [b(10.25), 1]]);

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      {/* final lockup */}
      <div style={{ position: 'absolute', left: tileX + TILE / 2 + 50, top: tileY + 6, opacity: word, transform: `translateX(${(1 - word) * 40}px)` }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 190, lineHeight: 1, letterSpacing: '-0.045em', color: C.ink }}>Prep!</div>
      </div>
      <div style={{ position: 'absolute', top: 640, width: '100%', textAlign: 'center' }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 84, letterSpacing: '-0.025em', color: C.ink, opacity: tag, transform: `translateY(${(1 - tag) * 24}px)` }}>
          From preparation to <span style={{ color: C.accent }}>Execution.</span>
        </div>
        <div style={{ marginTop: 56, display: 'inline-block', position: 'relative' }}>
          {wave >= 0 && wave < 1 && (
            <>
              <div style={{ position: 'absolute', inset: -12, borderRadius: 999, border: `7px solid ${C.accent}`, opacity: 1 - wave, transform: `scale(${1 + wave * 0.5}, ${1 + wave * 1.3})` }} />
              {Array.from({ length: 10 }, (_, i) => {
                const a = (i / 10) * Math.PI * 2;
                const d = 1 + 0.9 * wave; // a flat ellipse, so nothing flies up into the slogan
                const x = Math.cos(a) * 250 * d;
                const y = Math.sin(a) * 80 * d;
                return (
                  <div
                    key={i}
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: 34,
                      height: 9,
                      borderRadius: 9,
                      background: [C.accent, C.pink, C.amber, C.mint][i % 4],
                      border: `3px solid ${C.outline}`,
                      opacity: 1 - wave,
                      transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${Math.atan2(y, x)}rad) scaleX(${1 - wave * 0.6})`,
                    }}
                  />
                );
              })}
            </>
          )}
          <div
            style={{
              transform: `translate(${7 - sh}px, ${7 - sh}px) scale(${btnScale})`,
              padding: '22px 60px',
              borderRadius: 999,
              background: C.mint,
              border: `6px solid ${C.outline}`,
              boxShadow: `${sh}px ${sh}px 0 0 ${C.outline}`,
              fontFamily: FONT_DISPLAY,
              fontWeight: 800,
              fontSize: 56,
              color: C.ink,
            }}
          >
            Let’s prep!
          </div>
          {/* the cursor */}
          {f >= b(14.5) && (
            <svg
              width={64}
              height={74}
              viewBox="0 0 20 23"
              style={{
                position: 'absolute',
                left: '62%',
                top: '58%',
                transform: `translate(${(1 - glide) * 420}px, ${(1 - glide) * 260}px) scale(${1 - press * 0.15})`,
                transformOrigin: '2px 2px',
                opacity: prog(f, b(14.5), b(14.5) + 6) - prog(f, CLICK + 24, CLICK + 36),
                filter: 'drop-shadow(3px 4px 0 rgba(37,43,58,.35))',
              }}
            >
              <path d="M2 2 L2 18 L6.5 14 L9.5 21 L12.5 19.8 L9.6 13 L15.5 13 Z" fill="#fff" stroke={C.outline} strokeWidth={1.6} strokeLinejoin="round" />
            </svg>
          )}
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
      {f < b(8) + 2 && (
        <AbsoluteFill style={{ justifyContent: 'center', opacity: 1 - textOut, transform: `scale(${1 - textOut * 0.06})` }}>
          <Headline text="No more guessing." size={120} color="#fff" delay={b(0.5)} />
          <div style={{ height: 34 }} />
          <Headline text="Know exactly what to fix — before it matters." size={66} color="#fff" delay={b(2)} stagger={FPB / 8} highlight={[]} />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}
