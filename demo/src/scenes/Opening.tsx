// Act 1 (0:00–0:08, the second half of the intro, 4 bars): one pain only (Felix 12/16): practising alone, you get
// no feedback beyond your words. "You know what to say" (notes, ticked) → alone at the desk, only the content gets a
// tick → "0 feedback beyond your words" goes off like an alarm → purple iris closes onto the brand.
// All timings are in beats (b(n)); animation lengths stay in frames.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { DeskPerson } from '../art';
import { Card, Chip, Headline, Icon } from '../components';
import { b, FPB } from '../beat';
import { prog } from '../motion';
import { C, FONT_DISPLAY } from '../theme';

const RED = '#ff5a5a';

function Notes({ f }: { f: number }) {
  const items = ['Tell me about yourself', 'Why this company?', 'Your top 10 answers'];
  return (
    <div style={{ display: 'flex', gap: 40 }}>
      {items.map((t, i) => {
        const p = prog(f, b(0.25 + i * 0.5), b(0.25 + i * 0.5) + 18);
        const check = prog(f, b(2 + i * 0.5), b(2 + i * 0.5) + 10);
        return (
          <div key={t} style={{ transform: `translateY(${(1 - p) * 160}px) rotate(${(i - 1) * 4}deg)`, opacity: p }}>
            <Card style={{ width: 300, height: 200, padding: 28, position: 'relative', background: [C.selection, '#fff6d6', '#e3fbf0'][i] }}>
              <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 16, letterSpacing: '0.14em', color: C.muted }}>NOTES</div>
              <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 30, lineHeight: 1.1, color: C.ink, marginTop: 10 }}>{t}</div>
              <div
                style={{
                  position: 'absolute',
                  right: -20,
                  top: -20,
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  background: C.mint,
                  border: `5px solid ${C.outline}`,
                  display: 'grid',
                  placeItems: 'center',
                  transform: `scale(${check})`,
                }}
              >
                <Icon name="check" size={36} stroke={3} />
              </div>
            </Card>
          </div>
        );
      })}
    </div>
  );
}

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
  // hook (0–4) → alone (from 4)
  const hookOut = prog(f, b(3.5), b(4.25));
  const aloneIn = prog(f, b(4), b(4) + 16);
  const swap = prog(f, b(7.5), b(8)); // headline 1 → headline 2
  // "0 feedback beyond your words" lands on beat 8, then goes off like an alarm on beats 9, 10, 11
  const land = prog(f, b(8), b(8) + 8);
  const since = (f - b(8)) / FPB;
  const on = since >= 0 && since < 4;
  const alarm = on ? Math.exp(-((since % 1) * FPB) / 5) : 0;
  const ring = on ? since % 1 : -1;
  const shake = Math.sin(f * 2.3) * 7 * alarm;
  const close = prog(f, b(14), b(16), (x) => x * x);

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      {f < b(4.25) + 2 && (
        <AbsoluteFill style={{ opacity: 1 - hookOut, transform: `scale(${1 - hookOut * 0.15})` }}>
          <div style={{ position: 'absolute', top: 150, width: '100%' }}>
            <Headline text="You know what to say." size={96} highlight={['what', 'to', 'say.']} />
          </div>
          <div style={{ position: 'absolute', top: 470, width: '100%', display: 'flex', justifyContent: 'center' }}>
            <Notes f={f} />
          </div>
        </AbsoluteFill>
      )}

      {f >= b(4) && (
        <AbsoluteFill style={{ opacity: aloneIn, transform: `scale(${1.12 - aloneIn * 0.12})` }}>
          <div style={{ position: 'absolute', top: 90, left: 0, right: 0, opacity: 1 - swap }}>
            <Headline text="Practising alone, you only rehearse the words." size={76} highlight={['words.']} delay={b(4.25)} />
          </div>
          {f >= b(7.75) && (
            <div style={{ position: 'absolute', top: 90, left: 0, right: 0 }}>
              <Headline text="Nobody tells you how you come across." size={76} highlight={['how', 'you', 'come', 'across.']} delay={b(8)} />
            </div>
          )}
          <div style={{ position: 'absolute', left: 230, top: 330, width: 620, height: 620 }}>
            <DeskPerson down={0.9 + Math.sin((f / FPB) * Math.PI) * 0.1} mood={f < b(8) ? 'neutral' : 'worried'} sweat={alarm * 0.9} />
          </div>
          <Card style={{ position: 'absolute', left: 1000, top: 300, padding: '40px 56px', display: 'flex', flexDirection: 'column', gap: 28 }}>
            <Mark ok f={f} at={b(5)} label="Content" />
            <Mark ok={false} f={f} at={b(5.5)} label="Eye contact" />
            <Mark ok={false} f={f} at={b(6)} label="Gestures" />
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

      {f >= b(14) && <AbsoluteFill style={{ background: C.accent, clipPath: `circle(${close * 120}% at 50% 50%)` }} />}
    </AbsoluteFill>
  );
}
