// Rekenhulp voor afstanden, looptijden en tijden. Gedeeld door browser en tests.
// Alleen standaardwaarden van Travian Legends (x1); bij twijfel kan een lid zelf een snelheid invullen.

export const MAP = 401; // kaart van -200 tot 200, randen lopen rond

export const TRIBES = {
  1: { name: 'Romeinen', merchant: [500, 16], units: [['Legionair', 6], ['Praetoriaan', 5], ['Imperiaan', 7], ['Equites Legati', 16], ['Equites Imperatoris', 14], ['Equites Caesaris', 10], ['Ram', 4], ['Vuurkatapult', 3], ['Senator', 4], ['Kolonist', 5]] },
  2: { name: 'Germanen', merchant: [1000, 12], units: [['Knuppelvechter', 7], ['Speerman', 7], ['Bijlvechter', 6], ['Verkenner', 9], ['Paladijn', 10], ['Germaanse ridder', 9], ['Ram', 4], ['Katapult', 3], ['Stamhoofd', 4], ['Kolonist', 5]] },
  3: { name: 'Galliërs', merchant: [750, 24], units: [['Phalanx', 7], ['Zwaardvechter', 6], ['Padvinder', 17], ['Toetatis donder', 19], ['Druideruiter', 16], ['Haeduaan', 13], ['Ram', 4], ['Trebuchet', 3], ['Hoofdman', 5], ['Kolonist', 5]] },
  6: { name: 'Egyptenaren', merchant: [750, 16], units: [['Slavenmilitie', 7], ['Asbewaker', 6], ['Khopesh-krijger', 7], ['Sopdu-verkenner', 16], ['Anhur-wacht', 15], ['Resheph-strijdwagen', 10], ['Ram', 4], ['Stenen katapult', 3], ['Nomarch', 4], ['Kolonist', 5]] },
  7: { name: 'Hunnen', merchant: [500, 20], units: [['Huurling', 6], ['Boogschutter', 6], ['Spotter', 19], ['Steppenruiter', 16], ['Scherpschutter', 15], ['Plunderaar', 14], ['Ram', 4], ['Katapult', 3], ['Logades', 5], ['Kolonist', 5]] },
  8: { name: 'Spartanen', merchant:[500,14], units: [['Hopliet', 6], ['Schildwacht', 9], ['Schilddrager', 8], ['Twinsteel Therion', 6], ['Elpida-ruiter', 16], ['Corinthische verpletteraar', 9], ['Ram', 4], ['Ballista', 3], ['Ephor', 4], ['Kolonist', 5]] },
  9: { name: 'Vikingen', merchant: [750,18], units: [['Thrall',7],['Schildmaagd',7],['Berserker',5],['Oog van Heimdall',9],['Huskarlruiter',12],['Zegen van de Valkyrie',9],['Ram',4],['Katapult',3],['Jarl',5],['Kolonist',5]] },
  5: { name: 'Nataren' },
  4: { name: 'Natuur' }
};

export const PLAYABLE = [1, 2, 3, 6, 7, 8, 9];

// Alleen gewone links. De gebruiker opent zelf de pagina en beslist in het spel.
// https://support.travian.com/en/articles/157-in-game-links-you-can-use
export function gameLink(host, type, x, y) {
  if (!/^(?:[a-z0-9-]+\.)+travian\.com$/i.test(host || '')) return '';
  if (![x,y].every(v => Number.isInteger(v) && Math.abs(v)<=200)) return '';
  const paths = { tile:'position_details.php?', market:'build.php?gid=17&t=5&', rally:'build.php?id=39&tt=2&' };
  if (!Object.hasOwn(paths,type)) return '';
  return 'https://' + host + '/' + paths[type] + 'x=' + x + '&y=' + y;
}

export function tribeName(t) { return (TRIBES[t] && TRIBES[t].name) || 'Onbekend'; }

export function units(t) { return (TRIBES[t] && TRIBES[t].units) || []; }

// Afstand op de rondlopende kaart.
export function dist(a, b) {
  let dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
  dx = Math.min(dx, MAP - dx);
  dy = Math.min(dy, MAP - dy);
  return Math.sqrt(dx * dx + dy * dy);
}

// Looptijd in seconden. Toernooiveld: +20 % snelheid per niveau, alleen voorbij de eerste 20 velden.
export function movementFactor(worldSpeed = 1) {
  return ({1:1,2:2,3:2,5:2,10:4})[worldSpeed] || 1;
}

// https://support.travian.com/articles/20 en /en/articles/71-troops-speed-increase-and-tournament-square
export function travelSec(d, speed, ts = 0, worldSpeed = 1, {boots=0, standard=0, artefact=1}={}) {
  const v = speed * movementFactor(worldSpeed) * (1+standard/100) * artefact;
  if (!(v>0) || !(d>=0) || ts<0 || ts>20) return NaN;
  return Math.round((Math.min(d,20) + Math.max(0,d-20)/(1+0.2*ts+boots/100))/v*3600);
}

export function estimateTrip(d, plan, worldSpeed) {
  return plan.exact || travelSec(d, Number(plan.speed), Number(plan.ts)||0, worldSpeed, plan);
}

// Handelaren: hoeveel nodig en hoe lang onderweg (zonder alliantiebonus of handelskantoor).
export function merchants(tribe, total) {
  const m = TRIBES[tribe] && TRIBES[tribe].merchant;
  if (!m || !(total > 0)) return null;
  return { count: Math.ceil(total / m[0]), capacity: m[0], speed: m[1] };
}

// Een genoteerde reistijd uit de marktplaats krijgt voorrang op de raming.
export function shipment(request,p,tribe,worldSpeed=1) {
  const speed=merchants(tribe,1)?.speed;
  const known=[p.fx,p.fy,request.x,request.y].every(Number.isInteger);
  const sec=p.exact || (known && speed?travelSec(dist({x:p.fx,y:p.fy},request),speed,0,worldSpeed):null);
  if (!sec) return null;
  return {sec,eta:p.sent && p.sentAt?p.sentAt+sec*1000:null,latest:request.deadline?request.deadline-sec*1000:null};
}

// "2:13:45", "13:45" of "45" naar seconden.
export function parseDuration(s) {
  const p = String(s || '').trim().split(':').map(v => v.trim());
  if (!p.length || p.some(v => !/^\d+$/.test(v)) || p.length > 3 || p.slice(1).some(v=> Number(v)>59)) return NaN;
  return p.reduce((acc, v) => acc * 60 + Number(v), 0);
}

export function fmtDuration(sec) {
  if (!isFinite(sec)) return '–';
  const neg = sec < 0;
  let s = Math.abs(Math.round(sec));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const core = (d ? d + 'd ' : '') + String(h).padStart(d ? 2 : 1, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  return (neg ? '−' : '') + core;
}

// Servertijd: alle tijden in de tool staan in servertijd (offset in minuten t.o.v. UTC).
export function serverParts(ms, offsetMin = 0) {
  const d = new Date(ms + offsetMin * 60000);
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), wd: d.getUTCDay() };
}

const DAYS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const p2 = n => String(n).padStart(2, '0');

export function fmtClock(ms, offsetMin = 0) {
  const t = serverParts(ms, offsetMin);
  return p2(t.h) + ':' + p2(t.mi) + ':' + p2(t.s);
}

export function fmtWhen(ms, offsetMin = 0, now = Date.now()) {
  if (!isFinite(ms)) return '–';
  const t = serverParts(ms, offsetMin), n = serverParts(now, offsetMin);
  const clock = p2(t.h) + ':' + p2(t.mi) + ':' + p2(t.s);
  if (t.y === n.y && t.mo === n.mo && t.d === n.d) return 'vandaag ' + clock;
  const tomorrow = serverParts(now + 86400000, offsetMin);
  if (t.y === tomorrow.y && t.mo === tomorrow.mo && t.d === tomorrow.d) return 'morgen ' + clock;
  return DAYS[t.wd] + ' ' + t.d + ' ' + MONTHS[t.mo] + ' ' + clock;
}

// Waarde voor <input type="datetime-local" step="1"> in servertijd.
export function toLocalInput(ms, offsetMin = 0) {
  if (!isFinite(ms)) return '';
  const t = serverParts(ms, offsetMin);
  return t.y + '-' + p2(t.mo + 1) + '-' + p2(t.d) + 'T' + p2(t.h) + ':' + p2(t.mi) + ':' + p2(t.s);
}

export function fromLocalInput(v, offsetMin = 0) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(v || ''));
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) - offsetMin * 60000;
}

// "12|-34", "(12|-34)", "12 -34" of "12,-34" naar {x,y}.
export function parseXY(s) {
  const t = String(s || '').replace(/[()‭‬−]/g, c => (c === '−' ? '-' : ''));
  // Eerst de vorm met een streep (x|y), de laatste op de regel; anders twee getallen met spatie of komma.
  const piped = [...t.matchAll(/(?<!\d)(-?\d{1,3})\s*\|\s*(-?\d{1,3})(?!\d)/g)].pop();
  const m = piped || /^\s*(-?\d{1,3})\s*[,;\s]\s*(-?\d{1,3})\s*$/.exec(t);
  if (!m) return null;
  const x = +m[1], y = +m[2];
  if (Math.abs(x) > 200 || Math.abs(y) > 200) return null;
  return { x, y };
}

export function fmtXY(p) { return p ? '(' + p.x + '|' + p.y + ')' : '–'; }

export function fmtNum(n) {
  if (!isFinite(n)) return '–';
  return Math.round(n).toLocaleString('nl-NL');
}

// Opzettelijk één ondubbelzinnige regel per melding. Bij relatieve tijden blijft
// het tijdstip van plakken het uitgangspunt, ook tijdens controle van het voorbeeld.
export function parseIncoming(text, now, offset=0) {
  const rows = [];
  for (const raw of text.split(/\r?\n/).filter(s=>s.trim())) {
    const line = raw.replace(/[\u202a-\u202e\u2066-\u2069]/g,'').replaceAll('−','-');
    const matches = [...line.matchAll(/(?<!\d)(-?\d{1,3})\s*\|\s*(-?\d{1,3})(?!\d)/g)];
    const times = [...line.matchAll(/(?<!\d)(?:(\d{4}-\d{2}-\d{2})[ T])?(\d{1,2}):([0-5]\d):([0-5]\d)(?!\d)/g)];
    const p = matches.length === 1 && parseXY(matches[0][0]);
    if (!p || times.length !== 1) { rows.push({raw,error:'Gebruik één coördinaat en één tijd.'}); continue; }
    const [full,day,h,m,s] = times[0];
    const relative = /(?:\bover|\bin|\+)\s*$/i.test(line.slice(0,times[0].index));
    const dayString = day || toLocalInput(now,offset).slice(0,10);
    const timestamp = dayString+'T'+h.padStart(2,'0')+':'+m+':'+s;
    let arrival = relative ? now+parseDuration(h+':'+m+':'+s)*1000 : fromLocalInput(timestamp,offset);
    if (!relative && timestamp!==toLocalInput(arrival,offset) || relative && day) { rows.push({raw,error:'Controleer datum en tijd.'}); continue; }
    if (!day && !relative && arrival <= now) arrival += 86400000;
    if (arrival <= now) { rows.push({raw,error:'Aankomst is voorbij.'}); continue; }
    const attacker = line.split(';').at(1)?.trim() || '';
    rows.push({raw,...p,arrival,attacker});
  }
  return rows;
}

export function helpOptions(d, reports, replies, people, now, multiplier) {
  const byId = new Map(people.map(m=>[m.id,m]));
  const options = [];
  for (const r of reports) {
    const m = byId.get(r.memberId);
    if (!m || m.id===d.memberId || !r.available || m.status!=='actief' || now-(r.upd||r.at)>48*3600000) continue;
    const booked = replies.filter(p => (p.memberId || p.by)===m.id && p.fx===r.x && p.fy===r.y && p.callId && (p.upd || p.at) >= (r.upd || r.at));
    const units = Math.max(0,r.infantry+r.cavalry-booked.reduce((n,p)=>n+(p.units || 0),0));
    if (!units) continue;
    const speed = Number(r.speed) || 6;
    const seconds = travelSec(dist(r,d),speed,r.ts || 0,multiplier);
    const latest = d.arrival-seconds*1000;
    options.push({r,m,units,speed,seconds,latest,onTime:latest>=now});
  }
  return options.sort((a,b)=>a.seconds-b.seconds || b.units-a.units);
}

// Ledenruimte: elk ambassadeniveau van de oprichter geeft 3 plaatsen, tot 60.
export function embassyCapacity(level) { return Math.min(60, Math.max(0, Math.floor(level || 0)) * 3); }
