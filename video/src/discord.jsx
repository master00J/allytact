// Discord-scène: een oproep in het kanaal, een lid plant hulp met een commando, een herinnering per
// privébericht en daarna operaties en een afspraak met knoppen. Teksten volgen de echte bot (discord/text.mjs).
import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { TEXT } from './text.js';
import { Backdrop, C, Heading, Icon, SANS, Scene, clamp, num, p, pop } from './ui.jsx';

const D = { rail: '#1e1f22', side: '#2b2d31', main: '#313338', embed: '#2b2d31', input: '#383a40', text: '#dbdee1', mute: '#949ba4', blurple: '#5865f2', green: '#248046', gray: '#4e5058', red: '#da373c', active: '#404249' };

function BotAvatar({ size = 44 }) {
  return <span style={{ width: size, height: size, borderRadius: size / 2, background: '#0d1522', display: 'grid', placeItems: 'center', flex: 'none', border: '1px solid #edc47a55' }}><Img src={staticFile('crest.svg')} style={{ height: size * 0.62 }} /></span>;
}
function BotName({ T, time = true }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <b style={{ color: '#fff', fontWeight: 600, fontSize: 21 }}>Allytact</b>
      <span style={{ background: D.blurple, color: '#fff', fontSize: 13, fontWeight: 700, padding: '2px 6px', borderRadius: 4 }}>{T.dcApp}</span>
      {time && <span style={{ color: D.mute, fontSize: 15 }}>{T.dcToday}</span>}
    </div>
  );
}
function Embed({ color, title, lines, children, style }) {
  return (
    <div style={{ marginTop: 8, maxWidth: 640, borderRadius: 6, background: D.embed, borderLeft: `5px solid ${color}`, padding: '14px 18px 16px', ...style }}>
      <div style={{ color: '#fff', fontWeight: 700, fontSize: 21, marginBottom: 6 }}>{title}</div>
      {lines.map((l, i) => <div key={i} style={{ color: D.text, fontSize: 19, lineHeight: 1.5 }}>{l}</div>)}
      {children}
    </div>
  );
}
function Button({ label, bg = D.gray, icon, pressed = 0, style }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '9px 18px', borderRadius: 6, background: bg, color: '#fff', fontWeight: 600, fontSize: 18, filter: `brightness(${1 - pressed * 0.2})`, transform: `scale(${1 - pressed * 0.05})`, ...style }}>{label}{icon && <Icon name={icon} size={18} />}</span>
  );
}
function Message({ at, children, frame, fps, style }) {
  const s = pop(frame, fps, at, { damping: 18 });
  if (frame < at) return null;
  return <div style={{ display: 'flex', gap: 16, padding: '10px 0', opacity: Math.min(1, s * 1.5), transform: `translateY(${(1 - s) * 24}px)`, ...style }}>{children}</div>;
}
// Muispijl die naar een knop beweegt en klikt.
function Cursor({ frame, path, end }) {
  const [[f0, x0, y0], [f1, x1, y1], click] = path;
  if (frame < f0 - 4 || frame > end) return null;
  const k = p(frame, f0, f1 - f0);
  const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
  const ring = frame >= click ? interpolate(frame, [click, click + 14], [0, 1], clamp) : 0;
  return (
    <div style={{ position: 'absolute', left: x, top: y, zIndex: 50 }}>
      {ring > 0 && ring < 1 && <span style={{ position: 'absolute', left: -22 + 2, top: -22 + 2, width: 44, height: 44, borderRadius: 22, border: '3px solid #ffffffcc', transform: `scale(${0.4 + ring})`, opacity: 1 - ring }} />}
      <svg width="30" height="38" viewBox="0 0 30 38" style={{ filter: 'drop-shadow(0 4px 6px #0009)' }}><path d="M2 2 L2 30 L9 23 L14 35 L19 33 L14 21 L24 21 Z" fill="#fff" stroke="#111" strokeWidth="2" strokeLinejoin="round" /></svg>
    </div>
  );
}

export function DiscordScene({ lang, dur }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = TEXT[lang];
  const step = frame < 70 ? 0 : frame < 240 ? 1 : frame < 330 ? 2 : 3;
  const channel = frame < 330 ? 1 : 2;
  const win = pop(frame, fps, 4, { damping: 20 });
  // Commando typen en versturen.
  const typed = T.dcCommand.slice(0, Math.max(0, Math.floor((frame - 80) * T.dcCommand.length / 88)));
  const sentCmd = frame >= 178;
  const need = interpolate(frame, [200, 228], [68250, 38250], clamp);
  // Privébericht.
  const dm = frame >= 240 ? pop(frame, fps, 240, { damping: 16 }) : 0;
  const dmOut = interpolate(frame, [318, 332], [1, 0], clamp);
  const dmPress = frame >= 304 && frame < 314 ? 1 : 0;
  // Operaties en afspraak.
  const waves = frame >= 384 ? 4 : 3;
  const wavesFlash = interpolate(frame, [384, 404], [1, 0], clamp);
  const yesPress = frame >= 428 && frame < 438 ? 1 : 0;
  const yes = frame >= 432 ? 8 : 7;
  const chan = T.dcChannels;
  return (
    <Scene dur={dur}>
      <Backdrop glow={[30, 20]}>
        <div style={{ position: 'absolute', left: 90, top: 120 }}>
          <Heading kicker={T.discordKicker} title={T.discordTitle} at={4} width={340} size={56} />
          <div style={{ marginTop: 56, display: 'grid', gap: 22, width: 330 }}>
            {T.dcSteps.map((s, i) => (
              <div key={i} style={{ display: 'flex', gap: 16, alignItems: 'flex-start', opacity: p(frame, 20 + i * 6, 14) * (i === step ? 1 : 0.45) }}>
                <span style={{ width: 40, height: 40, borderRadius: 20, flex: 'none', display: 'grid', placeItems: 'center', font: `700 19px ${SANS}`, background: i === step ? C.gold : '#ffffff10', color: i === step ? '#19170f' : C.mute, boxShadow: i === step ? '0 0 26px #edc47a66' : 'none' }}>{i + 1}</span>
                <span style={{ font: `600 23px/1.35 ${SANS}`, color: i === step ? '#fff' : C.mute, paddingTop: 6 }}>{s}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ position: 'absolute', left: 470, top: 100, width: 1191, height: 765, zoom: 1.15, borderRadius: 16, overflow: 'hidden', display: 'flex', background: D.main, boxShadow: '0 50px 130px #000d, 0 0 0 1px #ffffff14', font: `400 19px ${SANS}`, color: D.text, transform: `translateY(${(1 - win) * 80}px) scale(${0.96 + win * 0.04})`, opacity: Math.min(1, win) }}>
          {/* Serverbalk */}
          <div style={{ width: 80, background: D.rail, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, paddingTop: 14 }}>
            <span style={{ width: 52, height: 52, borderRadius: 16, background: D.main, display: 'grid', placeItems: 'center', color: D.text }}><Icon name="MessageCircle" size={26} /></span>
            <span style={{ width: 34, height: 2, background: '#ffffff1a' }} />
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: -14, top: 8, width: 5, height: 36, borderRadius: 3, background: '#fff' }} />
              <span style={{ width: 52, height: 52, borderRadius: 16, background: '#0d1522', display: 'grid', placeItems: 'center', border: '1px solid #edc47a66' }}><Img src={staticFile('crest.svg')} style={{ height: 32 }} /></span>
            </div>
            {['N', 'S', 'R'].map((l, i) => <span key={l} style={{ width: 52, height: 52, borderRadius: 26, background: ['#3b5bdb', '#2f9e44', '#c2410c'][i] + '55', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700 }}>{l}</span>)}
            <span style={{ width: 52, height: 52, borderRadius: 26, background: D.main, display: 'grid', placeItems: 'center', color: '#23a55a' }}><Icon name="Plus" size={26} /></span>
          </div>
          {/* Kanalen */}
          <div style={{ width: 260, background: D.side, display: 'flex', flexDirection: 'column' }}>
            <div style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 18px', borderBottom: '1px solid #0000004d', color: '#fff', fontWeight: 700, fontSize: 20 }}>{T.dcServer}<Icon name="ChevronDown" size={20} /></div>
            <div style={{ padding: '18px 10px', display: 'grid', gap: 4 }}>
              {chan.map((c, i) => (
                <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 6, background: i === channel ? D.active : 'transparent', color: i === channel ? '#fff' : D.mute, fontWeight: i === channel ? 600 : 500, fontSize: 19 }}>
                  <Icon name="Hash" size={20} />{c}
                  {i === 2 && frame < 330 && frame > 300 && <span style={{ marginLeft: 'auto', width: 9, height: 9, borderRadius: 5, background: '#fff' }} />}
                </div>
              ))}
            </div>
            <div style={{ marginTop: 'auto', height: 64, background: '#232428', display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px' }}>
              <span style={{ width: 38, height: 38, borderRadius: 19, background: '#6f8d2f', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700 }}>A</span>
              <div style={{ lineHeight: 1.2 }}><div style={{ color: '#fff', fontWeight: 600, fontSize: 17 }}>Aurelia</div><div style={{ color: D.mute, fontSize: 14 }}>online</div></div>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 10, color: D.mute }}><Icon name="Mic" size={20} /><Icon name="Headphones" size={20} /></span>
            </div>
          </div>
          {/* Gesprek */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div style={{ height: 56, display: 'flex', alignItems: 'center', gap: 8, padding: '0 22px', borderBottom: '1px solid #0000004d', color: '#fff', fontWeight: 650, fontSize: 20 }}><Icon name="Hash" size={24} color={D.mute} />{chan[channel]}</div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '0 26px 10px' }}>
              {channel === 1 ? <>
                <Message at={30} frame={frame} fps={fps}>
                  <BotAvatar />
                  <div>
                    <BotName T={T} />
                    <Embed color="#e0563f" title={T.dcDefTitle} lines={[...T.dcDefLines, T.dcNeed(num(lang, need)), T.dcCode]} />
                  </div>
                </Message>
                <Message at={184} frame={frame} fps={fps} style={{ background: '#5865f20f', margin: '0 -26px', padding: '10px 26px', borderLeft: '3px solid #5865f2' }}>
                  <BotAvatar />
                  <div>
                    <div style={{ color: D.mute, fontSize: 16, marginBottom: 4 }}>↳ {T.dcUsed}</div>
                    <BotName T={T} />
                    <div style={{ marginTop: 6, fontSize: 20, lineHeight: 1.45, maxWidth: 760 }}>{T.dcHelpOk}</div>
                    <div style={{ marginTop: 12 }}><Button label={T.dcOpen} icon="ExternalLink" /></div>
                    <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8, color: D.mute, fontSize: 15 }}><Icon name="Eye" size={17} />{T.dcOnlyYou} · <span style={{ color: '#00a8fc' }}>{T.dcDismiss}</span></div>
                  </div>
                </Message>
              </> : <>
                <Message at={338} frame={frame} fps={fps}>
                  <BotAvatar />
                  <div>
                    <BotName T={T} />
                    <Embed color={C.goldDeep} title={T.dcOpTitle} lines={[...T.dcOpLines]}>
                      <div style={{ color: D.text, fontSize: 19, lineHeight: 1.5, background: `rgba(237,196,122,${wavesFlash * 0.35})`, borderRadius: 4, margin: '0 -6px', padding: '0 6px' }}>{T.dcWaves(waves, 5)}</div>
                      <div style={{ color: D.text, fontSize: 19, lineHeight: 1.5 }}>{T.dcOpCode}</div>
                    </Embed>
                  </div>
                </Message>
                <Message at={362} frame={frame} fps={fps}>
                  <BotAvatar />
                  <div>
                    <BotName T={T} />
                    <Embed color="#5865f2" title={T.dcEventTitle} lines={[...T.dcEventLines, T.dcBallot[0] + ' · ' + yes, T.dcBallot[1] + ' · 2', T.dcBallot[2] + ' · 1']} />
                    <div style={{ marginTop: 10, display: 'flex', gap: 10 }}>
                      <Button label={T.dcBallot[0]} bg={D.green} pressed={yesPress} />
                      <Button label={T.dcBallot[1]} />
                      <Button label={T.dcBallot[2]} bg={D.red} />
                    </div>
                  </div>
                </Message>
              </>}
            </div>
            <div style={{ margin: '0 22px 22px', height: 58, borderRadius: 10, background: D.input, display: 'flex', alignItems: 'center', gap: 14, padding: '0 18px' }}>
              <span style={{ width: 28, height: 28, borderRadius: 14, background: '#b5bac1', color: D.input, display: 'grid', placeItems: 'center' }}><Icon name="Plus" size={20} stroke={2.6} /></span>
              {channel === 1 && frame >= 80 && !sentCmd
                ? <span style={{ color: '#fff', fontSize: 20 }}>{typed}<span style={{ opacity: frame % 16 < 8 ? 1 : 0, color: '#fff' }}>|</span></span>
                : <span style={{ color: D.mute, fontSize: 20 }}>{channel === 1 ? T.dcInput : T.dcInput.replace(chan[1], chan[2])}</span>}
            </div>
          </div>
          {/* Privébericht als melding rechtsboven */}
          {dm > 0 && (
            <div style={{ position: 'absolute', right: 24, top: 70, width: 560, padding: 18, borderRadius: 12, background: '#232428', border: '1px solid #ffffff1a', boxShadow: '0 30px 80px #000c', transform: `translateX(${(1 - Math.min(1, dm)) * 80}px)`, opacity: Math.min(1, dm) * dmOut, zIndex: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <BotAvatar size={40} />
                <div><BotName T={T} time={false} /><div style={{ color: D.mute, fontSize: 15 }}>{T.dcDmFrom}</div></div>
                <span style={{ marginLeft: 'auto', color: C.gold }}><Icon name="Bell" size={24} /></span>
              </div>
              <Embed color={C.gold} title={T.dcRemind} lines={[T.dcDepSoon, T.dcCheck]} style={{ maxWidth: 'none', marginTop: 14 }}>
                <div style={{ marginTop: 12 }}><Button label={T.dcOpen} icon="ExternalLink" pressed={dmPress} /></div>
              </Embed>
            </div>
          )}
          <Cursor frame={frame} path={[[270, 980, 520], [298, 735, 272], 304]} end={330} />
          <Cursor frame={frame} path={[[396, 800, 560], [424, 448, 634], 428]} end={480} />
        </div>
      </Backdrop>
    </Scene>
  );
}
