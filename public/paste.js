// Herkent welk Travian-scherm iemand heeft geplakt en leest er de gegevens uit. Alleen tekst die de
// speler zelf kopieert: er gaat niets naar het spel en de geplakte tekst wordt nergens bewaard.
// Alles wat hier uitkomt is een voorstel; het venster toont het voordat er iets wordt opgeslagen.
import { serverNow } from './clock.js';
import { dist, normVillageName, parseIncoming, parseTroopPaste, parseXY, pasteText } from './calc.js';
import { parseReport } from './reports.js';
import { isThreatText, parseHero } from './threats.js';
import { validFarmName } from './farms.js';

export const PASTE_LIMIT = 200000;
const DAY = 86400000, QUARTER = 900000;
// \b werkt niet bij Griekse en Turkse letters, dus de woordgrens staat er zelf in.
const words = list => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu');
const ATTACK = words('aanval(?:len)?|valt|attacks?|attacking|angriffe?|greift|attacch[io]|attacco|attacca|ataques?|ataca|attaques?|saldırı(?:lar|sı)?|επιθέσεις|επίθεση|επιτίθεται');
const RAID = words('overval(?:len|t)?|plundering(?:en)?|plundert|raids?|raiding|raubz(?:ug|üge)|überf(?:all|älle|ällt)|razzi[ae]|incursion[ei]?|incursiones|asaltos?|atracos?|saqueos?|pillages?|yağma(?:lar|sı)?|επιδρομ(?:ή|ές)|λεηλασία');
const SUPPORT = words('versterking(?:en)?|ondersteuning|reinforcements?|supports?|verstärkung(?:en)?|unterstützung(?:en)?|rinforz[oi]|refuerzos?|renforts?|destek|takviye|ενίσχυση|ενισχύσεις');
const RETURN = words('terugkeer|terugkerende?|terugkomst|returns?|returning|rückkehr|rückkehrende?|zurückkehrende?|ritorno|rientro|di ritorno|regreso|regresan(?:do)?|retour|dönüş|dönen|επιστροφή|επιστρέφουν');
const HOME = words('eigen troepen|troepen in dit dorp|own troops|troops in this village|eigene truppen|truppen in diesem dorf|truppe proprie|truppe in questo villaggio|tropas propias|tropas en esta aldea|troupes dans ce village|kendi birlikler(?:in|i)?|δικά σου στρατεύματα');
const HOME_ROW = words('eigen troepen|own troops|eigene truppen|truppe proprie|tropas propias|troupes présentes|kendi birlikler|δικά σου στρατεύματα');
const INBOUND = words('inkomende?|binnenkomende?|aankomende?|incoming|coming|ankommende?|eintreffende?|in arrivo|entrantes?|llegando|entrant(?:e?s)?|gelen|εισερχόμεν(?:α|ες|οι)');
const OUTBOUND = words('uitgaande?|onderweg|outgoing|on (?:the|its|their) way|ausgehende?|unterwegs|in uscita|in viaggio|underway|salientes?|en camino|sortant(?:e?s)?|giden|εξερχόμεν(?:α|ες|οι)');
const MERCHANT = words('handela(?:ar|ren)|merchants?|traders?|händler|mercant[ei]|comerciantes?|mercaderes?|marchands?|tüccar(?:lar)?|έμποροι');
const TRANSPORT = words('transport(?:e|en|s)?|trasport[oi]|transportes?|zending(?:en)?|lieferung(?:en)?|deliver(?:y|ies)|consegn[ae]|envíos?|nakliye|μεταφορά');
const TO_WORD = words('naar|to|nach|an|a|verso|para|hacia|à|vers');
const FROM_WORD = /(?<!\p{L})(?:uit|van|from|aus|von|dal?|de|desde)\s+(.+)$/iu;
const IN_BEFORE = /(?:^|[^\p{L}])(?:over|in|innerhalb(?: von)?|tra|fra|en|dentro de|dans|σε)\s*:?\s*$|\+\s*$/iu;
const AT_BEFORE = /(?:^|[^\p{L}])(?:om|at|um|alle(?: ore)?|ore|a las|à|saat|στις)\s*:?\s*$/iu;
const HOURS_AFTER = /^\s*(?:uur|uren|u|hrs?|hours?|h|std|stunden?|ore|horas?|heures?|saat|ώρες)(?!\p{L})/iu;
const SERVER_CLOCK = /(?:servertijd|server\s?time|serverzeit|ora (?:del )?server|hora del servidor|heure (?:du )?serveur|sunucu saati|ώρα διακομιστή)\s*:?\s*(\d{1,2}):([0-5]\d):([0-5]\d)/iu;
const XP = /^(?:ervaring|ervaringspunten|experience|erfahrung|esperienza|experiencia|expérience|deneyim|εμπειρία)\s*:?$/iu;
const LEVEL = /(?:^|\s)(?:level|niveau|stufe|livello|nivel|seviye|επίπεδο)\s+(\d{1,3})$/iu;
const ATTACKER = words('aanvaller|attacker|angreifer|attaccante|atacante|attaquant|saldıran|επιτιθέμενος');
const DEFENDER = words('verdediger|defender|verteidiger|difensore|defensor|défenseur|savunan|αμυνόμενος');
const NUMBER = /^(?:\d{1,3}(?:[., ]\d{3})+|\d+)$/;
const count = s => Number(s.replace(/\D/g, ''));
const cellsOf = line => line.split('\t').map(s => s.trim()).filter(Boolean);
const coordsIn = s => [...s.matchAll(/(?<![\d|])(-?\d{1,3})\s*\|\s*(-?\d{1,3})(?![\d|])/g)]
  .map(m => ({ x: Number(m[1]), y: Number(m[2]) })).filter(p => Math.abs(p.x) <= 200 && Math.abs(p.y) <= 200);
const bare = s => s.replace(/\(?\s*-?\d{1,3}\s*\|\s*-?\d{1,3}\s*\)?/g, ' ').replace(/\s+/g, ' ').trim();
const same = (a, b) => a.x === b.x && a.y === b.y;

// ---------- koppelingen: het spel zet coördinaten vaak alleen in de link ----------
export function linkCoords(href) {
  const s = String(href || '').replaceAll('&amp;', '&');
  if (!/(?:karte|position_details)\.php/i.test(s)) return null;
  const xy = /[?&]x=(-?\d{1,3})&y=(-?\d{1,3})(?!\d)/.exec(s);
  if (xy) return Math.abs(xy[1]) <= 200 && Math.abs(xy[2]) <= 200 ? { x: Number(xy[1]), y: Number(xy[2]) } : null;
  const id = Number(/[?&](?:d|mapId)=(\d{1,6})(?!\d)/.exec(s)?.[1]);
  return id >= 1 && id <= 401 * 401 ? { x: (id - 1) % 401 - 200, y: 200 - Math.floor((id - 1) / 401) } : null;
}

// Zet achter elke dorpslink de coördinaat. De tekst zelf blijft precies zoals de browser haar kopieerde.
export function addLinkCoords(plain, links) {
  const text = pasteText(plain);
  let out = '', from = 0;
  for (const { text: label, href } of links) {
    const name = pasteText(label).replace(/\s+/g, ' ').trim(), p = linkCoords(href);
    if (!p || !name || coordsIn(name).length) continue;
    let at = text.indexOf(name, from);
    while (at >= 0 && (/[\p{L}\p{N}]/u.test(text[at - 1] || '') || /[\p{L}\p{N}]/u.test(text[at + name.length] || ''))) at = text.indexOf(name, at + 1);
    if (at < 0) continue;
    const end = at + name.length;
    out += text.slice(from, end) + (/^ *\( *-?\d{1,3} *\|/.test(text.slice(end, end + 12)) ? '' : ` (${p.x}|${p.y})`);
    from = end;
  }
  return out + text.slice(from);
}

// ---------- dorpen ----------
export function villageIndex(villages) {
  const byXY = new Map(), byName = new Map();
  for (const v of villages) {
    byXY.set(v.x + '|' + v.y, v);
    const k = normVillageName(v.name);
    if (!k) continue;
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(v);
  }
  return { at: p => byXY.get(p.x + '|' + p.y), named: name => byName.get(normVillageName(name)) || [] };
}
// Het langste dorp waarvan de hele naam in de tekst staat. Bij gelijke namen gaat een eigen dorp voor.
function namedIn(text, villages, mine) {
  const hay = normVillageName(text);
  const hits = villages.filter(v => {
    const n = normVillageName(v.name);
    for (let at = n ? hay.indexOf(n) : -1; at >= 0; at = hay.indexOf(n, at + 1))
      if (!/[\p{L}\p{N}]/u.test(hay[at - 1] || '') && !/[\p{L}\p{N}]/u.test(hay[at + n.length] || '')) return true;
    return false;
  }).sort((a, b) => b.name.length - a.name.length);
  const best = hits.filter(v => v.name.length === hits[0].name.length);
  const own = best.length > 1 ? best.filter(v => mine.some(m => same(m, v))) : best;
  return own.length === 1 ? own[0] : null;
}

// ---------- tijden ----------
function timesIn(line) {
  return [...line.matchAll(/(?<![\d:.|/-])(\d{1,3}):([0-5]\d)(?::([0-5]\d))?(?![\d:])/g)].flatMap(m => {
    const before = line.slice(0, m.index), after = line.slice(m.index + m[0].length);
    // Een tijd met een datum ervoor hoort bij een rapport, niet bij een beweging.
    if (/\d[./-]\d{1,4}\.?,?\s*$/.test(before)) return [];
    const seconds = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] || 0);
    const kind = IN_BEFORE.test(before) ? 'in' : AT_BEFORE.test(before) ? 'at' : HOURS_AFTER.test(after) || Number(m[1]) > 23 ? 'in' : '';
    return [{ kind, seconds, exact: m[3] != null }];
  });
}
const floorTo = (limit, step, rest) => Math.floor((limit - rest) / step) * step + rest;
const nearest = (goal, step, rest) => Math.round((goal - rest) / step) * step + rest;

// Het moment waarop het scherm is gekopieerd. Een speler kan in het spel een andere tijdzone hebben
// ingesteld; dan kloppen alleen de minuten binnen het kwartier en vraagt het voorbeeld om controle.
export function copyMoment(text, now, offset = 0) {
  const m = SERVER_CLOCK.exec(text);
  if (!m) return { at: now, sure: true };
  const local = (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000 - offset * 60000;
  const day = floorTo(now + 90000, DAY, local);
  if (now - day <= QUARTER) return { at: day, sure: true };
  return { at: floorTo(now + 90000, QUARTER, local), sure: false };
}
// Duur en kloktijd controleren elkaar. De kloktijd is op de seconde, de duur zegt welke dag en welk uur.
function arrivalOf(times, ref, offset) {
  const span = times.find(x => x.kind === 'in'), clock = times.find(x => x.kind === 'at') || (span && times.find(x => !x.kind));
  if (!span && !clock) return null;
  const local = clock && clock.seconds * 1000 - offset * 60000;
  if (!span) return { at: floorTo(ref.at, DAY, local) + DAY, sure: ref.sure };
  const guess = ref.at + span.seconds * 1000;
  if (!clock) return { at: guess, sure: ref.sure };
  const slack = clock.exact ? 0 : 60000;
  const day = nearest(guess, DAY, local);
  if (Math.abs(day - guess) <= QUARTER) return { at: slack && Math.abs(day - guess) <= slack ? guess : day, sure: true };
  const quarter = nearest(guess, QUARTER, local);
  return { at: slack && Math.abs(quarter - guess) <= slack ? guess : quarter, sure: false };
}

// ---------- troepenbewegingen ----------
const typeOf = s => HOME.test(s) ? 'home' : RETURN.test(s) ? 'return' : RAID.test(s) ? 'raid' : ATTACK.test(s) ? 'attack' : SUPPORT.test(s) ? 'support' : '';
const heading = line => !line.includes('\t') && line.length <= 60 && !timesIn(line).length &&
  (INBOUND.test(line) ? 'in' : OUTBOUND.test(line) ? 'out' : '');

function movements(lines) {
  const found = [];
  let section = '', open = null;
  const close = end => { if (open) { open.end = end; found.push(open); } open = null; };
  lines.forEach((line, i) => {
    const cells = cellsOf(line);
    if (!cells.length) return;
    const side = heading(line);
    if (side) { close(i); section = side; return; }
    const type = typeOf(line);
    if (type) {
      close(i);
      const split = cells.length > 1 && !typeOf(cells[0]);
      const above = !split && i ? lines[i - 1].trim() : '';
      const useAbove = above && above.length <= 60 && !above.includes('\t') && !timesIn(above).length && !heading(above) && !typeOf(above) && !NUMBER.test(above);
      const total = cells.length === 1 && /^(\d{1,3})\s*[x×]?\s+[\p{L} ]+$/u.exec(line.trim());
      open = { type, section, start: useAbove && coordsIn(above).length ? i - 1 : i, name: split ? cells[0] : useAbove ? above : '',
        title: split ? cells.slice(1).join(' ') : line, split, n: total ? Math.max(1, Number(total[1])) : 1, body: [], times: timesIn(line), at: i };
      return;
    }
    if (!open) return;
    const times = timesIn(line);
    if (times.length && (!open.times.length || i - open.at <= 2)) { if (!open.times.length) open.at = i; open.times.push(...times); }
    else if (open.times.length && i - open.at > 2) { close(i); return; }
    if (!open.times.length) open.body.push(line);
  });
  close(lines.length);
  return found;
}

function readAttacks(lines, ref, { offset = 0, now, index, mine: home = [], targets = home, friends = targets }) {
  const rows = [], foreign = [];
  let own = 0, past = 0;
  // Een verzamelplaats hoort bij één dorp: de coördinaat onder "Eigen troepen".
  const homeRow = lines.findIndex(l => HOME_ROW.test(l)), here = homeRow < 0 ? null : coordsIn(lines[homeRow + 1] || '')[0];
  for (const m of movements(lines)) {
    if (m.type === 'home' || !m.times.length) continue;
    const fromXY = coordsIn(m.name)[0] || coordsIn(m.body.join('\n'))[0], name = bare(m.name);
    const mine = fromXY ? friends.some(v => same(v, fromXY)) : !!name && friends.some(v => normVillageName(v.name) === normVillageName(name));
    if (m.section === 'out' || mine || m.type === 'return') { own++; continue; }
    foreign.push(m);
    if (m.type === 'support') continue;
    const byName = fromXY ? [] : index.named(name);
    const from = fromXY ? { ...fromXY, ...pick(index.at(fromXY)) } : byName.length === 1 ? { x: byName[0].x, y: byName[0].y, ...pick(byName[0]) } : null;
    const toXY = coordsIn(m.title)[0];
    const to = toXY ? friends.find(v => same(v, toXY)) || toXY : namedIn(m.title, targets, home) || here && (friends.find(v => same(v, here)) || here) || null;
    const when = arrivalOf(m.times, ref, offset);
    if (when && when.at <= now) { past++; continue; }
    // Een losse regel boven de kop kan van alles zijn. Alleen een naam in dezelfde tabelrij telt.
    rows.push({ from, fromName: !from && m.split ? name.slice(0, 40) : '', to, raid: m.type === 'raid', waves: m.n,
      arrival: when?.at ?? null, last: when?.at ?? null, sure: !!when?.sure, ...(when ? {} : { error: 'time' }) });
  }
  return { rows: waves(rows), own, past, foreign };
}
const pick = v => v ? { name: v.name, player: v.player, uid: v.uid } : {};

// Golven van hetzelfde dorp die vlak na elkaar landen vormen samen één oproep.
function waves(rows) {
  const out = [];
  for (const r of rows.sort((a, b) => (a.arrival ?? 0) - (b.arrival ?? 0))) {
    const group = r.from && !r.error && out.findLast(o => o.from && !o.error && same(o.from, r.from) && o.raid === r.raid &&
      (o.to?.x === r.to?.x && o.to?.y === r.to?.y) && r.arrival - o.last <= 5000);
    if (group) { group.waves += r.waves; group.last = r.arrival; group.sure &&= r.sure; } else out.push(r);
  }
  return out;
}

// Welke oproepen de gelezen aanvallen opleveren. De website en de Discord-bot gebruiken allebei deze regel.
// Elk deel is { r, to } met een opdracht (op), met known (staat er al in) of met error: time, pick, village of past.
const CLOSE = 5000;
export function planCalls(rows, { targets, calls, now = serverNow(), picked = '', raid = '', canEdit = () => true }) {
  return rows.map(r => {
    const spot = r.to || targets.find(v => v.x + '|' + v.y === picked);
    if (r.error) return { r, error: 'time' };
    if (!spot) return { r, error: 'pick' };
    const to = targets.find(v => same(v, spot));
    if (!to) return { r, to: spot, error: 'village' };
    if (r.arrival <= now) return { r, to, error: 'past' };
    const origin = r.from?.x != null;
    const old = calls.find(d => same(d, to) && Math.abs(d.arrival - r.arrival) <= CLOSE &&
      (!origin || d.ax == null || d.ax === r.from.x && d.ay === r.from.y));
    if (old) {
      const before = Number(old.waves) || 1;
      return r.waves > before && canEdit(old)
        ? { r, to, more: before, op: { op: 'merge', col: 'defense', id: old.id, ifV: old._v, data: { waves: Math.min(99, r.waves) } } }
        : { r, to, known: true };
    }
    return { r, to, op: { op: 'set', col: 'defense', data: { x: to.x, y: to.y, vName: to.name, memberId: to.memberId, arrival: r.arrival,
      attacker: r.from?.player || '', ...(origin ? { ax: r.from.x, ay: r.from.y } : {}), status: 'open', kind: 'onbekend',
      waves: Math.min(99, r.waves), need: 'def', note: [r.raid ? raid : '', r.fromName].filter(Boolean).join(' · ') } } };
  });
}

// Zelf getypte regels: "Haven (12|-3) over 03:00:00; Noord".
function typedAttacks(text, now, offset) {
  const lines = text.split('\n').filter(s => s.trim());
  if (!lines.length || lines.length > 50 || !lines.every(s => coordsIn(s).length === 1 && /\d{1,2}:\d\d:\d\d/.test(s))) return [];
  return parseIncoming(lines.join('\n'), now, offset).map(r => r.error ? { error: 'time', to: parseXY(r.raw), from: null, waves: 1 }
    : { to: { x: r.x, y: r.y }, from: r.attacker ? { player: r.attacker } : null, fromName: '', arrival: r.arrival, last: r.arrival, waves: 1, raid: false, sure: true });
}

// ---------- handelaren ----------
function goodsIn(line) {
  const s = line.replace(/^[\p{L}\s:]+(?=\d)/u, '').replace(/\s*(?:[x×]\s*\d+|\d+\s*[x×])\s*$/i, '');
  const m = /^(\d[\d.,]*)(?:\s*[|+/]\s*|\s+)(\d[\d.,]*)(?:\s*[|+/]\s*|\s+)(\d[\d.,]*)(?:\s*[|+/]\s*|\s+)(\d[\d.,]*)$/.exec(s.trim());
  return m && m.slice(1).every(n => NUMBER.test(n)) ? m.slice(1).map(count) : null;
}
function readMerchants(lines, ref, { offset = 0, now, index }) {
  if (!lines.some(l => MERCHANT.test(l) || TRANSPORT.test(l))) return { rows: [], own: 0, past: 0 };
  const loads = [];
  let section = '', cur = null, loose = [];
  // Bouwkosten met een bouwtijd zien er net zo uit. Zonder transportkop of tussenkop telt het niet mee.
  const flush = () => { if (cur?.goods && cur.times.length && (cur.head || cur.section)) loads.push(cur); cur = null; };
  const start = (i, head = '') => { flush(); cur = { i, head, section, times: [], goods: null, at: i }; };
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    if (cur && i - cur.i > 15) flush();
    const times = timesIn(line), side = heading(line);
    if (MERCHANT.test(line) && (side || RETURN.test(line)) && !times.length) {
      flush(); loose = [];
      section = RETURN.test(line) ? 'return' : side;
      return;
    }
    if (TRANSPORT.test(line) || (RETURN.test(line) && !times.length)) { start(i, line); loose = []; }
    if (times.length) {
      if (!cur || (cur.times.length && i - cur.at > 2)) start(i);
      if (!cur.times.length) cur.at = i;
      cur.times.push(...times);
      return;
    }
    let goods = goodsIn(line);
    if (NUMBER.test(line.trim())) { loose.push(count(line)); if (loose.length === 4) { goods = loose; loose = []; } } else loose = [];
    if (goods) { if (!cur || cur.goods) start(i); cur.goods = goods; }
  });
  flush();
  const rows = [];
  let own = 0, past = 0;
  for (const l of loads) {
    const word = TRANSPORT.exec(l.head), tail = word ? l.head.slice(word.index + word[0].length) : '';
    const away = word && TO_WORD.test(tail.trim().split(/\s+/)[0] || '');
    if (RETURN.test(l.head) || l.section === 'return' || l.section === 'out' || away) { own++; continue; }
    const cells = cellsOf(l.head), p = coordsIn(l.head)[0], village = bare(FROM_WORD.exec(tail)?.[1] || '');
    const spots = p ? [index.at(p)].filter(Boolean) : index.named(village);
    const player = spots.length === 1 ? spots[0].player : cells.length > 1 && !TRANSPORT.test(cells[0]) ? bare(cells[0]) : '';
    const when = arrivalOf(l.times, ref, offset), [wood, clay, iron, crop] = l.goods;
    if (!l.goods.some(n => n > 0)) continue;
    if (when && when.at <= now) { past++; continue; }
    rows.push({ arrival: when?.at ?? null, sure: !!when?.sure, player: String(player || '').replace(/[<>;\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, 40),
      village: spots.length === 1 ? spots[0].name : village, wood, clay, iron, crop, ...(when ? {} : { error: 'time' }) });
  }
  return { rows: rows.sort((a, b) => (a.arrival ?? 0) - (b.arrival ?? 0)), own, past };
}
// De grondstoffenbalk bovenaan: pakhuis, hout, klei, ijzer, graansilo, graan (en vrij graan).
export function stockBar(lines) {
  const nums = lines.map(l => NUMBER.test(l.trim()) ? count(l) : null);
  for (let i = 0; i + 6 <= nums.length; i++) {
    const [store, wood, clay, iron, granary, crop] = nums.slice(i, i + 6);
    if ([store, wood, clay, iron, granary, crop].includes(null)) continue;
    if (store >= 800 && granary >= 800 && store % 100 === 0 && granary % 100 === 0 && Math.max(wood, clay, iron) <= store && crop <= granary)
      return { store, wood, clay, iron, granary, crop };
  }
  return null;
}

// ---------- farmlijst ----------
const fits = (a, b, shown) => Math.abs(dist(a, b) - shown) < 0.0501;
function findTarget({ label, pop, away }, index, mine) {
  const p = coordsIn(label)[0];
  if (p) return p;
  const all = index.named(label), near = all.filter(v => mine.some(m => fits(m, v, away)));
  const exact = list => list.length === 1 ? list : list.filter(v => v.pop === pop);
  const hit = exact(near.length ? near : all.filter(v => v.pop === pop));
  return hit.length === 1 ? { x: hit[0].x, y: hit[0].y } : null;
}
function readFarms(lines, { index, mine = [] }) {
  const lists = [];
  let cur = null, above = '';
  for (const line of lines) {
    const cells = cellsOf(line);
    if (!cells.length) continue;
    if (cells.length === 1) {
      const head = /^(?:(.{1,60}?)\s+)?\d{1,3}\s*\/\s*\d{1,3}\s+\p{L}/u.exec(cells[0]);
      if (head && (head[1] || above)) { cur = { name: head[1] || above, targets: [] }; lists.push(cur); }
      above = cells[0];
      continue;
    }
    if (cells.length < 3 || cells.length > 6 || !NUMBER.test(cells[1]) || !/^\d{1,3}(?:[.,]\d)?$/.test(cells[2])) continue;
    const row = { label: cells[0], pop: count(cells[1]), away: Number(cells[2].replace(',', '.')) };
    if (!(row.away > 0)) continue;
    if (!cur) {
      if (!coordsIn(row.label).length || !/[.,]/.test(cells[2])) continue;
      cur = { name: '', targets: [] };
      lists.push(cur);
    }
    cur.targets.push(row);
  }
  const out = lists.filter(l => l.targets.length).map(l => {
    const rows = [], missing = [], seen = new Set();
    for (const target of l.targets) {
      const p = findTarget(target, index, mine);
      if (!p) { missing.push(target.label.slice(0, 40)); continue; }
      const key = p.x + '|' + p.y;
      if (!seen.has(key)) { seen.add(key); rows.push({ ...p, away: target.away }); }
    }
    const score = v => rows.filter(r => fits(v, r, r.away)).length;
    const from = [...mine].sort((a, b) => score(b) - score(a))[0];
    return { name: l.name, from: from && score(from) ? from.name : '', rows: rows.map(({ x, y }) => [x, y]), missing };
  });
  return farmNames(out);
}
// Namen moeten uniek en eenvoudig zijn. Elk dorp heeft vaak een eigen "Farm 1".
function farmNames(lists) {
  const clean = s => pasteText(s).replace(/[^\p{L}\p{M}\p{N} ._+()|#'–-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim();
  const used = new Set();
  return lists.map((l, i) => {
    const base = validFarmName(clean(l.name)) ? clean(l.name) : 'Travian ' + (i + 1);
    const again = lists.some((o, j) => j !== i && clean(o.name).toLowerCase() === base.toLowerCase());
    const options = [again && l.from ? clean(`${base.slice(0, 22)} (${l.from.slice(0, 14)})`) : base, ...Array.from({ length: lists.length }, (_, n) => `${base.slice(0, 34)} ${n + 2}`)];
    const name = options.find(n => validFarmName(n) && !used.has(n.toLowerCase()));
    used.add(name.toLowerCase());
    return { ...l, name };
  });
}

// ---------- held ----------
function readHero(raw, lines) {
  if (raw.length <= 4000) {
    const typed = parseHero(raw);
    if (typed) return typed;
  }
  const at = lines.findIndex((l, i) => XP.test(l.trim()) && NUMBER.test((lines[i + 1] || '').trim()));
  const top = lines.findIndex(l => LEVEL.test(l.trim()));
  if (at < 0 || top < 0) return null;
  const title = lines[top].trim(), level = Number(LEVEL.exec(title)[1]), xp = count(lines[at + 1]);
  if (level > 100 || xp > 1e9) return null;
  const out = { level, xp }, player = title.replace(LEVEL, '').replace(/[\s:–-]+$/, '').trim();
  if (player && player.length <= 40 && isThreatText(player)) out.player = player;
  const gear = [];
  for (const l of lines.slice(at)) {
    const bonus = /^\+\s?\d[\d.,]*\s?%?\s+\p{L}.*$/u.exec(l.trim())?.[0];
    if (bonus && !gear.includes(bonus) && isThreatText(bonus) && [...gear, bonus].join(', ').length <= 180) gear.push(bonus);
  }
  if (gear.length) out.equipment = gear.join(', ');
  return out;
}

// ---------- herkennen ----------
// Geeft de soorten terug die in de tekst staan, de belangrijkste eerst.
export function readScreen(text, ctx = {}) {
  const raw = pasteText(text);
  if (!raw.trim() || raw.length > PASTE_LIMIT) return [];
  // De servertijd staat soms op een eigen regel. Zonder deze stap lijkt het een aankomsttijd.
  const lines = raw.replace(SERVER_CLOCK, '').split('\n'), now = ctx.now ?? serverNow();
  const c = { ...ctx, now, offset: ctx.offset || 0, index: ctx.index || villageIndex([]) };
  const lists = readFarms(lines, c);
  if (lists.length) return [{ kind: 'farms', lists }];
  if (ATTACKER.test(raw) && DEFENDER.test(raw) && parseReport(raw, { tz: c.offset }).rows) return [{ kind: 'report' }];
  const ref = copyMoment(raw, now, c.offset);
  const goods = readMerchants(lines, ref, c);
  if (goods.rows.length) return [{ kind: 'merchants', rows: goods.rows, stock: stockBar(lines) }];
  const parts = [], attacks = readAttacks(lines, ref, c);
  if (attacks.rows.length) parts.push({ kind: 'attacks', rows: attacks.rows });
  else {
    const typed = typedAttacks(raw, now, c.offset);
    if (typed.length) return [{ kind: 'attacks', rows: typed }];
    const hero = readHero(raw, lines);
    if (hero) return [{ kind: 'hero', hero }];
  }
  // Troepen van een ander die onderweg zijn, horen niet bij de eigen troepenopgave.
  const rest = lines.filter((_, i) => !attacks.foreign.some(m => i >= m.start && i < m.end)).join('\n');
  const troops = parseTroopPaste(rest);
  if (troops.rows.some(r => !r.detail || r.hero || r.u.some(n => n > 0))) parts.push({ kind: 'troops', text: rest, n: troops.rows.length });
  if (parts.length) return parts;
  if (goods.past || attacks.past) return [{ kind: 'past' }];
  return goods.own || attacks.own ? [{ kind: 'own' }] : [];
}
