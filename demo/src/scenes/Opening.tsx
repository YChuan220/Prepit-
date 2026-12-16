// Act 1 (0:00–0:06, the end of the intro, 3 bars): one pain only (Felix 12/16): practising alone, you get no
// feedback beyond your words. Alone at the desk, only the content gets a tick → "0 feedback beyond your words" goes
// off like an alarm → purple iris closes onto the brand.
// All timings are in beats (b(n)); animation lengths stay in frames.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { DeskPerson } from '../art';
import { Card, Chip, Headline, Icon } from '../components';
import { b, FPB } from '../beat';
import { prog } from '../motion';
import { C, FONT_DISPLAY } from '../theme';

const RED = '#ff5a5a';

function Mark({ ok, at, f, label }: { ok: boolean; at: number; f: number; label: string }) {
  const p = prog(f, at, at + 8);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, opacity: Math.min(1, p * 2) }}>
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: 20,
          background: ok ? C.mint : C.pink,
          border: `5px solid ${C.outline}`,
          display: 'grid',
          placeItems: 'center',
          transform: `scale(${0.4 + p * 0.6}) rotate(${(1 - p) * -30}deg)`,
        }}
      >
        <svg width={34} height={34} viewBox="0 0 24 24" fill="none" stroke={C.outline} strokeWidth={3.4} strokeLinecap="round">
          {ok ? <path d="M20 6 9 17l-5-5" /> : <path d="M18 6 6 18M6 6l12 12" />}
        </svg>
      </div>
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 44, color: C.ink, textDecoration: ok ? 'none' : 'line-through', textDecorationThickness: 4, textDecorationColor: ok ? undefined : 'rgba(37,43,58,.45)' }}>
        {label}
      </div>
    </div>
  );
}

export function Opening() {
  const f = useCurrentFrame();
  const aloneIn = prog(f, 0, 14);
  const swap = prog(f, b(3.5), b(4)); // headline 1 → headline 2
  // "0 feedback beyond your words" lands on beat 4, then goes off like an alarm on beats 5, 6, 7
  const land = prog(f, b(4), b(4) + 8);
  const since = (f - b(4)) / FPB;
  const on = since >= 0 && since < 4;
  const alarm = on ? Math.exp(-((since % 1) * FPB) / 5) : 0;
  const ring = on ? since % 1 : -1;
  const shake = Math.sin(f * 2.3) * 7 * alarm;
  const close = prog(f, b(10), b(12), (x) => x * x);

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      {(
        <AbsoluteFill style={{ opacity: aloneIn, transform: `scale(${1.12 - aloneIn * 0.12})` }}>
          <div style={{ position: 'absolute', top: 90, left: 0, right: 0, opacity: 1 - swap }}>
            <Headline text="Practising alone, you only rehearse the words." size={76} highlight={['words.']} delay={2} />
          </div>
          {f >= b(3.75) && (
            <div style={{ position: 'absolute', top: 90, left: 0, right: 0 }}>
              <Headline text="Nobody tells you how you come across." size={76} highlight={['how', 'you', 'come', 'across.']} delay={b(4)} />
            </div>
          )}
          <div style={{ position: 'absolute', left: 230, top: 330, width: 620, height: 620 }}>
            <DeskPerson down={0.9 + Math.sin((f / FPB) * Math.PI) * 0.1} mood={f < b(4) ? 'neutral' : 'worried'} sweat={alarm * 0.9} />
          </div>
          <Card style={{ position: 'absolute', left: 1000, top: 300, padding: '40px 56px', display: 'flex', flexDirection: 'column', gap: 28 }}>
            <Mark ok f={f} at={b(1)} label="Content" />
            <Mark ok={false} f={f} at={b(1.5)} label="Eye contact" />
            <Mark ok={false} f={f} at={b(2)} label="Gestures" />
          </Card>
          <div
            style={{
              position: 'absolute',
              left: 1000,
              top: 720,
              transform: `scale(${land * (1 + 0.12 * alarm)}) rotate(${shake * 0.4}deg) translateX(${shake}px)`,
              transformOrigin: 'left center',
            }}
          >
            {ring >= 0 && <div style={{ position: 'absolute', inset: -10, borderRadius: 999, border: `6px solid ${RED}`, opacity: 1 - ring, transform: `scale(${1 + ring * 0.25}, ${1 + ring * 0.9})` }} />}
            <Chip bg={RED} size={40} icon={<Icon name="alert" size={42} stroke={2.6} />}>
              0 feedback beyond your words
            </Chip>
          </div>
          <AbsoluteFill style={{ boxShadow: `inset 0 0 260px 40px rgba(255, 70, 70, ${0.5 * alarm})`, pointerEvents: 'none' }} />
        </AbsoluteFill>
      )}

      {f >= b(10) && <AbsoluteFill style={{ background: C.accent, clipPath: `circle(${close * 120}% at 50% 50%)` }} />}
    </AbsoluteFill>
  );
}
