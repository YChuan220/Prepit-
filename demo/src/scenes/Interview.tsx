import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Chip, Headline, Icon, ramp, usePop } from '../components';
import { C, FONT_DISPLAY } from '../theme';

const SKIN = '#f6c9a5';
const HAIR = '#3b2b25';
const O = C.outline;

/** One headline that pops in at `from` and fades out at `to`. */
function Beat({ from, to, text, highlight }: { from: number; to: number; text: string; highlight?: string[] }) {
  const f = useCurrentFrame();
  if (f < from - 1 || f > to + 1) return null;
  const out = 1 - ramp(f, to - 8, to);
  return (
    <div style={{ position: 'absolute', top: 110, width: '100%', opacity: out }}>
      <Headline text={text} delay={from} size={84} highlight={highlight} />
    </div>
  );
}

function Candidate({ down }: { down: number }) {
  const f = useCurrentFrame();
  const sweat = ramp(f, 60, 72);
  return (
    <svg width={560} height={560} viewBox="0 0 520 520">
      {/* body */}
      <rect x={120} y={300} width={280} height={170} rx={80} fill={C.accent} stroke={O} strokeWidth={6} />
      <path d="M220 300 L260 350 L300 300" fill={C.panel} stroke={O} strokeWidth={6} strokeLinejoin="round" />
      {/* head, tilting down toward the notes */}
      <g transform={`translate(0 ${down * 10}) rotate(${down * 7} 260 300)`}>
        <circle cx={260} cy={205} r={108} fill={SKIN} stroke={O} strokeWidth={6} />
        <path d="M152 200 Q156 92 260 92 Q364 92 368 200 Q332 146 260 146 Q188 146 152 200Z" fill={HAIR} stroke={O} strokeWidth={6} strokeLinejoin="round" />
        {/* worried brows */}
        <path d={`M200 ${178 + down * 4} Q220 ${170} 240 ${176 - down * 2}`} fill="none" stroke={O} strokeWidth={6} strokeLinecap="round" />
        <path d={`M280 ${176 - down * 2} Q300 ${170} 320 ${178 + down * 4}`} fill="none" stroke={O} strokeWidth={6} strokeLinecap="round" />
        {[222, 298].map((x) => (
          <g key={x}>
            <circle cx={x} cy={214} r={19} fill="#fff" stroke={O} strokeWidth={5} />
            <circle cx={x} cy={214 + down * 9} r={9} fill={O} />
          </g>
        ))}
        <path d={`M238 ${270 + down * 2} Q260 ${264} 282 ${270 + down * 2}`} fill="none" stroke={O} strokeWidth={6} strokeLinecap="round" />
        <ellipse cx={192} cy={248} rx={14} ry={8} fill="#f39ab8" opacity={0.7} />
        <ellipse cx={328} cy={248} rx={14} ry={8} fill="#f39ab8" opacity={0.7} />
        <path
          d="M368 150 Q380 172 368 182 Q356 172 368 150Z"
          fill="#bfe8ff"
          stroke={O}
          strokeWidth={4}
          style={{ opacity: sweat, transform: `translateY(${sweat * 10}px)` }}
        />
      </g>
      {/* desk + notes */}
      <rect x={10} y={420} width={500} height={90} rx={18} fill={C.amber} stroke={O} strokeWidth={6} />
      <g transform="rotate(-6 300 420)">
        <rect x={250} y={392} width={150} height={66} rx={8} fill="#fff" stroke={O} strokeWidth={5} />
        {[408, 424, 440].map((y, i) => (
          <line key={y} x1={266} x2={384 - i * 22} y1={y} y2={y} stroke={O} strokeWidth={4} strokeLinecap="round" opacity={0.35} />
        ))}
      </g>
      {/* hands resting, not moving */}
      <circle cx={150} cy={432} r={30} fill={SKIN} stroke={O} strokeWidth={6} />
      <circle cx={370} cy={432} r={30} fill={SKIN} stroke={O} strokeWidth={6} />
    </svg>
  );
}

function Friend() {
  const p = usePop(98);
  const bubble = usePop(110, { damping: 10 });
  return (
    <div style={{ position: 'relative', transform: `translateY(${(1 - p) * 220}px)`, opacity: p }}>
      <div
        style={{
          position: 'absolute',
          left: -40,
          top: -170,
          transform: `scale(${bubble}) rotate(-3deg)`,
          transformOrigin: '30% 100%',
          background: C.panel,
          border: `5px solid ${O}`,
          borderRadius: 30,
          boxShadow: `8px 8px 0 0 ${O}`,
          padding: '22px 34px',
          fontFamily: FONT_DISPLAY,
          fontWeight: 800,
          fontSize: 50,
          color: C.ink,
          whiteSpace: 'nowrap',
        }}
      >
        “Looked good!”
      </div>
      <svg width={360} height={380} viewBox="0 0 360 380">
        <rect x={70} y={230} width={220} height={140} rx={70} fill={C.mint} stroke={O} strokeWidth={6} />
        <circle cx={180} cy={150} r={88} fill="#e8b48f" stroke={O} strokeWidth={6} />
        <path d="M94 150 Q92 60 180 58 Q270 60 266 150 Q250 104 180 104 Q120 104 94 150Z" fill="#6b3f2a" stroke={O} strokeWidth={6} strokeLinejoin="round" />
        <path d="M140 150 Q150 140 160 150 M200 150 Q210 140 220 150" fill="none" stroke={O} strokeWidth={6} strokeLinecap="round" />
        <path d="M150 190 Q180 214 210 190" fill="none" stroke={O} strokeWidth={6} strokeLinecap="round" />
      </svg>
    </div>
  );
}

const MISSED = [
  { label: 'Eyes on the notes', icon: 'eye' as const, bg: C.pink, x: 210, y: 470 },
  { label: 'Hands frozen', icon: 'hand' as const, bg: C.amber, x: 900, y: 560 },
];

export function Interview() {
  const f = useCurrentFrame();
  const down = interpolate(f, [24, 44, 130, 140, 150, 270], [0, 1, 1, 0.5, 1, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const shiftX = interpolate(f, [90, 115], [0, -180], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill>
      <Beat from={0} to={95} text="Then the interview starts." highlight={['interview']} />
      <Beat from={98} to={182} text="Your practice partner says it looked good." highlight={['good.']} />
      <Beat from={185} to={272} text="But nobody tells you what they actually saw." highlight={['saw.']} />
      <div style={{ position: 'absolute', left: 680 + shiftX, top: 380 }}>
        <Candidate down={down} />
      </div>
      <div style={{ position: 'absolute', left: 1300, top: 600 }}>
        <Friend />
      </div>
      {MISSED.map((m, i) => (
        <MissedChip key={m.label} i={i} {...m} shiftX={shiftX} />
      ))}
    </AbsoluteFill>
  );
}

function MissedChip({ i, label, icon, bg, x, y, shiftX }: (typeof MISSED)[number] & { i: number; shiftX: number }) {
  const p = usePop(200 + i * 10, { damping: 10 });
  return (
    <div style={{ position: 'absolute', left: x + shiftX + 180, top: y, transform: `scale(${p}) rotate(${i % 2 ? 3 : -3}deg)`, opacity: p }}>
      <Chip bg={bg} size={34} icon={<Icon name={icon} size={36} />}>
        {label}
      </Chip>
    </div>
  );
}
