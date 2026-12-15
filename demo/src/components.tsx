import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPB } from './beat';
import { BORDER, C, FONT_DISPLAY, FONT_READING, shadow } from './theme';

/** Spring from 0 to 1 starting at `delay` frames. */
export function usePop(delay = 0, config: { damping?: number; stiffness?: number; mass?: number } = {}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping: 13, stiffness: 150, ...config } });
}

/** 0→1 over [a, b] frames, clamped. */
export const ramp = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

/** Fades a scene in and out so cuts are soft. */
export function SceneShell({ frames, children, bg = C.ground }: { frames: number; children: React.ReactNode; bg?: string }) {
  const f = useCurrentFrame();
  const o = Math.min(ramp(f, 0, 8), 1 - ramp(f, frames - 8, frames));
  return (
    <AbsoluteFill style={{ background: bg, overflow: 'hidden' }}>
      <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
}

export function Card({ children, style, shadowSize = 10 }: { children?: React.ReactNode; style?: React.CSSProperties; shadowSize?: number }) {
  return (
    <div
      style={{
        background: C.panel,
        border: `${BORDER}px solid ${C.outline}`,
        borderRadius: 32,
        boxShadow: shadow(shadowSize),
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** A headline whose words pop in one after another (a sixteenth note apart by default). */
export function Headline({
  text,
  delay = 0,
  size = 84,
  color = C.ink,
  align = 'center',
  stagger = FPB / 4,
  style,
  highlight,
}: {
  text: string;
  delay?: number;
  size?: number;
  color?: string;
  align?: 'left' | 'center';
  stagger?: number;
  style?: React.CSSProperties;
  highlight?: string[];
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(' ');
  return (
    <div
      style={{
        fontFamily: FONT_DISPLAY,
        fontWeight: 800,
        fontSize: size,
        lineHeight: 1.08,
        letterSpacing: '-0.025em',
        color,
        textAlign: align,
        ...style,
      }}
    >
      {words.map((w, i) => {
        const p = spring({ frame: frame - delay - i * stagger, fps, config: { damping: 14, stiffness: 170 } });
        const hl = highlight?.includes(w.replace(/[.,!?]/g, ''));
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              marginRight: '0.24em',
              opacity: p,
              transform: `translateY(${(1 - p) * 0.45 * size}px)`,
              color: hl ? C.accent : undefined,
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
}

export function Sub({ children, size = 34, style }: { children: React.ReactNode; size?: number; style?: React.CSSProperties }) {
  return (
    <div style={{ fontFamily: FONT_READING, fontSize: size, lineHeight: 1.4, color: C.muted, ...style }}>{children}</div>
  );
}

/** Pill label, like the site's chips. */
export function Chip({
  children,
  bg = C.mint,
  size = 30,
  style,
  icon,
}: {
  children: React.ReactNode;
  bg?: string;
  size?: number;
  style?: React.CSSProperties;
  icon?: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12,
        padding: `${size * 0.38}px ${size * 0.8}px`,
        borderRadius: 999,
        background: bg,
        border: `${BORDER - 1}px solid ${C.outline}`,
        boxShadow: shadow(6),
        fontFamily: FONT_DISPLAY,
        fontWeight: 700,
        fontSize: size,
        color: C.ink,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {icon}
      {children}
    </div>
  );
}

/** Rounded square icon tile. */
export function Tile({ bg, size = 96, children, style }: { bg: string; size?: number; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background: bg,
        border: `${BORDER}px solid ${C.outline}`,
        display: 'grid',
        placeItems: 'center',
        flex: 'none',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** The Prep! mark: purple tile with a white P and a hard shadow. */
export function Logo({ size = 200 }: { size?: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.24,
        background: C.accent,
        border: `${size * 0.035}px solid ${C.outline}`,
        boxShadow: `${size * 0.07}px ${size * 0.07}px 0 0 ${C.outline}`,
        display: 'grid',
        placeItems: 'center',
        color: '#fff',
        fontFamily: FONT_DISPLAY,
        fontWeight: 800,
        fontSize: size * 0.56,
      }}
    >
      P
    </div>
  );
}

/** Browser window around real product footage (screenshots are 1440×900 CSS px at 2×). */
export function BrowserFrame({
  width,
  url = 'letsprepit.vercel.app',
  children,
  style,
}: {
  width: number;
  url?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  const bar = 54;
  const h = (width - BORDER * 2) * (900 / 1440);
  return (
    <div
      style={{
        width,
        background: C.panel,
        border: `${BORDER}px solid ${C.outline}`,
        borderRadius: 26,
        boxShadow: shadow(14),
        overflow: 'hidden',
        ...style,
      }}
    >
      <div
        style={{
          height: bar,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '0 22px',
          borderBottom: `${BORDER - 1}px solid ${C.outline}`,
          background: C.ground,
        }}
      >
        {[C.pink, C.amber, C.mint].map((c) => (
          <span key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c, border: `3px solid ${C.outline}` }} />
        ))}
        <div
          style={{
            marginLeft: 18,
            flex: 1,
            maxWidth: 560,
            height: 32,
            borderRadius: 16,
            background: C.slate,
            display: 'flex',
            alignItems: 'center',
            padding: '0 18px',
            fontFamily: FONT_READING,
            fontSize: 19,
            color: C.muted,
          }}
        >
          {url}
        </div>
      </div>
      <div style={{ position: 'relative', width: '100%', height: h, overflow: 'hidden' }}>{children}</div>
    </div>
  );
}

/** A captured screenshot filling its box. */
export function Shot({ name, style }: { name: string; style?: React.CSSProperties }) {
  return <Img src={staticFile(`shots/${name}.jpg`)} style={{ width: '100%', display: 'block', ...style }} />;
}

/** Scattered geometric confetti like the congrats page. */
export function Confetti({ delay = 0, items }: { delay?: number; items: { x: number; y: number; c: string; s: number; shape: 'circle' | 'square' | 'pill'; r?: number }[] }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      {items.map((it, i) => {
        const p = spring({ frame: frame - delay - i * 2, fps, config: { damping: 10, stiffness: 140 } });
        const float = Math.sin((frame + i * 20) / 22) * 8;
        const common: React.CSSProperties = {
          position: 'absolute',
          left: it.x,
          top: it.y + float,
          background: it.c,
          border: `4px solid ${C.outline}`,
          transform: `scale(${p}) rotate(${(it.r ?? 0) + (1 - p) * 90}deg)`,
        };
        const shape: React.CSSProperties =
          it.shape === 'circle'
            ? { width: it.s, height: it.s, borderRadius: it.s }
            : it.shape === 'square'
              ? { width: it.s, height: it.s, borderRadius: it.s * 0.22 }
              : { width: it.s * 1.8, height: it.s * 0.8, borderRadius: it.s };
        return <div key={i} style={{ ...common, ...shape }} />;
      })}
    </>
  );
}

/* ---------- icons (Lucide paths, 24×24, stroke) ---------- */
export function Icon({ name, size = 48, color = C.ink, stroke = 2.2 }: { name: keyof typeof ICONS; size?: number; color?: string; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  );
}
const eyePath = 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0';
export const ICONS = {
  check: <path d="M20 6 9 17l-5-5" />,
  eye: (
    <>
      <path d={eyePath} />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d={eyePath} />
      <circle cx="12" cy="12" r="3" />
      <path d="m3 3 18 18" />
    </>
  ),
  shield: (
    <>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  zap: (
    <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  hand: (
    <>
      <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" />
      <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
      <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </>
  ),
  cloudOff: (
    <>
      <path d="m2 2 20 20" />
      <path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193" />
      <path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07" />
    </>
  ),
  laptop: (
    <path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z M20.054 15.987H3.946" />
  ),
  arrowRight: (
    <>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </>
  ),
};
