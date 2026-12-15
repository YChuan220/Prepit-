import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { BrowserFrame, Card, Headline, Icon, ICONS, Tile, usePop } from '../components';
import { C, FONT_DISPLAY } from '../theme';
import { SCENES } from '../timeline';
import room from '../../public/room/room.json';

const FRAMES: { n: number; t: number }[] = room.frames;
const M = room.marks as Record<'start' | 'waiting' | 'answer' | 'eyesOn' | 'end', number>;

// Scene time → recording time: play from a little before the question until the end, slightly sped up.
const T0 = Math.max(0, M.waiting - 2000);
const ROOM_FRAMES = SCENES.find((s) => s.id === 'room')!.frames;
const SPEED = (M.end - 300 - T0) / ((ROOM_FRAMES / 30) * 1000);
const recAt = (f: number) => T0 + (f / 30) * 1000 * SPEED;
const sceneAt = (t: number) => ((t - T0) / SPEED / 1000) * 30;

function frameAt(t: number) {
  let lo = 0;
  let hi = FRAMES.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (FRAMES[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return FRAMES[lo].n;
}

function Callout({ at, icon, bg, title, body }: { at: number; icon: keyof typeof ICONS; bg: string; title: string; body: string }) {
  const p = usePop(at, { damping: 12 });
  return (
    <div style={{ opacity: p, transform: `translateX(${(1 - p) * 120}px)` }}>
      <Card style={{ width: 380, padding: '26px 28px', display: 'flex', gap: 20, alignItems: 'flex-start' }} shadowSize={8}>
        <Tile bg={bg} size={70}>
          <Icon name={icon} size={38} />
        </Tile>
        <div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 30, lineHeight: 1.1, color: C.ink }}>{title}</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 24, lineHeight: 1.3, color: C.muted, marginTop: 8 }}>{body}</div>
        </div>
      </Card>
    </div>
  );
}

export function Room() {
  const f = useCurrentFrame();
  const frame = usePop(0, { damping: 16 });
  const answerAt = sceneAt(M.answer);
  const eyesOnAt = sceneAt(M.eyesOn);
  const n = frameAt(recAt(f));
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 80, top: 40 }}>
        <Headline text="Practice with an interviewer who reacts." size={64} align="left" highlight={['reacts.']} />
      </div>
      <div style={{ position: 'absolute', left: 80, top: 150, transform: `translateY(${(1 - frame) * 80}px)`, opacity: frame }}>
        <BrowserFrame width={1340} url="prepit-xi.vercel.app/room">
          <Img
            src={staticFile(`room/${String(n).padStart(4, '0')}.jpg`)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </BrowserFrame>
      </div>
      <div style={{ position: 'absolute', left: 1480, top: 170, display: 'flex', flexDirection: 'column', gap: 34 }}>
        <Callout at={20} icon="target" bg={C.amber} title="Real interview questions" body="Shown as text, one at a time." />
        <Callout at={answerAt + 30} icon="eyeOff" bg={C.pink} title="Eyes on your notes" body="The interviewer frowns." />
        <Callout at={eyesOnAt + 45} icon="eye" bg={C.mint} title="Eye contact and gestures" body="A smile and a nod." />
      </div>
    </AbsoluteFill>
  );
}
