// Act 1 (0:00–0:16, the 8-bar intro): the pains. One continuous shot: hook → "how do you practice?" → zoom through
// the question mark into a wide strip of three panels the camera pans across → pull back → purple iris closes.
// All timings are in beats (b(n)); animation lengths stay in frames.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Clock, DeskPerson, Friend } from '../art';
import { Card, Chip, Headline, Icon, usePop } from '../components';
import { b, FPB } from '../beat';
import { kf, prog } from '../motion';
import { C, FONT_DISPLAY } from '../theme';


function Notes({ f }: { f: number }) {
  const items = ['Tell me about yourself', 'Why this company?', 'Your top 10 answers'];
  return (
    <div style={{ display: 'flex', gap: 40 }}>
      {items.map((t, i) => {
        const p = prog(f, b(1.5 + i * 0.5), b(1.5 + i * 0.5) + 20);
        const check = prog(f, b(4 + i * 0.5), b(4 + i * 0.5) + 10);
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

function Calendar({ f }: { f: number }) {
  // 9 → 8 → 7 on the first beats
  const n = f < b(1) ? 9 : f < b(2) ? 8 : 7;
  const flip = prog(f - (n === 9 ? 0 : n === 8 ? b(1) : b(2)), 0, 8);
  return (
    <Card style={{ width: 230, height: 250, overflow: 'hidden', padding: 0 }}>
      <div style={{ background: C.pink, height: 64, borderBottom: `5px solid ${C.outline}`, display: 'grid', placeItems: 'center', fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 24, letterSpacing: '0.12em', color: C.ink }}>
        INTERVIEW
      </div>
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 150, textAlign: 'center', lineHeight: '180px', color: C.ink, transform: `rotateX(${(1 - flip) * 60}deg)` }}>{n}</div>
    </Card>
  );
}

/* ---------- the three panels ---------- */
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
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 44, color: ok ? C.ink : C.ink, textDecoration: ok ? 'none' : 'line-through', textDecorationThickness: 4, textDecorationColor: ok ? undefined : 'rgba(37,43,58,.45)' }}>
        {label}
      </div>
    </div>
  );
}

function Alone({ f, at }: { f: number; at: number }) {
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 90, left: 0, right: 0 }}>
        <Headline text="Alone, you only rehearse the words." size={78} highlight={['words.']} delay={at} />
      </div>
      <div style={{ position: 'absolute', left: 260, top: 330, width: 620, height: 620 }}>
        <DeskPerson down={0.9 + Math.sin((f / FPB) * Math.PI) * 0.1} mood="neutral" />
      </div>
      <Card style={{ position: 'absolute', left: 1020, top: 400, padding: '44px 56px', display: 'flex', flexDirection: 'column', gap: 30 }}>
        <Mark ok f={f} at={b(0.5)} label="Content" />
        <Mark ok={false} f={f} at={b(1)} label="Eye contact" />
        <Mark ok={false} f={f} at={b(1.5)} label="Body language" />
      </Card>
    </AbsoluteFill>
  );
}

function Friends({ f, at }: { f: number; at: number }) {
  const say = prog(f, b(0.5), b(0.5) + 10);
  const think = prog(f, b(1.5), b(1.5) + 12);
  // the camera pushes in on the thought bubble (beat 3–4); on beat 4 its truth gets marked, then the camera whips
  // out of it to the next panel
  const mark = prog(f, b(4), b(4) + 9);
  const pulse = kf(f, [[b(4), 1], [b(4) + 4, 1.08], [b(4) + 14, 1]]);
  const hide = prog(f, b(3), b(3.75)); // the headline steps aside for the push-in
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 90, left: 0, right: 0, opacity: 1 - hide }}>
        <Headline text="Friends are too polite to tell you the truth." size={78} highlight={['truth.']} delay={at} />
      </div>
      <div style={{ position: 'absolute', left: 300, top: 360, width: 560, height: 560 }}>
        <DeskPerson down={1} mood="worried" sweat={0.9} />
      </div>
      <div style={{ position: 'absolute', left: 1160, top: 540, width: 360, height: 400 }}>
        <Friend mood="happy" />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 1000,
          top: 380,
          transform: `scale(${say}) rotate(-4deg)`,
          transformOrigin: '70% 100%',
          background: C.panel,
          border: `5px solid ${C.outline}`,
          borderRadius: 30,
          boxShadow: `8px 8px 0 0 ${C.outline}`,
          padding: '20px 32px',
          fontFamily: FONT_DISPLAY,
          fontWeight: 800,
          fontSize: 50,
          color: C.ink,
          whiteSpace: 'nowrap',
        }}
      >
        “Looked great!”
      </div>
      <div style={{ position: 'absolute', left: 1440, top: 300, opacity: think, transform: `translateY(${(1 - think) * 20}px) scale(${pulse})`, transformOrigin: '50% 60%' }}>
        {[
          [-40, 210, 22],
          [-10, 170, 30],
        ].map(([x, y, r], i) => (
          <div key={i} style={{ position: 'absolute', left: x, top: y, width: r, height: r, borderRadius: r, background: C.panel, border: `4px solid ${C.outline}` }} />
        ))}
        <div
          style={{
            background: C.panel,
            border: `5px dashed ${C.outline}`,
            borderRadius: 60,
            padding: '22px 34px',
            fontFamily: FONT_DISPLAY,
            fontWeight: 700,
            fontSize: 34,
            color: mark > 0 ? C.ink : C.muted,
            width: 330,
            lineHeight: 1.2,
          }}
        >
          (…but you{' '}
          <span
            style={{
              fontWeight: 800,
              backgroundImage: `linear-gradient(transparent 52%, ${C.pink} 52%, ${C.pink} 92%, transparent 92%)`,
              backgroundRepeat: 'no-repeat',
              backgroundSize: `${mark * 100}% 100%`,
            }}
          >
            never looked up
          </span>{' '}
          from your notes.)
        </div>
      </div>
      <div style={{ position: 'absolute', left: 1080, top: 960, transform: `scale(${prog(f, b(2.5), b(2.5) + 10)}) rotate(-3deg)` }}>
        <Chip bg={C.amber} size={38}>
          An hour gone. Nothing to fix.
        </Chip>
      </div>
    </AbsoluteFill>
  );
}

const RED = '#ff5a5a';

function Time({ f, at }: { f: number; at: number }) {
  const a = usePop(at);
  // "0 feedback" lands on beat 2, then goes off like an alarm on each of the next beats
  const since = (f - b(2)) / FPB; // beats since it landed
  const on = since >= 0 && since < 4;
  const alarm = on ? Math.exp(-((since % 1) * FPB) / 5) : 0;
  const ring = on ? since % 1 : -1;
  const shake = Math.sin(f * 2.3) * 7 * alarm;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 90, left: 0, right: 0 }}>
        <Headline text="Short on time. Nobody to tell you how it went." size={78} highlight={['Nobody']} delay={at} />
      </div>
      <AbsoluteFill style={{ boxShadow: `inset 0 0 260px 40px rgba(255, 70, 70, ${0.5 * alarm})`, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', left: 380, top: 330, transform: `scale(${0.9 + a * 0.1})` }}>
        <Clock angle={f * 26} size={520} />
      </div>
      <div style={{ position: 'absolute', left: 1080, top: 430, display: 'flex', flexDirection: 'column', gap: 36 }}>
        <div style={{ transform: `scale(${prog(f, b(1), b(1) + 10)})`, transformOrigin: 'left center' }}>
          <Chip bg={C.amber} size={46}>
            No one free to practise with
          </Chip>
        </div>
        <div style={{ position: 'relative', alignSelf: 'flex-start', transform: `scale(${prog(f, b(2), b(2) + 8) * (1 + 0.14 * alarm)}) rotate(${shake * 0.4}deg) translateX(${shake}px)`, transformOrigin: 'left center' }}>
          {ring >= 0 && <div style={{ position: 'absolute', inset: -10, borderRadius: 999, border: `6px solid ${RED}`, opacity: 1 - ring, transform: `scale(${1 + ring * 0.35}, ${1 + ring * 0.9})` }} />}
          <Chip bg={RED} size={56} icon={<Icon name="alert" size={56} stroke={2.6} />}>
            0 feedback
          </Chip>
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function Opening() {
  const f = useCurrentFrame();
  const qPop = usePop(b(7), { damping: 9 });

  // Hook (beats 0–6.5) → question (6–10)
  const hookOut = prog(f, b(5.5), b(6.5));
  const qIn = prog(f, b(6), b(6) + 16);
  const zoom = kf(f, [[b(8.5), 1], [b(10), 34]], (x) => x * x * x);
  // Strip (from beat 10), revealed by an iris opening out of the purple; the camera pans panel to panel, landing on
  // beats 11, 16 and 23, then pulls back.
  const iris = prog(f, b(10), b(11.5));
  const panX = kf(f, [[b(10), 0], [b(14.5), 0], [b(16), -1920], [b(21.5), -1920], [b(23), -3840]]);
  // push in on the friend's thought bubble (beats 19–20), then whip out of it into the "Time" panel (21.5–23)
  const zin = kf(f, [[b(19), 0], [b(20), 1], [b(21.5), 1], [b(23), 0]]);
  const pull = prog(f, b(28), b(29.5));
  const s = (1 - pull * 0.7) * (1 + 1.0 * zin);
  const base = (-panX + 960) * (1 - pull) + 2880 * pull; // strip x at the centre of the screen
  const cx = base + (3564 - base) * zin; // the bubble's centre on the strip
  const cy = 540 + (390 - 540) * zin;
  const tx = 960 - s * cx;
  const ty = 540 - s * cy;
  const close = prog(f, b(30), b(32), (x) => x * x);
  const STARTS = [b(11), b(16), b(23)];

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      {f < b(6.5) + 2 && (
        <AbsoluteFill style={{ opacity: 1 - hookOut, transform: `scale(${1 - hookOut * 0.15})` }}>
          <div style={{ position: 'absolute', top: 120, width: '100%' }}>
            {f < b(3) ? <Headline text="Your interview is in 7 days." size={92} highlight={['7', 'days.']} /> : <Headline text="You know what to say." size={92} highlight={['what', 'to', 'say.']} delay={b(3)} />}
          </div>
          <div style={{ position: 'absolute', top: 420, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 80 }}>
            <div style={{ transform: `scale(${prog(f, 0, 12)}) rotate(-4deg)` }}>
              <Calendar f={f} />
            </div>
            <Notes f={f} />
          </div>
        </AbsoluteFill>
      )}
      {f >= b(5.75) && f < b(11.5) + 2 && (
        <AbsoluteFill style={{ opacity: qIn }}>
          <div style={{ position: 'absolute', top: 140, width: '100%', opacity: 1 - prog(f, b(9), b(9) + 12) }}>
            <Headline text="But how do you actually practice?" size={88} highlight={['actually']} delay={b(6)} />
          </div>
          <div
            style={{
              position: 'absolute',
              left: 960 - 120,
              top: 560 - 120,
              width: 240,
              height: 240,
              borderRadius: 120,
              background: C.accent,
              border: `6px solid ${C.outline}`,
              display: 'grid',
              placeItems: 'center',
              transform: `scale(${qPop * zoom})`,
              fontFamily: FONT_DISPLAY,
              fontWeight: 800,
              fontSize: 170,
              color: '#fff',
            }}
          >
            <span style={{ opacity: 1 - prog(f, b(9.25), b(10)) }}>?</span>
          </div>
        </AbsoluteFill>
      )}
      {f >= b(10) && (
        <AbsoluteFill style={{ clipPath: `circle(${iris * 120}% at 50% 52%)`, background: C.ground }}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: 1920 * 3, height: 1080, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})` }}>
            {[Alone, Friends, Time].map((P, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: i * 1920,
                  top: 0,
                  width: 1920,
                  height: 1080,
                  overflow: 'hidden',
                  background: C.ground,
                  outline: pull > 0 ? `${10 * pull}px solid ${C.outline}` : undefined,
                }}
              >
                <P f={f - STARTS[i]} at={STARTS[i]} />
              </div>
            ))}
          </div>
        </AbsoluteFill>
      )}
      {f >= b(30) && <AbsoluteFill style={{ background: C.accent, clipPath: `circle(${close * 120}% at 50% 50%)` }} />}
    </AbsoluteFill>
  );
}
