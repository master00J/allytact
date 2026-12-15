// Kaart, overzicht van de rest, drie beloftes en de afsluiter.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { TEXT } from './text.js';
import { Backdrop, C, Embers, Heading, Icon, Reveal, SANS, SERIF, Scene, Window, clamp, p, pop, shot } from './ui.jsx';

// ---- Kaart: dezelfde kaart in vier kleurmodi, op de maat gewisseld ----
const MAP_RATIO = 1624 / 1136;
// Goudlicht met een doorzichtigheid van 0 tot 255.
const ray = v => 'rgba(237,196,122,' + (v / 255).toFixed(3) + ')';
export function MapScene({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const layers = ['rel', 'ally', 'act', 'reach'];
  const active = Math.min(3, Math.floor(frame / 60));
  const w = 1120, h = Math.round(w / MAP_RATIO);
  const enter = pop(frame, fps, 2, { damping: 20 });
  return (
    <Scene dur={dur}>
      <Backdrop glow={[70, 30]}>
        <div style={{ position: 'absolute', left: 120, top: 250 }}>
          <Heading kicker={T.mapKicker} title={T.mapTitle} sub={T.mapSub} at={4} width={540} size={62} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 40, width: 560, opacity: p(frame, 26, 16) }}>
            {T.modes.map((m, i) => (
              <span key={m} style={{ padding: '10px 20px', borderRadius: 999, font: `650 22px ${SANS}`, background: i === active ? C.gold : '#ffffff0d', color: i === active ? '#19170f' : C.mute, border: '1px solid ' + (i === active ? C.goldDeep : '#ffffff1a'), boxShadow: i === active ? '0 0 30px #edc47a55' : 'none' }}>{m}</span>
            ))}
          </div>
        </div>
        <div style={{ position: 'absolute', left: 700, top: (1080 - h) / 2 + 20, width: w, height: h, borderRadius: 20, overflow: 'hidden', border: '1px solid #ffffff22', boxShadow: '0 40px 120px #000c, 0 0 90px #7aa2ff18', transform: `scale(${0.94 + enter * 0.06})`, opacity: Math.min(1, enter) }}>
          {layers.map((name, i) => {
            const o = i === 0 ? 1 : interpolate(frame, [i * 60 - 6, i * 60 + 6], [0, 1], clamp);
            const reach = name === 'reach';
            const from = reach ? { x: 0.5, y: 0.47, s: 1.5 } : { x: 0.47, y: 0.6, s: 1.2 };
            const to = reach ? { x: 0.5, y: 0.47, s: 1.18 } : { x: 0.5, y: 0.58, s: 1.42 };
            return (
              <AbsoluteFill key={name} style={{ opacity: o }}>
                <Window src={shot(lang, 'map-' + name)} width={w} height={h} bar={false} ratio={MAP_RATIO} from={from} to={to} start={reach ? 180 : 0} dur={reach ? 60 : 180} style={{ borderRadius: 0, border: 'none', boxShadow: 'none' }} />
              </AbsoluteFill>
            );
          })}
        </div>
      </Backdrop>
    </Scene>
  );
}

// ---- Montage: troepen, grondstoffen, agenda en doelen in een draaiende rij ----
export function Montage({ lang, dur }) {
  const frame = useCurrentFrame();
  const T = TEXT[lang];
  const shots = ['troepen', 'grondstoffen', 'agenda', 'doelen'];
  const a = p(frame, 40, 16) + p(frame, 80, 16) + p(frame, 120, 16);
  const enter = p(frame, 0, 24);
  return (
    <Scene dur={dur}>
      <Backdrop glow={[50, 0]}>
        <AbsoluteFill style={{ alignItems: 'center', top: 70 }}>
          <Heading kicker={T.montageKicker} title={T.montageTitle} at={2} align="center" width={1500} size={60} />
        </AbsoluteFill>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 330, height: 640, perspective: 2200 }}>
          {shots.map((name, i) => {
            const d = i - a, ad = Math.abs(d);
            return (
              <div key={name} style={{ position: 'absolute', left: 960 - 560 + d * 780, top: -20, zIndex: 10 - Math.round(ad * 2), transform: `rotateY(${-d * 24}deg) scale(${1 - Math.min(ad, 1.5) * 0.17}) translateY(${(1 - enter) * 120}px)`, opacity: Math.max(0, 1 - ad * 0.5) * enter, filter: `brightness(${1 - Math.min(ad, 1) * 0.45})` }}>
                <Window src={shot(lang, name)} width={1120} height={630} from={{ x: 0.5, y: 0.2, s: 1.0 }} to={{ x: 0.56, y: 0.32, s: 1.1 }} dur={dur} />
                <div style={{ marginTop: 22, textAlign: 'center', font: `650 30px ${SANS}`, color: '#fff', opacity: Math.max(0, 1 - ad * 2) }}>{T.montage[i]}</div>
              </div>
            );
          })}
        </div>
      </Backdrop>
    </Scene>
  );
}

// ---- Drie beloftes, één per maat, op de slagen ----
export function Promises({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const i = Math.min(2, Math.floor(frame / 60)), f = frame - i * 60;
  const s = pop(f, fps, 0, { damping: 15, mass: 0.6 });
  const out = interpolate(f, [50, 60], [1, 0], clamp);
  const [title, sub] = T.promises[i];
  const icon = ['Languages', 'ShieldCheck', 'Crosshair'][i];
  const sweep = interpolate(f, [0, 60], [-30, 130]);
  return (
    <Scene dur={dur} zoom={0}>
      <Backdrop glow={[50, 50]} grid={false}>
        <AbsoluteFill style={{ background: `linear-gradient(100deg, transparent ${sweep - 20}%, #edc47a12 ${sweep}%, transparent ${sweep + 20}%)` }} />
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: out }}>
          <div style={{ transform: `scale(${1.12 - Math.min(1, s) * 0.12})`, filter: `blur(${(1 - Math.min(1, s)) * 12}px)`, opacity: Math.min(1, s * 1.3), textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span style={{ width: 110, height: 110, borderRadius: 55, display: 'grid', placeItems: 'center', color: C.gold, background: '#edc47a14', border: '1px solid #edc47a55', boxShadow: '0 0 60px #edc47a33' }}><Icon name={icon} size={54} stroke={1.6} /></span>
            <div style={{ marginTop: 40, font: `600 112px/1.05 ${SERIF}`, letterSpacing: '-0.04em', color: '#fffcf6' }}>{title}</div>
            <div style={{ marginTop: 28, font: `500 34px ${SANS}`, color: C.mute }}>{sub}</div>
          </div>
        </AbsoluteFill>
        <div style={{ position: 'absolute', bottom: 70, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 14 }}>
          {[0, 1, 2].map(j => <span key={j} style={{ width: j === i ? 46 : 12, height: 12, borderRadius: 6, background: j <= i ? C.gold : '#ffffff26' }} />)}
        </div>
      </Backdrop>
    </Scene>
  );
}

// ---- Afsluiter: het wapen, de naam, de prijs, het adres ----
export function Cta({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const crest = pop(frame, fps, 0, { damping: 12, mass: 0.9 });
  const burst = interpolate(frame, [0, 40], [1, 0.35], { ...clamp, easing: Easing.out(Easing.cubic) });
  const btn = pop(frame, fps, 64, { damping: 14 });
  return (
    <Scene dur={dur} out={40} zoom={0}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 34%, #2a2316 0%, #121a2a ${30 + burst * 20}%, ${C.deep} 75%)` }} />
      <AbsoluteFill style={{ background: `conic-gradient(from ${frame * 0.25}deg at 50% 32%, transparent 0deg, ${ray(14 + burst * 30)} 10deg, transparent 24deg, transparent 60deg, ${ray(10 + burst * 24)} 72deg, transparent 88deg, transparent 130deg, ${ray(14 + burst * 30)} 142deg, transparent 158deg, transparent 200deg, ${ray(10 + burst * 24)} 214deg, transparent 230deg, transparent 280deg, ${ray(12 + burst * 26)} 292deg, transparent 306deg)`, maskImage: 'radial-gradient(circle at 50% 32%, #000 0%, transparent 60%)', WebkitMaskImage: 'radial-gradient(circle at 50% 32%, #000 0%, transparent 60%)' }} />
      <Embers count={50} opacity={0.7} seed="cta" />
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 150 }}>
        <Img src={staticFile('crest.svg')} style={{ height: 200, transform: `scale(${0.4 + crest * 0.6})`, opacity: Math.min(1, crest * 1.5), filter: `drop-shadow(0 0 ${40 + burst * 80}px #edc47aaa)` }} />
        <Reveal at={12} dur={22} y={30} blur={14}>
          <div style={{ marginTop: 26, font: `600 156px/1 ${SERIF}`, letterSpacing: '-0.045em', color: '#fffcf6', textShadow: '0 0 80px #edc47a33' }}>Allytact</div>
        </Reveal>
        <Reveal at={34} dur={22} y={20}>
          <div style={{ marginTop: 26, font: `500 42px ${SERIF}`, color: C.gold, letterSpacing: '-0.01em' }}>{T.ctaTitle}</div>
        </Reveal>
        <div style={{ marginTop: 56, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${0.9 + Math.min(1, btn) * 0.1})`, opacity: Math.min(1, btn) }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 20, padding: '24px 46px', borderRadius: 14, background: 'linear-gradient(110deg, #f6d590, #efbd67)', color: '#19170f', font: `700 40px ${SANS}`, letterSpacing: '-0.02em', boxShadow: '0 20px 60px #edc47a44, inset 0 1px 0 #fff6' }}>
            {T.ctaUrl} <Icon name="ArrowRight" size={38} stroke={2.4} />
          </div>
          <div style={{ marginTop: 26, font: `600 30px ${SANS}`, color: '#fff' }}>{T.ctaTrial}<span style={{ color: C.mute, fontWeight: 500 }}> · {T.ctaPrice}</span></div>
        </div>
      </AbsoluteFill>
    </Scene>
  );
}
