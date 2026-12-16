// Intro, haak, overzicht, verdediging en aanvallen.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { TEXT } from './text.js';
import { Backdrop, C, Embers, Heading, Icon, Reveal, SANS, SERIF, Scene, Window, clamp, num, p, pop, shot } from './ui.jsx';

// ---- Intro: hartslag, een klok die tikt, het wapen in het licht ----
export function Intro({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const pulse = [0, 60, 120].reduce((g, b) => g + (frame >= b ? Math.exp(-(frame - b) / 9) : 0) + (frame >= b + 10 ? 0.6 * Math.exp(-(frame - b - 10) / 9) : 0), 0);
  const crest = p(frame, 4, 60);
  const ticks = frame < 60 ? 0 : Math.floor((frame - 60) / 15) + 1;
  const snap = frame < 60 ? 0 : spring({ frame: (frame - 60) % 15, fps, config: { damping: 11, mass: 0.35 } });
  const angle = Math.max(0, ticks - 1 + snap) * 6;
  const ring = p(frame, 20, 50);
  return (
    <Scene dur={dur} out={8} zoom={0}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 44%, #1a2438 0%, ${C.deep} ${45 + pulse * 6}%, #000 100%)` }} />
      <Embers count={36} opacity={0.35 + crest * 0.4} />
      <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0 }}>
        <g transform="translate(960 450)" opacity={ring}>
          <circle r="250" fill="none" stroke="#ffffff14" strokeWidth="2" />
          {Array.from({ length: 60 }, (_, i) => {
            const lit = i < ticks;
            const big = i % 5 === 0;
            return <line key={i} x1="0" y1={-250} x2="0" y2={big ? -226 : -238} stroke={lit ? C.gold : '#ffffff30'} strokeWidth={big ? 4 : 2} transform={`rotate(${i * 6})`} opacity={lit ? 1 : 0.7} />;
          })}
          <line x1="0" y1="20" x2="0" y2="-214" stroke={C.gold} strokeWidth="3" strokeLinecap="round" transform={`rotate(${angle})`} opacity={frame >= 60 ? 1 : 0} style={{ filter: 'drop-shadow(0 0 8px #edc47a)' }} />
        </g>
      </svg>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'flex-start', paddingTop: 450 - 105 }}>
        <Img src={staticFile('crest.svg')} style={{ height: 210, opacity: crest, transform: `scale(${0.82 + crest * 0.18 + pulse * 0.025})`, filter: `blur(${(1 - crest) * 14}px) drop-shadow(0 0 ${18 + pulse * 46}px #edc47aaa)` }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', top: 790 }}>
        <Reveal at={96} dur={26} y={20} blur={14}>
          <div style={{ font: `600 84px ${SERIF}`, color: '#fffcf6', letterSpacing: `${-0.03 + (1 - p(frame, 96, 60)) * 0.08}em` }}>{T.intro}</div>
        </Reveal>
      </AbsoluteFill>
    </Scene>
  );
}

// ---- Haak: de burcht, de belofte ----
export function Hook({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const zoom = interpolate(frame, [0, dur], [1.16, 1.04]);
  const gold = pop(frame, fps, 58, { damping: 13, mass: 0.8 });
  return (
    <Scene dur={dur} out={0} zoom={0.06}>
      <Img src={staticFile('citadel.webp')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: '66% 25%', transform: `scale(${zoom})` }} />
      <AbsoluteFill style={{ background: 'linear-gradient(90deg, #060a12f5 0%, #060a12d0 30%, #060a1260 60%, transparent 85%), linear-gradient(0deg, #060a12 0%, transparent 45%)' }} />
      <Embers count={40} opacity={0.6} />
      <AbsoluteFill style={{ justifyContent: 'center', paddingLeft: 140 }}>
        <div style={{ font: `600 124px/1.02 ${SERIF}`, letterSpacing: '-0.04em', color: '#fffcf6' }}>
          <div style={{ display: 'flex', gap: 30 }}>
            {T.hook1.split(' ').map((w, i) => <Reveal key={i} at={6 + i * 6} dur={20} y={40} blur={12}>{w}</Reveal>)}
          </div>
          <div style={{ color: C.gold, opacity: Math.min(1, gold * 1.4), transform: `scale(${1.14 - gold * 0.14})`, transformOrigin: 'left center', filter: `blur(${(1 - Math.min(1, gold)) * 10}px)`, textShadow: '0 0 60px #edc47a55' }}>{T.hook2}</div>
        </div>
        <Reveal at={100} dur={24} y={18}>
          <div style={{ marginTop: 44, font: `500 32px ${SANS}`, color: '#dfe4ec', letterSpacing: '-0.01em' }}>{T.hookSub}</div>
        </Reveal>
      </AbsoluteFill>
    </Scene>
  );
}

// ---- Overzicht: het dashboard draait het beeld in ----
export function Overview({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const k = spring({ frame: frame - 2, fps, config: { damping: 200 }, durationInFrames: 55 });
  const chips = [['Users', C.gold], ['Target', C.green], ['Shield', C.redSoft]];
  return (
    <Scene dur={dur}>
      <Backdrop glow={[80, 20]}>
        <div style={{ position: 'absolute', left: 120, top: 300 }}>
          <Heading kicker={T.overviewKicker} title={T.overviewTitle} sub={T.overviewSub} at={4} width={540} size={68} />
        </div>
        <div style={{ position: 'absolute', left: 700, top: 170, perspective: 2400 }}>
          <div style={{ transform: `translateX(${(1 - k) * 340}px) rotateY(${-30 + 18 * k}deg) rotateX(${7 - 3 * k}deg)`, transformOrigin: 'left center', opacity: k }}>
            <Window src={shot(lang, 'overzicht')} width={1260} height={748} from={{ x: 0.5, y: 0.25, s: 1.0 }} to={{ x: 0.62, y: 0.42, s: 1.22 }} dur={dur} />
          </div>
        </div>
        {T.overviewChips.map((label, i) => {
          const s = pop(frame, fps, 56 + i * 16);
          return (
            <div key={i} style={{ position: 'absolute', left: [1530, 1640, 1480][i], top: [130, 470, 840][i], transform: `scale(${s}) translateY(${(1 - s) * 20}px)`, opacity: Math.min(1, s), display: 'flex', alignItems: 'center', gap: 16, padding: '16px 26px 16px 16px', borderRadius: 16, background: '#111b2bee', border: '1px solid #ffffff22', boxShadow: '0 20px 50px #000a', backdropFilter: 'blur(8px)' }}>
              <span style={{ width: 50, height: 50, borderRadius: 12, display: 'grid', placeItems: 'center', background: chips[i][1] + '22', color: chips[i][1] }}><Icon name={chips[i][0]} size={28} /></span>
              <span style={{ font: `650 30px ${SANS}`, color: C.text, letterSpacing: '-0.02em' }}>{label}</span>
            </div>
          );
        })}
      </Backdrop>
    </Scene>
  );
}

// ---- Verdediging: helpers melden zich tot de aanval gedekt is ----
const HELPERS = [['Iduna', 51750, '20:56:13', 0, '#b04fb5'], ['Maximus', 38000, '21:09:40', 70, '#c58b2c'], ['Fenna', 18250, '21:22:05', 108, '#3f8f6b'], ['Corvus', 12000, '21:41:30', 146, '#4d6fd0']];
const NEED = 120000;
export function Defense({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const total = HELPERS.reduce((n, [, v, , at]) => n + v * p(frame, at + 20, 16, Easing.out(Easing.cubic)), 0);
  const covered = frame >= 186;
  const cov = pop(frame, fps, 186);
  const left = 5036 - Math.floor(frame / 30);
  const hms = s => Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  const cardIn = pop(frame, fps, 10, { damping: 18 });
  return (
    <Scene dur={dur}>
      <Backdrop glow={[20, 15]}>
        <div style={{ position: 'absolute', left: 80, top: 170 }}>
          <Window src={shot(lang, 'verdediging')} width={1080} height={760} from={{ x: 0.58, y: 0.2, s: 1.3 }} to={{ x: 0.5, y: 0.5, s: 1.55 }} dur={dur} />
        </div>
        <div style={{ position: 'absolute', left: 1230, top: 120 }}>
          <Heading kicker={T.defenseKicker} title={T.defenseTitle} sub={T.defenseSub} at={4} width={620} size={60} />
        </div>
        <div style={{ position: 'absolute', left: 1080, top: 500, width: 760, padding: 28, borderRadius: 20, background: '#0b1320f2', border: '1px solid #ffffff1f', boxShadow: '0 40px 90px #000d', transform: `translateY(${(1 - cardIn) * 60}px)`, opacity: Math.min(1, cardIn), font: `500 22px ${SANS}`, color: '#c9d3e2' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
            <span style={{ width: 46, height: 46, borderRadius: 11, display: 'grid', placeItems: 'center', background: '#ff88801f', color: C.redSoft }}><Icon name="Shield" size={26} /></span>
            <b style={{ color: '#fff', fontWeight: 650 }}>{T.incoming}</b>
            <span style={{ marginLeft: 'auto', color: '#ff9f8f', fontWeight: 700, fontVariantNumeric: 'tabular-nums', fontSize: 26 }}>{hms(left)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <span>{T.need}</span>
            <b style={{ color: '#fff', fontVariantNumeric: 'tabular-nums' }}>{num(lang, total)} / {num(lang, NEED)}</b>
          </div>
          <div style={{ height: 12, borderRadius: 6, background: '#ffffff12', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: (total / NEED * 100) + '%', borderRadius: 6, background: covered ? `linear-gradient(90deg, #3fae86, ${C.green})` : `linear-gradient(90deg, #d9a24f, ${C.gold})`, boxShadow: covered ? '0 0 24px #68d5ad99' : '0 0 18px #edc47a66' }} />
          </div>
          <div style={{ marginTop: 18, display: 'grid', gap: 10 }}>
            {HELPERS.map(([name, v, time, at, color], i) => {
              const s = pop(frame, fps, at + 10);
              return (
                <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 14px', borderRadius: 12, background: '#ffffff08', border: '1px solid #ffffff10', opacity: Math.min(1, s), transform: `translateX(${(1 - s) * 40}px)` }}>
                  <span style={{ width: 38, height: 38, borderRadius: 19, display: 'grid', placeItems: 'center', background: color, color: '#fff', fontWeight: 700, fontSize: 17 }}>{name.slice(0, 2).toUpperCase()}</span>
                  <b style={{ color: '#fff', fontWeight: 650, width: 150 }}>{name}</b>
                  <span style={{ color: C.gold, fontWeight: 650, fontVariantNumeric: 'tabular-nums' }}>+{num(lang, v)}</span>
                  <span style={{ marginLeft: 'auto', fontVariantNumeric: 'tabular-nums' }}>{time}</span>
                  <span style={{ padding: '4px 12px', borderRadius: 999, background: '#68d5ad1f', color: C.green, fontSize: 17, fontWeight: 700 }}>{T.onTime}</span>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 10, color: C.green, fontWeight: 750, fontSize: 26, opacity: covered ? 1 : 0, transform: `scale(${covered ? 0.9 + cov * 0.1 : 0.9})`, transformOrigin: 'left center', textShadow: '0 0 24px #68d5ad88' }}>
            <Icon name="CircleCheck" size={30} stroke={2.2} /> {T.covered}
          </div>
        </div>
      </Backdrop>
    </Scene>
  );
}

// ---- Aanvallen: vier golven vertrekken op verschillende tijden en landen samen ----
const START_S = 22 * 3600 + 20 * 60, LAND_S = 24 * 3600 + 28 * 60 + 15;
const WAVES = [['Aurelia', 7299, '#6f8d2f'], ['Maximus', 4325, '#c58b2c'], ['Fenna', 2900, '#3f8f6b'], ['Corvus', 1300, '#4d6fd0']];
const clock = s => { s = Math.floor(s) % 86400; return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, '0')).join(':'); };
export function Attack({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const rate = (LAND_S - START_S) / dur;
  const now = START_S + frame * rate;
  const board = pop(frame, fps, 8, { damping: 20 });
  const trackL = 880, trackR = 1505;
  const impact = interpolate(frame, [dur - 10, dur], [0, 1], clamp);
  return (
    <Scene dur={dur}>
      <Backdrop glow={[60, 0]}>
        <AbsoluteFill style={{ opacity: 0.1 }}>
          <Img src={shot(lang, 'aanvallen')} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(6px)' }} />
        </AbsoluteFill>
        <div style={{ position: 'absolute', left: 120, top: 80 }}>
          <Heading kicker={T.attackKicker} title={T.attackTitle} sub={T.attackSub} at={4} width={1100} size={64} />
        </div>
        <div style={{ position: 'absolute', right: 120, top: 120, textAlign: 'right', opacity: p(frame, 20, 20) }}>
          <div style={{ font: `600 20px ${SANS}`, color: C.mute, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{T.serverTime}</div>
          <div style={{ font: `700 64px ${SANS}`, color: '#fff', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>{clock(now)}</div>
          <div style={{ font: `600 24px ${SANS}`, color: C.gold }}>{T.landing} 00:28:15</div>
        </div>
        <div style={{ position: 'absolute', left: 120, right: 120, top: 470, padding: '30px 36px', borderRadius: 22, background: '#0b1320ee', border: '1px solid #ffffff1c', boxShadow: '0 40px 100px #000c', opacity: Math.min(1, board), transform: `translateY(${(1 - board) * 50}px)` }}>
          {WAVES.map(([name, travel, color], i) => {
            const dep = LAND_S - travel;
            const k = Math.max(0, Math.min(1, (now - dep) / travel));
            const gone = now >= dep;
            const x = trackL + (trackR - trackL) * k;
            const rowIn = pop(frame, fps, 16 + i * 6);
            return (
              <div key={name} style={{ position: 'relative', height: 108, display: 'flex', alignItems: 'center', borderBottom: i < 3 ? '1px solid #ffffff10' : 'none', opacity: Math.min(1, rowIn), font: `500 24px ${SANS}`, color: '#c9d3e2' }}>
                <span style={{ width: 54, height: 54, borderRadius: 27, display: 'grid', placeItems: 'center', background: color, color: '#fff', fontWeight: 700, fontSize: 22, flex: 'none' }}>{name[0]}</span>
                <div style={{ marginLeft: 18, width: 300 }}>
                  <div style={{ color: '#fff', fontWeight: 650, fontSize: 27 }}>{name}</div>
                  <div style={{ fontSize: 20, color: C.mute }}>{T.units[i]}</div>
                </div>
                <div style={{ width: 300, fontVariantNumeric: 'tabular-nums' }}>
                  {gone
                    ? <span style={{ color: C.green, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 8 }}><Icon name="Check" size={24} stroke={2.6} /> {T.sent} {clock(dep)}</span>
                    : <span><span style={{ color: C.mute }}>{T.departure} </span><b style={{ color: '#fff' }}>{clock(dep)}</b></span>}
                </div>
                <svg width="1920" height="108" style={{ position: 'absolute', left: -120 - 36, top: 0, overflow: 'visible' }}>
                  <line x1={trackL} y1="54" x2={trackR} y2="54" stroke="#ffffff18" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
                  {gone && <line x1={trackL} y1="54" x2={x} y2="54" stroke={C.gold} strokeWidth="4" strokeLinecap="round" opacity="0.85" />}
                  <circle cx={x} cy="54" r={gone ? 11 : 8} fill={gone ? C.gold : '#ffffff40'} style={{ filter: gone ? 'drop-shadow(0 0 10px #edc47a)' : 'none' }} />
                </svg>
              </div>
            );
          })}
          <div style={{ position: 'absolute', left: 1500 - 120 - 36 + 30, top: 30, bottom: 30, width: 150, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
            <span style={{ width: 110, height: 110, borderRadius: 55, display: 'grid', placeItems: 'center', background: `rgba(224,86,63,${0.18 + impact * 0.6})`, color: '#ffb3a8', border: '2px solid #e0563f88', boxShadow: `0 0 ${30 + impact * 120}px rgba(237,196,122,${0.3 + impact * 0.7})`, transform: `scale(${1 + impact * 0.25})` }}><Icon name="Castle" size={56} stroke={1.6} /></span>
            <span style={{ font: `650 20px ${SANS}`, color: '#fff', textAlign: 'center' }}>{T.target}</span>
          </div>
        </div>
      </Backdrop>
    </Scene>
  );
}
