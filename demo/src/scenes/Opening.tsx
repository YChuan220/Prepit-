// Act 1 (0:00–0:18): the pains. One continuous shot: hook → "how do you practice?" → zoom through the question
// mark into a wide strip of three panels the camera pans across → pull back → purple iris closes.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Clock, DeskPerson, Friend } from '../art';
import { Card, Chip, Headline, Icon, usePop } from '../components';
import { kf, prog } from '../motion';
import { C, FONT_DISPLAY } from '../theme';

export const OPENING = 540;

function Notes({ f }: { f: number }) {
  const items = ['Tell me about yourself', 'Why this company?', 'Your top 10 answers'];
  return (
    <div style={{ display: 'flex', gap: 40 }}>
      {items.map((t, i) => {
        const p = prog(f, 40 + i * 8, 62 + i * 8);
        const check = prog(f, 70 + i * 8, 80 + i * 8);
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
  const n = f < 16 ? 9 : f < 26 ? 8 : 7;
  const flip = (f < 26 ? (f % 10) / 10 : prog(f, 26, 34)) as number;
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
        <DeskPerson down={0.9 + Math.sin(f / 8) * 0.1} mood="neutral" />
      </div>
      <Card style={{ position: 'absolute', left: 1020, top: 400, padding: '44px 56px', display: 'flex', flexDirection: 'column', gap: 30 }}>
        <Mark ok f={f} at={14} label="Content" />
        <Mark ok={false} f={f} at={28} label="Eye contact" />
        <Mark ok={false} f={f} at={40} label="Body language" />
      </Card>
    </AbsoluteFill>
  );
}

function Friends({ f, at }: { f: number; at: number }) {
  const say = prog(f, 10, 20);
  const think = prog(f, 32, 44);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 90, left: 0, right: 0 }}>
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
      <div style={{ position: 'absolute', left: 1440, top: 300, opacity: think, transform: `translateY(${(1 - think) * 20}px)` }}>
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
            color: C.muted,
            width: 330,
            lineHeight: 1.2,
          }}
        >
          (…but you never looked up from your notes.)
        </div>
      </div>
      <div style={{ position: 'absolute', left: 1080, top: 960, transform: `scale(${prog(f, 56, 66)}) rotate(-3deg)` }}>
        <Chip bg={C.amber} size={38}>
          An hour gone. Nothing to fix.
        </Chip>
      </div>
    </AbsoluteFill>
  );
}

function Time({ f, at }: { f: number; at: number }) {
  const a = usePop(at);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 90, left: 0, right: 0 }}>
        <Headline text="Short on time. Nobody to tell you how it went." size={78} highlight={['Nobody']} delay={at} />
      </div>
      <div style={{ position: 'absolute', left: 380, top: 330, transform: `scale(${0.9 + a * 0.1})` }}>
        <Clock angle={f * 26} size={520} />
      </div>
      <div style={{ position: 'absolute', left: 1080, top: 430, display: 'flex', flexDirection: 'column', gap: 36 }}>
        <div style={{ transform: `scale(${prog(f, 16, 26)})`, transformOrigin: 'left center' }}>
          <Chip bg={C.amber} size={46}>
            No one free to practise with
          </Chip>
        </div>
        <div style={{ transform: `scale(${prog(f, 34, 44)})`, transformOrigin: 'left center' }}>
          <Chip bg={C.pink} size={46}>
            0 feedback
          </Chip>
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function Opening() {
  const f = useCurrentFrame();
  const qPop = usePop(112, { damping: 9 });

  // Hook (0–120) → question (110–185)
  const hookOut = prog(f, 100, 118);
  const qIn = prog(f, 108, 124);
  const zoom = kf(f, [[150, 1], [184, 34]], (x) => x * x * x);
  // Strip (from 184), revealed by an iris opening out of the purple; the camera pans panel to panel, then pulls back.
  const iris = prog(f, 184, 208);
  const panX = kf(f, [[184, 0], [272, 0], [296, -1920], [372, -1920], [396, -3840]]);
  const pull = prog(f, 462, 494);
  const s = 1 - pull * 0.7;
  const cx = (-panX + 960) * (1 - pull) + 2880 * pull; // strip x at the centre of the screen
  const tx = 960 - s * cx;
  const ty = 540 - s * 540;
  const close = prog(f, 506, 538, (x) => x * x);
  const STARTS = [196, 290, 390];

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      {f < 124 && (
        <AbsoluteFill style={{ opacity: 1 - hookOut, transform: `scale(${1 - hookOut * 0.15})` }}>
          <div style={{ position: 'absolute', top: 120, width: '100%' }}>
            {f < 60 ? <Headline text="Your interview is in 7 days." size={92} highlight={['7', 'days.']} /> : <Headline text="You know what to say." size={92} highlight={['what', 'to', 'say.']} delay={60} />}
          </div>
          <div style={{ position: 'absolute', top: 420, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 80 }}>
            <div style={{ transform: `scale(${prog(f, 0, 14)}) rotate(-4deg)` }}>
              <Calendar f={f} />
            </div>
            <Notes f={f} />
          </div>
        </AbsoluteFill>
      )}
      {f >= 104 && f < 210 && (
        <AbsoluteFill style={{ opacity: qIn }}>
          <div style={{ position: 'absolute', top: 140, width: '100%', opacity: 1 - prog(f, 150, 162) }}>
            <Headline text="But how do you actually practice?" size={88} highlight={['actually']} delay={108} />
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
            <span style={{ opacity: 1 - prog(f, 160, 176) }}>?</span>
          </div>
        </AbsoluteFill>
      )}
      {f >= 184 && (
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
      {f >= 506 && <AbsoluteFill style={{ background: C.accent, clipPath: `circle(${close * 120}% at 50% 50%)` }} />}
    </AbsoluteFill>
  );
}
