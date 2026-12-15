// Illustrations in the site's Playful Geometric style (thick outline, flat fills).
import React from 'react';
import { C, FONT_DISPLAY } from './theme';

const O = C.outline;
const SKIN = '#f6c9a5';
const HAIR = '#3b2b25';

type Mood = 'worried' | 'neutral' | 'happy' | 'thrilled';

/** Head only, 260×260 box. `down` 0..1 = how far the eyes and head drop toward the notes. */
export function Head({ down = 0, mood = 'neutral', skin = SKIN, hair = HAIR, look = 0 }: { down?: number; mood?: Mood; skin?: string; hair?: string; look?: number }) {
  const brow = mood === 'worried' ? 1 : 0;
  const mouth =
    mood === 'happy'
      ? 'M100 166 Q130 190 160 166'
      : mood === 'thrilled'
        ? 'M98 160 Q130 206 162 160 Z'
        : mood === 'worried'
          ? 'M108 172 Q130 164 152 172'
          : 'M110 170 L150 170';
  return (
    <g transform={`translate(0 ${down * 8}) rotate(${down * 6} 130 240)`}>
      <circle cx={130} cy={130} r={104} fill={skin} stroke={O} strokeWidth={6} />
      <path d="M26 124 Q30 22 130 22 Q230 22 234 124 Q198 72 130 72 Q62 72 26 124Z" fill={hair} stroke={O} strokeWidth={6} strokeLinejoin="round" />
      <path d={`M74 ${100 + brow * 6} Q92 ${92} 110 ${98 - brow * 4}`} fill="none" stroke={O} strokeWidth={6} strokeLinecap="round" />
      <path d={`M150 ${98 - brow * 4} Q168 ${92} 186 ${100 + brow * 6}`} fill="none" stroke={O} strokeWidth={6} strokeLinecap="round" />
      {mood === 'thrilled' ? (
        <>
          <path d="M80 132 Q94 116 108 132" fill="none" stroke={O} strokeWidth={6} strokeLinecap="round" />
          <path d="M152 132 Q166 116 180 132" fill="none" stroke={O} strokeWidth={6} strokeLinecap="round" />
        </>
      ) : (
        [94, 166].map((x) => (
          <g key={x}>
            <circle cx={x} cy={132} r={18} fill="#fff" stroke={O} strokeWidth={5} />
            <circle cx={x + look * 6} cy={132 + down * 9} r={8.5} fill={O} />
          </g>
        ))
      )}
      <path d={mouth} fill={mood === 'thrilled' ? '#fff' : 'none'} stroke={O} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx={66} cy={160} rx={13} ry={8} fill="#f39ab8" opacity={0.75} />
      <ellipse cx={194} cy={160} rx={13} ry={8} fill="#f39ab8" opacity={0.75} />
    </g>
  );
}

/** Upper body behind a desk with notes. 520×520 box. */
export function DeskPerson({ down = 0, mood = 'neutral' as Mood, shirt = C.accent, sweat = 0, notes = true }) {
  return (
    <svg width="100%" height="100%" viewBox="0 0 520 520">
      <rect x={120} y={300} width={280} height={170} rx={80} fill={shirt} stroke={O} strokeWidth={6} />
      <path d="M220 300 L260 350 L300 300" fill={C.panel} stroke={O} strokeWidth={6} strokeLinejoin="round" />
      <g transform="translate(130 70)">
        <Head down={down} mood={mood} />
        <path d="M236 70 Q248 92 236 102 Q224 92 236 70Z" fill="#bfe8ff" stroke={O} strokeWidth={4} opacity={sweat} transform={`translate(0 ${sweat * 10})`} />
      </g>
      <rect x={10} y={420} width={500} height={90} rx={18} fill={C.amber} stroke={O} strokeWidth={6} />
      {notes && (
        <g transform="rotate(-6 300 420)">
          <rect x={250} y={392} width={150} height={66} rx={8} fill="#fff" stroke={O} strokeWidth={5} />
          {[408, 424, 440].map((y, i) => (
            <line key={y} x1={266} x2={384 - i * 22} y1={y} y2={y} stroke={O} strokeWidth={4} strokeLinecap="round" opacity={0.35} />
          ))}
        </g>
      )}
      <circle cx={150} cy={432} r={30} fill={SKIN} stroke={O} strokeWidth={6} />
      <circle cx={370} cy={432} r={30} fill={SKIN} stroke={O} strokeWidth={6} />
    </svg>
  );
}

/** A simple standing friend, 360×400. */
export function Friend({ mood = 'happy' as Mood }) {
  return (
    <svg width="100%" height="100%" viewBox="0 0 360 400">
      <rect x={70} y={240} width={220} height={150} rx={70} fill={C.mint} stroke={O} strokeWidth={6} />
      <g transform="translate(50 20) scale(1)">
        <Head mood={mood} skin="#e8b48f" hair="#6b3f2a" />
      </g>
    </svg>
  );
}

export function Clock({ angle = 0, size = 300 }: { angle?: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200">
      <circle cx={100} cy={106} r={84} fill={C.panel} stroke={O} strokeWidth={7} />
      <rect x={84} y={6} width={32} height={18} rx={6} fill={C.pink} stroke={O} strokeWidth={5} />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1={100} y1={32} x2={100} y2={i % 3 ? 40 : 46} stroke={O} strokeWidth={5} strokeLinecap="round" transform={`rotate(${i * 30} 100 106)`} />
      ))}
      <line x1={100} y1={106} x2={100} y2={62} stroke={O} strokeWidth={8} strokeLinecap="round" transform={`rotate(${angle / 12} 100 106)`} />
      <line x1={100} y1={106} x2={100} y2={44} stroke={C.accent} strokeWidth={6} strokeLinecap="round" transform={`rotate(${angle} 100 106)`} />
      <circle cx={100} cy={106} r={9} fill={O} />
    </svg>
  );
}

/**
 * "Your camera": the user as the webcam sees them, with the face points, gaze ray and hand box Prep! reads.
 * down 0..1, gesture 0..1 (hand raised and moving), t = frame for small motion.
 */
export function WebcamView({ down = 0, gesture = 0, t = 0 }: { down?: number; gesture?: number; t?: number }) {
  const dots: [number, number][] = [
    [70, 132], [94, 116], [118, 132], [94, 148], [142, 132], [166, 116], [190, 132], [166, 148],
    [130, 150], [130, 168], [108, 186], [130, 196], [152, 186], [52, 150], [208, 150], [74, 210], [186, 210], [130, 232],
  ];
  const wave = Math.sin(t / 5) * 10 * gesture;
  const handY = 330 - gesture * 70;
  return (
    <svg width="100%" height="100%" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice">
      <rect x={-200} width={800} height={400} fill="#dfe6f3" />
      <rect x={-200} y={300} width={800} height={100} fill="#cdd6e6" />
      <rect x={80} y={300} width={240} height={140} rx={70} fill={C.accent} stroke={O} strokeWidth={6} />
      <g transform="translate(70 40)">
        <Head down={down} mood={down > 0.5 ? 'worried' : 'happy'} />
        <g transform={`translate(0 ${down * 8})`}>
          {dots.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y + down * 6} r={4.5} fill={C.mint} stroke={O} strokeWidth={1.5} />
          ))}
        </g>
      </g>
      {/* gaze ray: straight at the camera, or down at the notes */}
      <g opacity={0.9}>
        <line x1={200} y1={175 + down * 15} x2={200} y2={down > 0.5 ? 380 : 175} stroke={down > 0.5 ? C.pink : C.mint} strokeWidth={6} strokeDasharray="10 8" strokeLinecap="round" />
        <circle cx={200} cy={down > 0.5 ? 380 : 175} r={down > 0.5 ? 0 : 16} fill="none" stroke={C.mint} strokeWidth={5} />
      </g>
      {/* hand */}
      <g transform={`translate(${296 + wave} ${handY}) rotate(${wave})`}>
        <circle r={34} fill={SKIN} stroke={O} strokeWidth={6} />
        <rect x={-52} y={-52} width={104} height={104} rx={14} fill="none" stroke={gesture > 0.5 ? C.mint : C.amber} strokeWidth={5} strokeDasharray="12 8" />
      </g>
    </svg>
  );
}

/** The phone with the offer. The notification grows out past the phone's edges as it opens; `pulse` bumps it. */
export function OfferPhone({ open = 1, pulse = 0 }: { open?: number; pulse?: number }) {
  return (
    <div
      style={{
        width: 330,
        height: 600,
        borderRadius: 56,
        background: C.ink,
        border: `6px solid ${O}`,
        boxShadow: `14px 14px 0 0 ${O}`,
        padding: 18,
        position: 'relative',
      }}
    >
      <div style={{ width: '100%', height: '100%', borderRadius: 40, background: C.selection, overflow: 'hidden', position: 'relative' }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 64, color: C.ink, textAlign: 'center', marginTop: 70 }}>9:41</div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 32 - 66 * open,
          right: 32 - 66 * open,
          top: 196,
          background: C.panel,
          border: `6px solid ${O}`,
          borderRadius: 28,
          padding: '20px 24px 22px',
          boxShadow: `10px 10px 0 0 ${O}`,
          transform: `translateY(${(1 - open) * -60}px) scale(${(0.85 + open * 0.15) * (1 + 0.07 * pulse)})`,
          opacity: open,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ background: C.mint, border: `4px solid ${O}`, borderRadius: 999, padding: '3px 14px', fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 20, letterSpacing: '0.08em', color: C.ink }}>
            OFFER
          </span>
          <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 18, color: C.muted, letterSpacing: '0.08em' }}>MAIL · NOW</span>
        </div>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 36, color: C.ink, marginTop: 12, lineHeight: 1.08 }}>We’d love to have you!</div>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 28, color: C.accent, marginTop: 12, lineHeight: 1.1 }}>Marketing Associate</div>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 21, color: C.muted, marginTop: 4 }}>Starting in March.</div>
      </div>
    </div>
  );
}

/** Person celebrating, arms up, 420×520. */
export function Celebrate({ lift = 1 }: { lift?: number }) {
  const arm = 70 * lift;
  return (
    <svg width="100%" height="100%" viewBox="0 0 420 520">
      <g transform={`rotate(${arm} 120 320)`}>
        <rect x={40} y={300} width={100} height={44} rx={22} fill={C.ink} stroke={O} strokeWidth={6} />
        <circle cx={40} cy={322} r={28} fill={SKIN} stroke={O} strokeWidth={6} />
      </g>
      <g transform={`rotate(${-arm} 300 320)`}>
        <rect x={280} y={300} width={100} height={44} rx={22} fill={C.ink} stroke={O} strokeWidth={6} />
        <circle cx={380} cy={322} r={28} fill={SKIN} stroke={O} strokeWidth={6} />
      </g>
      <rect x={90} y={290} width={240} height={230} rx={70} fill={C.ink} stroke={O} strokeWidth={6} />
      <path d="M180 290 L210 360 L240 290" fill={C.panel} stroke={O} strokeWidth={6} strokeLinejoin="round" />
      <path d="M202 330 L210 380 L218 330 Z" fill={C.pink} stroke={O} strokeWidth={4} strokeLinejoin="round" />
      <g transform="translate(80 40)">
        <Head mood="thrilled" />
      </g>
    </svg>
  );
}
