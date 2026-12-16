// Kaart, commandotools, duals, beloftes en de afsluiter.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { TEXT } from './text.js';
import { Backdrop, C, Embers, Heading, Icon, Reveal, SANS, SERIF, Scene, Window, clamp, p, pop, shot } from './ui.jsx';

// ---- Kaart: dezelfde kaart in vier kleurmodi, op de maat gewisseld ----
const MAP_RATIO = 1624 / 1136;
const ray = v => 'rgba(237,196,122,' + (v / 255).toFixed(3) + ')';
export function MapScene({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const layers = ['rel', 'ally', 'act', 'reach'];
  const active = Math.min(3, Math.floor(frame / 45));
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
            const o = i === 0 ? 1 : interpolate(frame, [i * 45 - 5, i * 45 + 5], [0, 1], clamp);
            const reach = name === 'reach';
            const from = reach ? { x: 0.5, y: 0.47, s: 1.5 } : { x: 0.47, y: 0.6, s: 1.2 };
            const to = reach ? { x: 0.5, y: 0.47, s: 1.18 } : { x: 0.5, y: 0.58, s: 1.42 };
            return (
              <AbsoluteFill key={name} style={{ opacity: o }}>
                <Window src={shot(lang, 'map-' + name)} width={w} height={h} bar={false} ratio={MAP_RATIO} from={from} to={to} start={reach ? 135 : 0} dur={reach ? 45 : 135} style={{ borderRadius: 0, border: 'none', boxShadow: 'none' }} />
              </AbsoluteFill>
            );
          })}
        </div>
      </Backdrop>
    </Scene>
  );
}

// ---- Arsenal: zes commandotools, één per maat ----
const ARSENAL_SHOTS = ['farmlijsten', 'groepen', 'grondstoffen', 'rapport', 'rekenhulp', 'leden'];
const ARSENAL_ICONS = ['Target', 'Users', 'Wheat', 'FolderOpen', 'Calculator', 'ChartColumn'];
export function Arsenal({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const slot = Math.min(5, Math.floor(frame / 60));
  const local = frame - slot * 60;
  const enter = pop(local, fps, 0, { damping: 16, mass: 0.65 });
  const out = interpolate(local, [50, 60], [1, 0], clamp);
  const [title, sub] = T.arsenal[slot];
  const progress = (frame + 1) / dur;
  return (
    <Scene dur={dur}>
      <Backdrop glow={[40, 8]}>
        <AbsoluteFill style={{ alignItems: 'center', top: 56 }}>
          <Heading kicker={T.arsenalKicker} title={T.arsenalTitle} at={2} align="center" width={1500} size={58} />
        </AbsoluteFill>
        <div style={{ position: 'absolute', left: 100, right: 100, top: 250, height: 700, opacity: out }}>
          <div style={{ position: 'absolute', left: 0, top: 40, width: 620, transform: `translateX(${(1 - Math.min(1, enter)) * -40}px)`, opacity: Math.min(1, enter * 1.4) }}>
            <span style={{ width: 88, height: 88, borderRadius: 22, display: 'grid', placeItems: 'center', color: C.gold, background: '#edc47a16', border: '1px solid #edc47a55', boxShadow: '0 0 50px #edc47a33' }}>
              <Icon name={ARSENAL_ICONS[slot]} size={44} stroke={1.7} />
            </span>
            <div style={{ marginTop: 28, font: `600 64px/1.05 ${SERIF}`, letterSpacing: '-0.035em', color: '#fffcf6' }}>{title}</div>
            <div style={{ marginTop: 18, font: `500 28px/1.45 ${SANS}`, color: C.mute, maxWidth: 520 }}>{sub}</div>
            <div style={{ marginTop: 36, display: 'flex', gap: 10 }}>
              {T.arsenal.map((_, i) => (
                <span key={i} style={{ width: i === slot ? 42 : 12, height: 10, borderRadius: 5, background: i === slot ? C.gold : i < slot ? '#edc47a88' : '#ffffff22', transition: 'none' }} />
              ))}
            </div>
          </div>
          <div style={{ position: 'absolute', right: 0, top: 0, transform: `translateX(${(1 - Math.min(1, enter)) * 80}px) scale(${0.94 + Math.min(1, enter) * 0.06})`, opacity: Math.min(1, enter) }}>
            <Window src={shot(lang, ARSENAL_SHOTS[slot])} width={1080} height={640} from={{ x: 0.48, y: 0.22, s: 1.05 }} to={{ x: 0.55, y: 0.38, s: 1.18 }} start={0} dur={60} />
          </div>
        </div>
        <div style={{ position: 'absolute', left: 100, right: 100, bottom: 48, height: 4, borderRadius: 2, background: '#ffffff14' }}>
          <div style={{ height: '100%', width: (progress * 100) + '%', borderRadius: 2, background: `linear-gradient(90deg, ${C.goldDeep}, ${C.gold})`, boxShadow: '0 0 18px #edc47a66' }} />
        </div>
      </Backdrop>
    </Scene>
  );
}

// ---- Duals en privégrenzen ----
export function Access({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const card = pop(frame, fps, 8, { damping: 18 });
  const code = pop(frame, fps, 70, { damping: 14 });
  const linked = frame >= 140;
  const linkPop = pop(frame, fps, 140, { damping: 12 });
  const inviteCode = 'HX7K-9M';
  return (
    <Scene dur={dur}>
      <Backdrop glow={[25, 20]}>
        <div style={{ position: 'absolute', left: 110, top: 160 }}>
          <Heading kicker={T.accessKicker} title={T.accessTitle} sub={T.accessSub} at={4} width={700} size={60} />
          <div style={{ marginTop: 48, display: 'grid', gap: 18, width: 640 }}>
            {T.accessPoints.map(([title, sub], i) => {
              const s = pop(frame, fps, 28 + i * 18);
              return (
                <div key={title} style={{ display: 'flex', gap: 18, alignItems: 'flex-start', opacity: Math.min(1, s), transform: `translateX(${(1 - s) * 28}px)` }}>
                  <span style={{ width: 48, height: 48, borderRadius: 14, flex: 'none', display: 'grid', placeItems: 'center', background: '#edc47a18', color: C.gold, border: '1px solid #edc47a44' }}>
                    <Icon name={['KeyRound', 'Shield', 'Lock'][i]} size={24} stroke={1.9} />
                  </span>
                  <div>
                    <div style={{ font: `650 28px ${SANS}`, color: '#fff', letterSpacing: '-0.02em' }}>{title}</div>
                    <div style={{ marginTop: 6, font: `500 22px ${SANS}`, color: C.mute }}>{sub}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ position: 'absolute', right: 120, top: 180, width: 680, opacity: Math.min(1, card), transform: `translateY(${(1 - card) * 50}px) scale(${0.96 + Math.min(1, card) * 0.04})` }}>
          <div style={{ borderRadius: 22, background: '#0b1320f5', border: '1px solid #ffffff1f', boxShadow: '0 40px 100px #000c', overflow: 'hidden' }}>
            <div style={{ padding: '22px 28px', borderBottom: '1px solid #ffffff14', display: 'flex', alignItems: 'center', gap: 14 }}>
              <span style={{ width: 44, height: 44, borderRadius: 12, display: 'grid', placeItems: 'center', background: '#7aa2ff22', color: C.blue }}><Icon name="Users" size={24} /></span>
              <b style={{ color: '#fff', font: `650 28px ${SANS}` }}>{T.dualInvite}</b>
              <span style={{ marginLeft: 'auto', font: `600 18px ${SANS}`, color: C.mute }}>2 / 5</span>
            </div>
            <div style={{ padding: 28, display: 'grid', gap: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 18px', borderRadius: 14, background: '#ffffff08', border: '1px solid #ffffff12' }}>
                <span style={{ width: 48, height: 48, borderRadius: 24, display: 'grid', placeItems: 'center', background: '#6f8d2f', color: '#fff', fontWeight: 700 }}>AU</span>
                <div>
                  <div style={{ color: '#fff', fontWeight: 650, fontSize: 24 }}>Aurelia</div>
                  <div style={{ color: C.mute, fontSize: 18 }}>Legio Aurea · leader</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.gold, opacity: p(frame, 40, 16) }}>
                <Icon name="ArrowDown" size={28} stroke={2.2} />
              </div>
              <div style={{ padding: '20px 22px', borderRadius: 14, background: linked ? '#68d5ad14' : '#ffffff08', border: '1px solid ' + (linked ? '#68d5ad55' : '#ffffff12'), boxShadow: linked ? '0 0 40px #68d5ad22' : 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <span style={{ width: 48, height: 48, borderRadius: 24, display: 'grid', placeItems: 'center', background: '#4d6fd0', color: '#fff', fontWeight: 700 }}>MA</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: '#fff', fontWeight: 650, fontSize: 24 }}>Maximus</div>
                    <div style={{ color: C.mute, fontSize: 18 }}>{linked ? T.dualReady : T.dualCode}</div>
                  </div>
                  {!linked && (
                    <span style={{ font: `700 28px ${SANS}`, letterSpacing: '0.12em', color: C.gold, opacity: Math.min(1, code), transform: `scale(${0.9 + Math.min(1, code) * 0.1})` }}>{inviteCode}</span>
                  )}
                  {linked && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: C.green, fontWeight: 750, fontSize: 22, opacity: Math.min(1, linkPop), transform: `scale(${0.9 + Math.min(1, linkPop) * 0.1})` }}>
                      <Icon name="CircleCheck" size={26} stroke={2.2} /> {T.dualReady}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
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
  const icon = ['Languages', 'ShieldCheck', 'LockKeyhole'][i];
  const sweep = interpolate(f, [0, 60], [-30, 130]);
  return (
    <Scene dur={dur} zoom={0}>
      <Backdrop glow={[50, 50]} grid={false}>
        <AbsoluteFill style={{ background: `linear-gradient(100deg, transparent ${sweep - 20}%, #edc47a12 ${sweep}%, transparent ${sweep + 20}%)` }} />
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: out }}>
          <div style={{ transform: `scale(${1.12 - Math.min(1, s) * 0.12})`, filter: `blur(${(1 - Math.min(1, s)) * 12}px)`, opacity: Math.min(1, s * 1.3), textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span style={{ width: 110, height: 110, borderRadius: 55, display: 'grid', placeItems: 'center', color: C.gold, background: '#edc47a14', border: '1px solid #edc47a55', boxShadow: '0 0 60px #edc47a33' }}><Icon name={icon} size={54} stroke={1.6} /></span>
            <div style={{ marginTop: 40, font: `600 104px/1.05 ${SERIF}`, letterSpacing: '-0.04em', color: '#fffcf6' }}>{title}</div>
            <div style={{ marginTop: 28, font: `500 34px ${SANS}`, color: C.mute, maxWidth: 1100 }}>{sub}</div>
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
    <Scene dur={dur} out={48} zoom={0}>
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
