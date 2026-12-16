// Act 2 (6 bars): purple → Prep! → a 3D-tilted browser rises into the one-on-one room → the camera card slides in
// and a magnifier follows the HUD: looking down at notes, then eyes up and gesturing while the interviewer reacts →
// the frame settles back to the centre for Result to flip it over. Starts on the first beat of the main section;
// timings in beats (b(n)).
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { WebcamView } from '../art';
import { BrowserFrame, Card, Chip, Headline, Icon, usePop } from '../components';
import { b } from '../beat';
import { kf, prog } from '../motion';
import { clickAt, mark, Rec } from '../recs';
import { C, FONT_DISPLAY, FONT_READING } from '../theme';

/** Frame content height for a BrowserFrame of width w. */
export const contentH = (w: number) => (w - 10) * 0.625;
export const frameH = (w: number) => contentH(w) + 64;

/** A caption that slides up into view and out again. */
export function Caption({ f, from, to, text, highlight, top = 46, size = 64 }: { f: number; from: number; to: number; text: string; highlight?: string[]; top?: number; size?: number }) {
  if (f < from - 1 || f > to + 1) return null;
  const out = prog(f, to - 10, to);
  return (
    <div style={{ position: 'absolute', top, left: 0, right: 0, opacity: 1 - out, transform: `translateY(${-out * 30}px)` }}>
      <Headline text={text} size={size} highlight={highlight} delay={from} />
    </div>
  );
}

export function RoomAct() {
  const f = useCurrentFrame();
  const M = { start: mark('oneonone', 'start') || 300, waiting: mark('oneonone', 'waiting'), answer: mark('oneonone', 'answer'), eyesOn: mark('oneonone', 'eyesOn'), end: mark('oneonone', 'end') };
  // Recording time for this frame (sped up through the question, about real time while answering). The click on
  // "answer" lands on beat 9, eyes come up on beat 14.
  const t = kf(
    f,
    [
      [b(4.5), 0],
      [b(7), M.waiting - 300],
      [b(9), clickAt('oneonone', 'answer') || M.answer],
      [b(14), M.eyesOn],
      [b(24), Math.min(M.end - 200, M.eyesOn + 5000)],
    ],
    (x) => x,
  );
  const down = t > M.answer + 300 && t < M.eyesOn + 400 ? 1 : 0;
  const downS = kf(t, [[M.answer, 0], [M.answer + 600, 1], [M.eyesOn, 1], [M.eyesOn + 700, 0]]);

  /* brand */
  const logo = usePop(0, { damping: 9 });
  const word = usePop(b(0.75));
  const tag = prog(f, b(1.5), b(1.5) + 14);
  const curtain = prog(f, b(3), b(4.5)); // purple slides up and away
  /* frame */
  const rise = prog(f, b(3.25), b(5.5));
  // (Felix 12/16: the frames sat too low; they now end ~100 px above the bottom)
  const left = kf(f, [[0, 340], [b(6), 340], [b(7.5), 70], [b(20), 70], [b(21.5), 340]]);
  const width = kf(f, [[0, 1240], [b(6), 1240], [b(7.5), 1140], [b(20), 1140], [b(21.5), 1240]]);
  const top = kf(f, [[0, 150], [b(6), 150], [b(7.5), 170], [b(20), 170], [b(21.5), 150]]);
  const tiltX = (1 - rise) * 38;
  const push = 1;
  /* camera card + magnifier */
  const cam = prog(f, b(6), b(7.5)) - prog(f, b(19.5), b(21));
  const lens = prog(f, b(8), b(8) + 16) - prog(f, b(19), b(20));
  const ch = contentH(width);

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      <Caption f={f} from={b(5.5)} to={b(14)} text="Your camera reads your eye contact and gestures…" highlight={['eye', 'contact', 'gestures…']} size={58} />
      <Caption f={f} from={b(14)} to={b(22)} text="…and the interviewer reacts, like a real one." highlight={['reacts,']} size={58} />

      {/* the room */}
      <div style={{ position: 'absolute', inset: 0, perspective: 2200 }}>
        <div
          style={{
            position: 'absolute',
            left,
            top: top + (1 - rise) * 700,
            transform: `rotateX(${tiltX}deg) rotateZ(${(1 - rise) * -6}deg)`,
            transformOrigin: '50% 100%',
            opacity: rise > 0 ? 1 : 0,
          }}
        >
          <BrowserFrame width={width} url="letsprepit.vercel.app/room">
            <div style={{ position: 'absolute', inset: 0, transform: `scale(${push})`, transformOrigin: '50% 40%' }}>
              <Rec name="oneonone" t={t} cursor={f < b(20)} />
            </div>
          </BrowserFrame>
          {/* magnifier over the HUD pills */}
          {lens > 0 && (
            <div
              style={{
                position: 'absolute',
                left: width * 0.03,
                top: 64 + ch * 0.4,
                width: 380,
                height: 380,
                borderRadius: '50%',
                overflow: 'hidden',
                border: `7px solid ${C.outline}`,
                boxShadow: `10px 10px 0 0 ${C.outline}`,
                transform: `scale(${lens})`,
                background: C.panel,
              }}
            >
              <div style={{ position: 'absolute', width: width * 2.6, height: ch * 2.6, left: 190 - width * 2.6 * 0.075, top: 150 - ch * 2.6 * 0.033 }}>
                <Rec name="oneonone" t={t} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* "your camera" */}
      {cam > 0 && (
        <div style={{ position: 'absolute', left: 1290 + (1 - cam) * 700, top: 190, width: 560 }}>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 22px', borderBottom: `5px solid ${C.outline}`, background: C.ground }}>
              <span style={{ width: 16, height: 16, borderRadius: 8, background: '#ff5a5a', border: `3px solid ${C.outline}` }} />
              <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 26, color: C.ink }}>Your camera</span>
              <span style={{ marginLeft: 'auto', fontFamily: FONT_READING, fontSize: 20, color: C.muted }}>on this device only</span>
            </div>
            <div style={{ width: '100%', height: 470 }}>
              <WebcamView down={downS} gesture={1 - downS} t={f} />
            </div>
          </Card>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 30 }}>
            <Chip bg={down ? C.pink : C.mint} size={30} icon={<Icon name={down ? 'eyeOff' : 'eye'} size={32} />}>
              {down ? 'Looking down at notes' : 'Eyes on the interviewer'}
            </Chip>
            <Chip bg={down ? C.amber : C.mint} size={30} icon={<Icon name="hand" size={32} />}>
              {down ? 'Hands still' : 'Gesturing'}
            </Chip>
          </div>
        </div>
      )}

      {/* brand on purple, then the purple slides away */}
      {f < b(4.5) + 4 && (
        <AbsoluteFill style={{ background: C.accent, transform: `translateY(${-curtain * 110}%)`, borderBottom: `8px solid ${C.outline}`, alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 44 }}>
            <div style={{ transform: `scale(${logo}) rotate(${(1 - logo) * -30}deg)` }}>
              <div style={{ width: 190, height: 190, borderRadius: 46, background: C.panel, border: `7px solid ${C.outline}`, boxShadow: `13px 13px 0 0 ${C.outline}`, display: 'grid', placeItems: 'center', fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 110, color: C.accent }}>P</div>
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 180, color: '#fff', letterSpacing: '-0.04em', opacity: word, transform: `translateX(${(1 - word) * 60}px)` }}>Prep!</div>
          </div>
          <div style={{ marginTop: 50, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 56, color: '#fff', opacity: tag, transform: `translateY(${(1 - tag) * 20}px)` }}>
            A practice room that tells you the truth.
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}
