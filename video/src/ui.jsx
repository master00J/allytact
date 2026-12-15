// Bouwstenen voor alle scènes: kleuren en lettertypes van Allytact, achtergronden en beweging.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont } from '@remotion/fonts';
import { icons } from 'lucide';

loadFont({ family: 'Inter', url: staticFile('fonts/inter.woff2'), weight: '100 900' });
loadFont({ family: 'Source', url: staticFile('fonts/serif.woff2'), weight: '200 900' });

export const C = {
  ink: '#090f19', deep: '#05080e', panel: '#111b2b', panel2: '#192538', line: '#ffffff1a',
  text: '#f7f8fb', mute: '#a9b5c8', gold: '#edc47a', goldDeep: '#c9a15a', red: '#e0563f', redSoft: '#ff8880', green: '#68d5ad', blue: '#7aa2ff'
};
export const SERIF = 'Source, Georgia, serif';
export const SANS = 'Inter, system-ui, sans-serif';
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const EASE = Easing.bezier(0.16, 1, 0.3, 1);
export const p = (frame, start, dur = 18, ease = EASE) => interpolate(frame, [start, start + dur], [0, 1], { ...clamp, easing: ease });
export const shot = (lang, name) => staticFile('shots/' + lang + '/' + name + '.png');
export const num = (lang, n) => Math.round(n).toLocaleString(lang === 'nl' ? 'nl-NL' : 'en-US');

// Lucide-pictogram, dezelfde set als de website.
export function Icon({ name, size = 28, color = 'currentColor', stroke = 1.8, style }) {
  const node = icons[name] || [];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style}>
      {node.map(([tag, attrs], i) => React.createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}

// Opkomen: van onder, met vervaging die wegtrekt.
export function Reveal({ at = 0, dur = 20, y = 34, blur = 10, children, style }) {
  const frame = useCurrentFrame();
  const k = p(frame, at, dur);
  return <div style={{ opacity: k, transform: `translateY(${(1 - k) * y}px)`, filter: blur ? `blur(${(1 - k) * blur}px)` : undefined, ...style }}>{children}</div>;
}

// Opstijgende gouden vonken, elke keer op dezelfde plek.
export function Embers({ count = 46, seed = 'e', opacity = 1, color = C.gold }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ opacity, pointerEvents: 'none' }}>
      {Array.from({ length: count }, (_, i) => {
        const speed = 0.6 + random(seed + 's' + i) * 1.6;
        const size = 2 + random(seed + 'z' + i) * 4;
        const x = random(seed + 'x' + i) * width + Math.sin((frame + i * 40) / (40 + i)) * 30;
        const y = height + 40 - ((random(seed + 'y' + i) * (height + 80) + frame * speed) % (height + 80));
        const flicker = 0.35 + 0.65 * Math.abs(Math.sin((frame + i * 13) / (9 + i % 7)));
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: '50%', background: color, opacity: flicker * (0.25 + random(seed + 'o' + i) * 0.6), boxShadow: `0 0 ${size * 4}px ${color}` }} />;
      })}
    </AbsoluteFill>
  );
}

// Nachtelijke achtergrond met raster, gloed en vignet.
export function Backdrop({ glow = [75, 10], grid = true, embers = true, children }) {
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 80% at ${glow[0]}% ${glow[1]}%, #1d2c45 0%, ${C.ink} 60%, ${C.deep} 100%)` }}>
      {grid && <AbsoluteFill style={{ backgroundImage: 'linear-gradient(#ffffff07 1px, transparent 1px), linear-gradient(90deg, #ffffff07 1px, transparent 1px)', backgroundSize: '64px 64px', maskImage: 'radial-gradient(ellipse 80% 70% at 50% 40%, #000 30%, transparent 85%)', WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 50% 40%, #000 30%, transparent 85%)' }} />}
      {embers && <Embers opacity={0.5} />}
      {children}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 85% 85% at 50% 50%, transparent 60%, #000a 100%)', pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
}

// Kop links of gecentreerd: kleine gouden kicker, serif titel, grijze ondertitel.
export function Heading({ kicker, title, sub, at = 0, align = 'left', width = 620, size = 66 }) {
  return (
    <div style={{ width, textAlign: align }}>
      <Reveal at={at} dur={16} y={16}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, color: C.gold, font: `700 22px ${SANS}`, letterSpacing: '0.22em', textTransform: 'uppercase' }}>
          <span style={{ width: 34, height: 2, background: C.gold, display: 'inline-block' }} />{kicker}
        </div>
      </Reveal>
      <Reveal at={at + 6} dur={22}>
        <h1 style={{ margin: '22px 0 0', font: `600 ${size}px/1.06 ${SERIF}`, letterSpacing: '-0.035em', color: '#fffcf6' }}>{title}</h1>
      </Reveal>
      {sub && <Reveal at={at + 18} dur={22}>
        <p style={{ margin: '24px 0 0', font: `400 27px/1.5 ${SANS}`, color: C.mute, letterSpacing: '-0.01em' }}>{sub}</p>
      </Reveal>}
    </div>
  );
}

// Venster van de webapp met een schermafbeelding waarin de camera langzaam beweegt.
// from/to: { x, y, s } met x en y als middelpunt (0..1) van de afbeelding en s als zoom.
export function Window({ src, width, height, from = { x: 0.5, y: 0.5, s: 1 }, to = from, start = 0, dur = 180, ratio = 16 / 9, bar = true, style, children }) {
  const frame = useCurrentFrame();
  const k = p(frame, start, dur, Easing.inOut(Easing.cubic));
  const x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k, s = from.s + (to.s - from.s) * k;
  const barH = bar ? 40 : 0, h = height - barH;
  const imgW = width * s, imgH = imgW / ratio;
  const left = Math.min(0, Math.max(width - imgW, width / 2 - x * imgW));
  const top = Math.min(0, Math.max(h - imgH, h / 2 - y * imgH));
  return (
    <div style={{ width, height, borderRadius: 18, overflow: 'hidden', background: C.panel, border: '1px solid #ffffff22', boxShadow: '0 40px 120px #000c, 0 0 0 1px #00000080, 0 0 80px #edc47a14', position: 'relative', ...style }}>
      {bar && <div style={{ height: barH, background: '#0d1522', borderBottom: '1px solid #ffffff14', display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px' }}>
        {['#ff5f57', '#febc2e', '#28c840'].map(c => <span key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c, opacity: 0.8 }} />)}
        <span style={{ margin: '0 auto', padding: '5px 18px', borderRadius: 8, background: '#ffffff0d', color: C.mute, font: `500 15px ${SANS}` }}>allytact.com/app</span>
      </div>}
      <div style={{ position: 'relative', width, height: h, overflow: 'hidden' }}>
        <Img src={src} style={{ position: 'absolute', left, top, width: imgW, height: imgH }} />
        {children}
      </div>
    </div>
  );
}

// Lichtflits op elke scènewissel, gelijk met de slag in de muziek.
export function CutFlash({ strength = 0.55 }) {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [0, 2, 14], [strength, strength * 0.8, 0], clamp);
  return <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, #fff6e0, #edc47a 60%, #9b6a2a)', opacity: o, mixBlendMode: 'screen', pointerEvents: 'none' }} />;
}

// Scène die bij binnenkomst iets uitzoomt en aan het eind kort naar zwart gaat.
export function Scene({ children, dur, out = 0, zoom = 0.04 }) {
  const frame = useCurrentFrame();
  const s = 1 + zoom * (1 - p(frame, 0, 26));
  const fade = out ? interpolate(frame, [dur - out, dur], [1, 0], clamp) : 1;
  return <AbsoluteFill style={{ transform: `scale(${s})`, opacity: fade }}>{children}</AbsoluteFill>;
}

export const pop = (frame, fps, at, cfg = { damping: 14, mass: 0.7 }) => spring({ frame: frame - at, fps, config: cfg });
