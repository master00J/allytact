// Rekenhulp voor afstanden, looptijden en tijden. Gedeeld door browser en tests.
// Alleen standaardwaarden van Travian Legends (x1); bij twijfel kan een lid zelf een snelheid invullen.
import { serverNow } from './clock.js';
import { numberLocale, t, unitLabel, tribeLabel } from './i18n.js';
import { ROUTE_EVERY } from './policy.js';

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

// Basiswaarden Travian Legends, smidse 0: aanval, def. infanterie, def. cavalerie, graanverbruik.
export const UNIT_COMBAT = {
  1: [[40,35,50,1],[30,65,35,1],[70,40,25,1],[0,20,10,2],[120,65,50,3],[180,80,105,4],[60,30,75,3],[75,60,10,6],[50,40,30,5],[0,80,80,1]],
  2: [[40,20,5,1],[10,35,60,1],[60,30,30,1],[0,10,5,1],[55,100,40,2],[150,50,75,3],[65,30,80,3],[50,60,10,6],[40,60,40,4],[10,80,80,1]],
  3: [[15,40,50,1],[65,35,20,1],[0,20,10,2],[100,25,40,2],[45,115,55,2],[140,60,165,3],[50,30,105,3],[70,45,10,6],[40,50,50,4],[0,80,80,1]],
  6: [[10,30,20,1],[30,55,40,1],[65,50,20,1],[0,20,10,2],[50,110,50,2],[110,120,150,3],[55,30,95,3],[65,55,10,6],[40,50,50,4],[0,80,80,1]],
  7: [[35,40,30,1],[50,30,10,1],[0,20,10,2],[120,30,15,2],[110,80,70,2],[180,60,40,3],[65,30,90,3],[45,55,10,6],[50,40,30,4],[10,80,80,1]],
  8: [[50,35,30,1],[0,40,22,1],[40,85,45,1],[90,55,40,1],[55,120,90,2],[195,80,75,3],[65,30,80,3],[50,60,10,6],[40,60,40,4],[10,80,80,1]],
  9: [[45,22,5,1],[20,50,30,1],[70,30,25,2],[0,10,5,1],[45,95,100,2],[160,50,75,2],[65,30,80,3],[50,60,10,6],[40,40,60,4],[10,80,80,1]]
};

// inf/cav/scout voeden de hulpvoorstellen; atk en siege tellen als aanval.
// Hunnen: de scherpschutter (110/80/70) is hybride en telt mee als verdediging te paard.
export const UNIT_CLASS = {
  1: ['atk','inf','atk','scout','atk','atk','siege','siege','chief','settler'],
  2: ['atk','inf','atk','scout','cav','atk','siege','siege','chief','settler'],
  3: ['inf','atk','scout','atk','cav','atk','siege','siege','chief','settler'],
  6: ['inf','inf','atk','scout','cav','atk','siege','siege','chief','settler'],
  7: ['inf','atk','scout','atk','cav','atk','siege','siege','chief','settler'],
  8: ['inf','scout','inf','atk','cav','atk','siege','siege','chief','settler'],
  9: ['atk','inf','atk','scout','cav','atk','siege','siege','chief','settler']
};

const UNIT_ALIASES = {
  1: [['Legionnaire','Legionär','Légionnaire','Legionario'],['Praetorian','Prätorianer','Prétorien','Pretoriano'],['Imperian','Imperianer','Impérian','Imperiano'],['Equites Legati'],['Equites Imperatoris'],['Equites Caesaris'],['Battering Ram','Rammbock','Bélier','Ariete'],['Fire Catapult','Feuerkatapult','Catapulte de feu','Catapulta da fuoco','Catapulta de fuego'],['Senator','Sénateur','Senatore','Senador'],['Settler','Siedler','Colon','Colono']],
  2: [['Clubswinger','Keulenschwinger','Combattant au gourdin','Combattente con clava','Luchador de porra'],['Spearman','Speerkämpfer','Combattant à la lance','Combattente con lancia','Lancero'],['Axeman','Axtkämpfer','Combattant à la hache','Combattente con ascia','Hachero'],['Scout','Kundschafter','Eclaireur','Esploratore','Explorador'],['Paladin','Paladijn','Paladino','Paladín'],['Teutonic Knight','Teutonenreiter','Cavalier teuton','Cavaliere teutonico','Caballero teutón'],['Battering Ram','Rammbock','Bélier','Ariete'],['Catapult','Katapult','Catapulte','Catapulta'],['Chief','Stammesführer','Chef','Capo tribù','Cabecilla'],['Settler','Siedler','Colon','Colono']],
  3: [['Phalange','Falange'],['Swordsman','Schwertkämpfer','Épéiste','Zwaardvechter','Spadaccino','Espadachín'],['Pathfinder','Pfadfinder','Éclaireur','Esploratore','Explorador'],['Theutates Thunder','Toetatis Donder','Theutates Blitz','Donder van Toetatis','Tuono di Toutatis','Trueno de Teutates'],['Druidrider','Druidenreiter','Druide','Druideruiter','Jinete druida'],['Haeduan','Haeduaner','Hédouin','Ediano','Heduano'],['Battering Ram','Rammbock','Bélier','Ariete'],['Trebuchet','Theurgischer Katapult','Trabucco'],['Chieftain','Häuptling','Chef','Capo','Jefe'],['Settler','Siedler','Colon','Colono']],
  6: [['Slave Militia','Sklavenmiliz','Milice d\'esclaves','Milizia di schiavi','Milicia de esclavos'],['Ash Warden','Aschenwächter','Gardien de cendres','Waker van Ash','Asbewaker','Guardiano della Cenere','Guardián de cenizas'],['Khopesh Warrior','Khopesh-Krieger','Guerrier khopesh','Khopesh krijger','Guerriero khopesh','Guerrero jopesh'],['Sopdu Explorer','Sopdu-Entdecker','Explorateur Sopdu','Verkenner van Sopdu','Sopdu-verkenner','Esploratore di Sopdu','Explorador de Sopdu'],['Anhur Guard','Anhur-Wache','Garde Anhur','Wachter van Anhur','Anhur-wacht','Guardia di Anhur','Guardia de Anhur'],['Resheph Chariot','Resheph-Streitwagen','Char de Resheph','Strijdwagen van Resjef','Strijdwagen van Resheph','Resheph-strijdwagen','Carro di Resheph','Carro de Reshef'],['Battering Ram','Rammbock','Bélier','Ariete'],['Stone Catapult','Steinkatapult','Catapulte de pierre','Catapulta di pietra','Catapulta de piedra'],['Nomarch','Nomarque','Nomarca'],['Settler','Siedler','Colon','Colono']],
  7: [['Mercenary','Söldner','Mercenaire','Mercenario'],['Bowman','Bogenschütze','Archer','Arciere','Arquero'],['Spotter','Späher','Observateur','Osservatore','Observador'],['Steppe Rider','Steppenreiter','Cavalier des steppes','Cavaliere delle steppe','Jinete de la estepa'],['Marksman','Scharfschütze','Tireur d\'élite','Cecchino','Tirador'],['Marauder','Plünderer','Maraudeur','Predone','Merodeador'],['Battering Ram','Rammbock','Bélier','Ariete'],['Catapult','Katapult','Catapulte','Catapulta'],['Logades'],['Settler','Siedler','Colon','Colono']],
  8: [['Hoplite','Hoplit','Oplita','Hoplita'],['Sentinel','Schildwache','Sentinella','Centinela'],['Shieldsman','Schildträger','Schilddrager','Portascudo','Escudero'],['Twinsteel Therion'],['Elpida Rider','Elpida-Reiter','Cavaliere Elpida','Jinete Elpida'],['Corinthian Crusher','Korinthischer Zermalmer','Distruttore corinzio','Aplastador corintio'],['Battering Ram','Rammbock','Bélier','Ariete'],['Ballista','Balliste','Balista'],['Ephor','Éphore','Efoso','Éforo'],['Settler','Siedler','Colon','Colono']],
  9: [['Thrall'],['Shield Maiden','Schildmaid','Schildmaagd','Scudiera','Doncella del escudo'],['Berserker'],['Heimdall\'s Eye','Auge des Heimdall','Oeil de Heimdall','Occhio di Heimdall','Ojo de Heimdall'],['Huskarl Rider','Huskarlreiter','Cavaliere Huskarl','Jinete Huskarl'],['Valkyrie\'s Blessing','Segen der Walküre','Benedizione della Valchiria','Bendición de la Valquiria'],['Battering Ram','Rammbock','Bélier','Ariete'],['Catapult','Katapult','Catapulte','Catapulta'],['Jarl'],['Settler','Siedler','Colon','Colono']]
};

const UNIT_SHORT = {
  Legionair:'Leg', Praetoriaan:'Pra', Imperiaan:'Imp', 'Equites Legati':'EL', 'Equites Imperatoris':'EI', 'Equites Caesaris':'EC', Vuurkatapult:'Vka', Senator:'Sen',
  Knuppelvechter:'Knu', Speerman:'Spe', Bijlvechter:'Bij', Verkenner:'Ver', Paladijn:'Pal', 'Germaanse ridder':'Rid', Stamhoofd:'Stm',
  Phalanx:'Pha', Zwaardvechter:'Zwa', Padvinder:'Pad', 'Toetatis donder':'TT', Druideruiter:'Dru', Haeduaan:'Hae', Hoofdman:'Hfd', Trebuchet:'Tre',
  Slavenmilitie:'Sla', Asbewaker:'Asb', 'Khopesh-krijger':'Kho', 'Sopdu-verkenner':'Sop', 'Anhur-wacht':'Anh', 'Resheph-strijdwagen':'Res', 'Stenen katapult':'Ska', Nomarch:'Nom',
  Huurling:'Huu', Boogschutter:'Boo', Spotter:'Spo', Steppenruiter:'Ste', Scherpschutter:'Sch', Plunderaar:'Plu', Logades:'Log',
  Hopliet:'Hop', Schildwacht:'Scw', Schilddrager:'Scd', 'Twinsteel Therion':'Twi', 'Elpida-ruiter':'Elp', 'Corinthische verpletteraar':'Cor', Ballista:'Bal', Ephor:'Eph',
  Thrall:'Thr', Schildmaagd:'Scm', Berserker:'Ber', 'Oog van Heimdall':'Hei', Huskarlruiter:'Hus', 'Zegen van de Valkyrie':'Val', Jarl:'Jrl',
  Ram:'Ram', Katapult:'Kat', Kolonist:'Kol'
};

// Alleen gewone links. De gebruiker opent zelf de pagina en beslist in het spel.
// https://support.travian.com/en/articles/157-in-game-links-you-can-use
// De verzamelplaats gaat via het gebouwtype (gid=16), niet via het bouwplaatsnummer (id=39):
// in een echte wereld stuurde id=39 de speler door naar /resources, gid=16 opende de juiste pagina.
export function gameLink(host, type, x, y) {
  if (!/^(?:[a-z0-9-]+\.)+travian\.com$/i.test(host || '')) return '';
  if (![x,y].every(v => Number.isInteger(v) && Math.abs(v)<=200)) return '';
  const paths = { tile:'position_details.php?', market:'build.php?gid=17&t=5&', rally:'build.php?gid=16&tt=2&' };
  if (!Object.hasOwn(paths,type)) return '';
  return 'https://' + host + '/' + paths[type] + 'x=' + x + '&y=' + y;
}

// Officiële spellink (support.travian.com, artikel 157): de verzamelplaats met doel, soort beweging
// en exacte troepen ingevuld. De speler controleert alles en drukt zelf op Versturen; de tool
// verstuurt niets. newdid kiest het vertrekdorp, zoals de dorpenlijst van het spel dat ook doet.
export const MOVES = { reinforce: 2, attack: 3, raid: 4 };
export function sendLink(host, { x, y, move = 'reinforce', units = [], hero = 0, did = 0 } = {}) {
  const base = gameLink(host, 'rally', x, y);
  if (!base || !Object.hasOwn(MOVES, move)) return '';
  const parts = [];
  (units || []).slice(0, 10).forEach((n, i) => {
    const v = Math.floor(Number(n) || 0);
    if (v > 0 && v <= 1e9) parts.push('troop[t' + (i + 1) + ']=' + v);
  });
  if (Number(hero) > 0) parts.push('troop[t11]=1');
  parts.push('c=3', 'eventType=' + MOVES[move]);
  const url = base + '&' + parts.join('&');
  return withVillage(url, did);
}
// newdid kiest het vertrekdorp, zoals de dorpenlijst van het spel dat ook doet.
const withVillage = (url, did) => url && Number.isInteger(did) && did > 0 ? url.replace('/build.php?', '/build.php?newdid=' + did + '&') : url;
// Marktplaats met het doel ingevuld en, als bekend, het eigen vertrekdorp gekozen.
export function marketLink(host, { x, y, did = 0 } = {}) { return withVillage(gameLink(host, 'market', x, y), did); }

// Officiële Gold Club-link (support.travian.com, artikel 157): opent het formulier voor een nieuwe
// handelsroute met doeldorp, hoeveelheden, tijd en herhaling ingevuld. De speler bevestigt in het spel.
// Routes kunnen alleen naar eigen dorpen of naar wereldwonder- en artefactdorpen van de alliantie of confederatie.
export function tradeRouteLink(host, { dest, res = [], hour = 0, minute = 0, times = 1, every = 24, mode = 'deliver', did = 0 } = {}) {
  if (!/^(?:[a-z0-9-]+\.)+travian\.com$/i.test(host || '') || !(Number.isInteger(dest) && dest > 0)) return '';
  const amounts = [0, 1, 2, 3].map(i => Math.floor(Number(res[i]) || 0));
  if (!amounts.every(n => n >= 0 && n <= 1e7) || !amounts.some(n => n > 0)) return '';
  if (!(Number.isInteger(hour) && hour >= 0 && hour <= 23 && Number.isInteger(minute) && minute >= 0 && minute <= 59)) return '';
  if (![1, 2, 3].includes(times) || !ROUTE_EVERY.includes(every) || !['deliver', 'send'].includes(mode)) return '';
  const parts = ['gid=17', 't=3', 'did_dest=' + dest, ...amounts.map((n, i) => 'r' + (i + 1) + '=' + n),
    'trade_route_mode=' + mode, 'hour=' + hour, 'minute=' + minute, 'repeat=' + times, 'every=' + every, 'action=traderoute'];
  return withVillage('https://' + host + '/build.php?' + parts.join('&'), did);
}
// Grondstoffen per dag uit één route: leveringen per keer maal het aantal keren per dag.
export function routePerDay(r) {
  const n = (Number(r?.times) || 0) * (ROUTE_EVERY.includes(Number(r?.every)) ? 24 / Number(r.every) : 0);
  return Object.fromEntries(['wood', 'clay', 'iron', 'crop'].map(k => [k, (Number(r?.[k]) || 0) * n]));
}
// Eenheden die bij een hulp of golf zijn vastgelegd (u1..u10), of null.
export function plannedUnits(r) {
  const u = troopUnits(r);
  return u.some(n => n > 0) || Number(r?.hero) > 0 ? u : null;
}

export function tribeName(id) { return tribeLabel(id); }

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

// Het omgekeerde van travelSec: hoeveel velden een eenheid haalt in sec seconden.
export function reachFields(sec, speed, ts = 0, worldSpeed = 1) {
  const v = speed * movementFactor(worldSpeed);
  if (!(v > 0) || !(sec > 0) || ts < 0 || ts > 20) return 0;
  const base = v * sec / 3600;
  return base <= 20 ? base : 20 + (base - 20) * (1 + 0.2 * ts);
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

const p2 = n => String(n).padStart(2, '0');

export function fmtClock(ms, offsetMin = 0) {
  const t = serverParts(ms, offsetMin);
  return p2(t.h) + ':' + p2(t.mi) + ':' + p2(t.s);
}

export function fmtWhen(ms, offsetMin = 0, now = serverNow()) {
  if (!isFinite(ms)) return '–';
  const at = serverParts(ms, offsetMin), n = serverParts(now, offsetMin);
  const clock = p2(at.h) + ':' + p2(at.mi) + ':' + p2(at.s);
  if (at.y === n.y && at.mo === n.mo && at.d === n.d) return t('time.today') + ' ' + clock;
  const tomorrow = serverParts(now + 86400000, offsetMin);
  if (at.y === tomorrow.y && at.mo === tomorrow.mo && at.d === tomorrow.d) return t('time.tomorrow') + ' ' + clock;
  return t('day.' + at.wd) + ' ' + at.d + ' ' + t('month.' + at.mo) + ' ' + clock;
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

export function pasteText(s) {
  return String(s || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f]/g, '')
    .replace(/\u2212/g, '-')
    .replace(/[´`’‘]/g, "'");
}

export function normVillageName(s) {
  return pasteText(s).toLowerCase().replace(/'/g, '').replace(/\s+/g, ' ').trim();
}

export function sameVillageName(a, b) {
  const n = normVillageName(a);
  return n.length > 0 && n === normVillageName(b);
}

// "12|-34", "(12|-34)", "12 -34" of "12,-34" naar {x,y}.
export function parseXY(s) {
  const t = pasteText(s).replace(/[()]/g, '');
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
  return Math.round(n).toLocaleString(numberLocale());
}

export function fmtDec(n, digits = 1) {
  if (!isFinite(n)) return '–';
  return Number(n).toLocaleString(numberLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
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
    if (!p || times.length !== 1) { rows.push({raw,error:t('paste.oneCoord')}); continue; }
    const [full,day,h,m,s] = times[0];
    const relative = /(?:\bover|\bin|\btra|\ben|\binnerhalb|\bdentro|\+)\s*$/i.test(line.slice(0,times[0].index));
    const dayString = day || toLocalInput(now,offset).slice(0,10);
    const timestamp = dayString+'T'+h.padStart(2,'0')+':'+m+':'+s;
    let arrival = relative ? now+parseDuration(h+':'+m+':'+s)*1000 : fromLocalInput(timestamp,offset);
    if (!relative && timestamp!==toLocalInput(arrival,offset) || relative && day) { rows.push({raw,error:t('paste.checkTime')}); continue; }
    if (!day && !relative && arrival <= now) arrival += 86400000;
    if (arrival <= now) { rows.push({raw,error:t('paste.past')}); continue; }
    const attacker = line.split(';').at(1)?.trim() || '';
    rows.push({raw,...p,arrival,attacker});
  }
  return rows;
}

// Een verse opgave bevat nog steeds alle troepen die pas later vertrekken. Alleen een
// bevestigd vertrek van vóór de meting is al in de gemelde voorraad verwerkt.
export function takenFrom(r, bookings) {
  const at = r.upd || r.at, counts = Array(10).fill(0);
  let units = 0;
  for (const p of bookings) {
    if ((p.memberId || p.by) !== r.memberId || p.fx !== r.x || p.fy !== r.y) continue;
    const pending = p.status === 'gepland' || p.status === 'open' || !p.sent && (p.callId || p.opId || p.sent === false);
    const departed = p.arrivedAt || p.sentAt || (p.sent && p.sendAt) || p.upd || p.at;
    if (!pending && departed < at) continue;
    const u = plannedUnits(p);
    if (u) u.forEach((n, i) => { counts[i] += n; });
    else units += Number(p.units) || 0;
  }
  return { counts, units };
}

// Trek eerst bekende eenheden af. Verdeel toezeggingen zonder specificatie over de
// overgebleven verdedigers, zodat afronding nooit een extra troep vrijmaakt.
export function freeTroops(r, tribe, bookings, keep = 0) {
  const taken = takenFrom(r, bookings), buckets = reportBuckets(r, tribe);
  const total = buckets.infantry + buckets.cavalry;
  if (!hasTroopDetail(r) || !units(tribe).length) {
    const amount = Math.max(0, total - taken.units - taken.counts.reduce((a,b) => a+b, 0) - Math.ceil(total * keep / 100));
    return { total, amount, available: null, free: null };
  }
  const defending = i => ['inf','cav'].includes(unitKind(tribe, i));
  const available = troopUnits(r).map((n, i) => Math.max(0, n - taken.counts[i] - (defending(i) ? Math.ceil(n * keep / 100) : 0)));
  let remaining = available.reduce((sum, n, i) => sum + (defending(i) ? n : 0), 0);
  let loose = Math.min(remaining, taken.units);
  const free = available.map((n, i) => {
    if (!defending(i)) return 0;
    const used = remaining ? Math.round(n * loose / remaining) : 0;
    remaining -= n;
    loose -= used;
    available[i] -= used;
    return available[i];
  });
  return { total, amount: free.reduce((a,b) => a+b, 0), available, free };
}

export function helpOptions(d, reports, replies, people, now, multiplier) {
  const byId = new Map(people.map(m=>[m.id,m]));
  const options = [];
  for (const r of reports) {
    const m = byId.get(r.memberId);
    if (!m || m.id===d.memberId || !r.available || m.status!=='actief' || now-(r.upd||r.at)>48*3600000) continue;
    if (r.x===d.x && r.y===d.y) continue; // Versterking komt nooit uit het aangevallen dorp zelf.
    const tribe = Number(m.tribe) || 0;
    const { amount: units, free } = freeTroops(r, tribe, replies);
    if (!units) continue;
    const speed = free ? manualSpeed(r, tribe) || troopSpeed(tribe, free) : reportSpeed(r, tribe);
    const seconds = travelSec(dist(r,d),speed,r.ts || 0,multiplier);
    const latest = d.arrival-seconds*1000;
    const points = free ? defensePoints(tribe, free) : null;
    options.push({r,m,tribe,units,free,speed,seconds,latest,onTime:latest>=now,points});
  }
  return options.sort((a,b)=>a.seconds-b.seconds || b.units-a.units);
}

// Ledenruimte: elk ambassadeniveau van de oprichter geeft 3 plaatsen, tot 60.
export function embassyCapacity(level) { return Math.min(60, Math.max(0, Math.floor(level || 0)) * 3); }

// Eenheid bij een opgeslagen naam. Het eigen volk gaat voor, want Ram en Kolonist komen bij elk volk voor.
export function findUnit(name, tribe) {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return null;
  const order = [Number(tribe), ...PLAYABLE].filter((t, i, a) => TRIBES[t]?.units && a.indexOf(t) === i);
  for (const t of order) {
    let i = TRIBES[t].units.findIndex(([u]) => u.toLowerCase() === n);
    if (i >= 0) return { tribe: t, i };
    i = TRIBES[t].units.findIndex((_, idx) => unitLabel(t, idx).toLowerCase() === n);
    if (i >= 0) return { tribe: t, i };
    const aliases = UNIT_ALIASES[t] || [];
    i = aliases.findIndex(list => (list || []).some(a => String(a).toLowerCase() === n));
    if (i >= 0) return { tribe: t, i };
  }
  return null;
}

export function unitShort(name) { return UNIT_SHORT[name] || String(name || '').slice(0, 3); }
export function troopUnits(r) { return Array.from({ length: 10 }, (_, i) => Number(r?.['u' + (i + 1)]) || 0); }
export function hasTroopDetail(r) { return !!r?.detail; }

const UNIT_KIND_FALLBACK = ['inf', 'inf', 'atk', 'scout', 'cav', 'atk', 'ram', 'cata', 'chief', 'settler'];
export const UNIT_ROLES = {
  inf: 'Verdediging te voet',
  atk: 'Aanval',
  scout: 'Verkenner',
  cav: 'Verdediging te paard',
  ram: 'Ram',
  cata: 'Katapult',
  siege: 'Belegering',
  chief: 'Veroveraar',
  settler: 'Kolonist',
  hero: 'Held'
};

// Eigen stroke-iconen. Geen sprites of bestanden uit het spel.
const UNIT_GLYPHS = {
  inf: '<path d="M12 3.4 19 6.6v6.2c0 4.1-2.9 7.1-7 8.2-4.1-1.1-7-4.1-7-8.2V6.6z"/><path d="M9.2 12.4h5.6"/>',
  atk: '<path d="M12 3.2 14.2 14.6H9.8z"/><path d="M8.5 14.8h7M12 14.8v5.4M10.2 20.4h3.6"/>',
  scout: '<circle cx="11" cy="11" r="2.5"/><path d="M4 11c2.3-3.8 4.7-5.7 7-5.7s4.7 1.9 7 5.7c-2.3 3.8-4.7 5.7-7 5.7S6.3 14.8 4 11z"/><path d="M16.6 16.6 20.2 20.2"/>',
  cav: '<path d="M5.4 16.6c.9-4 3.2-7 7.1-8.1 1.1-2.5 3.2-3.6 6-2.8.1 1.9-.4 3.4-1.7 4.4 2.3.8 3.5 2.6 3.6 5.3H8.4c-1.7 0-3-.8-3-2.8z"/><path d="M8.6 16.6v4M15.4 16.6v4M16.8 7.1l1.5-2.1"/>',
  ram: '<path d="M3.4 13.6h13.4l4.2-3v6.8l-4.2-3H3.4z"/><path d="M7 13.6V9.4h4.4v4.2"/>',
  cata: '<path d="M4 19h16M6.8 19 12.2 8.4l7.4 4.2"/><circle cx="19.6" cy="7.2" r="1.7"/>',
  chief: '<path d="M5.2 10.6 8.1 5.4l3.9 3.5 3.9-3.5 2.9 5.2"/><path d="M6.2 12.6h11.6v6.4H6.2z"/>',
  settler: '<path d="M6.6 20V9.8L12 5.2l5.4 4.6V20z"/><path d="M10.2 20v-5.6h3.6V20"/>',
  hero: '<path d="M12 3.6 14 9.2h6l-4.8 3.5 1.8 5.7L12 15.2 7 18.4l1.8-5.7L4 9.2h6z"/>'
};

export function unitKind(tribe, i) {
  if (i === 'hero' || i === -1) return 'hero';
  const n = Number(i);
  const cls = (UNIT_CLASS[tribe] || [])[n];
  if (cls === 'siege') return n === 7 ? 'cata' : 'ram';
  if (cls) return cls;
  return UNIT_KIND_FALLBACK[n] || 'atk';
}

export function unitSpec(tribe, i) {
  const kind = unitKind(tribe, i);
  if (kind === 'hero') {
    return { kind, name: unitLabel(tribe, 'hero'), role: t('role.hero'), tribe: Number(tribe) || 0, off: null, defInf: null, defCav: null, speed: null, upkeep: null };
  }
  const n = Number(i);
  const u = units(tribe)[n];
  const c = (UNIT_COMBAT[tribe] || [])[n];
  return {
    kind,
    name: unitLabel(tribe, n) || t('unit.generic', { n: n + 1 }),
    role: t('role.' + kind) || t('role.unit'),
    tribe: Number(tribe) || 0,
    off: c ? c[0] : null,
    defInf: c ? c[1] : null,
    defCav: c ? c[2] : null,
    speed: u ? u[1] : null,
    upkeep: c ? c[3] : null
  };
}

export function unitIcon(kind) {
  const glyph = UNIT_GLYPHS[kind] || UNIT_GLYPHS.atk;
  return `<svg class="ico unit-ico" viewBox="0 0 24 24" aria-hidden="true">${glyph}</svg>`;
}

export function deriveBuckets(tribe, u, crop = 0) {
  const cls = UNIT_CLASS[tribe] || [];
  const out = { infantry: 0, cavalry: 0, attack: 0, scouts: 0, crop: Number(crop) || 0 };
  (u || []).forEach((n, i) => {
    const c = cls[i], v = Number(n) || 0;
    if (c === 'inf') out.infantry += v;
    else if (c === 'cav') out.cavalry += v;
    else if (c === 'scout') out.scouts += v;
    else if (c === 'atk' || c === 'siege') out.attack += v;
  });
  if (!cls.length) out.infantry = (u || []).reduce((s, n) => s + (Number(n) || 0), 0);
  return out;
}

// Traagste verdediger: alleen eenheden die als hulp meetellen. Rammen en katapulten gaan niet mee.
export function troopSpeed(tribe, u) {
  const list = units(tribe), cls = UNIT_CLASS[tribe];
  let min = Infinity;
  (u || []).forEach((n, i) => {
    if (!(n > 0) || i >= 8 || !list[i]) return;
    if (cls && cls[i] !== 'inf' && cls[i] !== 'cav') return;
    min = Math.min(min, list[i][1]);
  });
  return Number.isFinite(min) ? min : 6;
}

export function troopFields(tribe, u, extra = {}) {
  const counts = Array.from({ length: 10 }, (_, i) => Number(u?.[i]) || 0);
  const data = { detail: true, hero: Number(extra.hero) || 0, speed: extra.speed || null, ...deriveBuckets(tribe, counts, extra.crop ?? 0) };
  counts.forEach((n, i) => { data['u' + (i + 1)] = n; });
  if (extra.crop == null) delete data.crop;
  if (extra.speed) data.speed = extra.speed;
  return data;
}

// Snelheid die vroeger automatisch werd opgeslagen: rammen en katapulten telden toen mee.
function legacySpeed(tribe, u) {
  const list = units(tribe);
  let min = Infinity;
  (u || []).forEach((n, i) => { if (n > 0 && i < 8 && list[i]) min = Math.min(min, list[i][1]); });
  return Number.isFinite(min) ? min : 6;
}

// Alleen een snelheid die het lid zelf invulde. Een automatisch opgeslagen waarde telt niet als keuze.
export function manualSpeed(r, tribe) {
  const s = Number(r?.speed) || 0;
  if (!s || !hasTroopDetail(r)) return s;
  const u = troopUnits(r);
  return s === legacySpeed(tribe, u) || s === troopSpeed(tribe, u) ? 0 : s;
}

// Traagste verdediger van een opgave, altijd volgens de huidige regels.
export function reportSpeed(r, tribe) {
  return manualSpeed(r, tribe) || (hasTroopDetail(r) ? troopSpeed(tribe, troopUnits(r)) : 6);
}

// Bakjes uit exacte aantallen volgen de huidige indeling, ook bij oudere opgaven.
export function reportBuckets(r, tribe) {
  if (hasTroopDetail(r)) return deriveBuckets(tribe, troopUnits(r), r.crop);
  const n = k => Number(r?.[k]) || 0;
  return { infantry: n('infantry'), cavalry: n('cavalry'), attack: n('attack'), scouts: n('scouts'), crop: n('crop') };
}

// Verdediging tegen het soort aanvaller. Gemengd is het gemiddelde van beide.
export const VS = { mix: 'gemengd', inf: 'tegen infanterie', cav: 'tegen cavalerie' };
export function defenseValue(p, vs = 'mix') {
  const i = Number(p?.defInf) || 0, c = Number(p?.defCav) || 0;
  return vs === 'inf' ? i : vs === 'cav' ? c : Math.round((i + c) / 2);
}

// Basispunten (smidse 0) voor aantallen per eenheid.
export function defensePoints(tribe, counts) {
  const stats = UNIT_COMBAT[tribe] || [];
  let defInf = 0, defCav = 0;
  (counts || []).forEach((n, i) => { if (stats[i] && n > 0) { defInf += n * stats[i][1]; defCav += n * stats[i][2]; } });
  return { defInf, defCav };
}

// Punten van een toezegging. Oudere toezeggingen zonder punten worden geschat uit eenheid en aantal.
export function helpPoints(resp, tribe) {
  if (resp?.defInf != null || resp?.defCav != null) return { defInf: Number(resp.defInf) || 0, defCav: Number(resp.defCav) || 0 };
  const u = findUnit(resp?.unit, tribe), n = Number(resp?.units) || 0;
  const s = u && UNIT_COMBAT[u.tribe]?.[u.i];
  return s && n > 0 ? { defInf: n * s[1], defCav: n * s[2] } : { defInf: 0, defCav: 0 };
}

// Wat één toezegging waard is tegen het soort aanval. Een coalitiepartner (_a) geeft zijn eigen volk mee.
export function helpWorth(r, vs, tribeOf) {
  return defenseValue(helpPoints(r, r._a ? Number(r.tribe) || 0 : tribeOf(r.memberId || r.by)), vs);
}

export function describeTroops(tribe, u, hero = 0) {
  const parts = (u || []).map((n, i) => n ? fmtNum(n) + ' ' + (unitLabel(tribe, i) || ('U' + (i + 1))) : '').filter(Boolean);
  if (hero) parts.push(hero === 1 ? t('unit.hero') : t('units.heroMany', { n: fmtNum(hero) }));
  return parts.join(' · ') || t('units.none');
}

export function troopCombat(tribe, u) {
  const stats = UNIT_COMBAT[tribe];
  if (!stats) return null;
  const out = { off: 0, defInf: 0, defCav: 0, upkeep: 0 };
  stats.forEach((s, i) => {
    const n = Number(u?.[i]) || 0;
    out.off += n * s[0];
    out.defInf += n * s[1];
    out.defCav += n * s[2];
    out.upkeep += n * s[3];
  });
  return out;
}

export function describeCombat(c, {short=false}={}) {
  if (!c) return '';
  const vars = { off: fmtNum(c.off), defInf: fmtNum(c.defInf), defCav: fmtNum(c.defCav), upkeep: fmtNum(c.upkeep) };
  return t(short ? 'combat.short' : 'combat.long', vars);
}

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAME_EDGE = '[^A-Za-zÀ-ÿ]';
function parseCount(token) {
  const t = String(token || '').replace(/\s/g, '');
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(t)) return Number(t.replace(/[.,]/g, ''));
  if (/^\d+$/.test(t)) return Number(t);
  return NaN;
}
function numbersIn(s) {
  const t = pasteText(s).replace(/\b\d{1,4}:\d{2}:\d{2}\b/g, ' ').replace(/-?\d{1,3}\s*\|\s*-?\d{1,3}/g, ' ');
  return [...t.matchAll(/(?<!\d)(\d{1,3}(?:[.,]\d{3})+|\d+)(?!\d)/g)].map(m => parseCount(m[1])).filter(n => Number.isFinite(n));
}
function namesFor(tribe) {
  const list = [];
  (TRIBES[tribe]?.units || []).forEach(([name], i) => {
    list.push({ name, i });
    for (const a of (UNIT_ALIASES[tribe]?.[i] || [])) list.push({ name: a, i });
  });
  return list.sort((a, b) => b.name.length - a.name.length);
}
const COUNT_RE = '(\\d{1,3}(?:[.,]\\d{3})+|\\d+)';
function namedHero(text) {
  const m = text.match(new RegExp(`(?:^|${NAME_EDGE})(?:held(?:in|en)?|hero|h[ée]ros)(?:${NAME_EDGE}|$)[ \\t]*[:.]?[ \\t]*${COUNT_RE}`, 'i'))
    || text.match(new RegExp(`${COUNT_RE}[ \\t]*(?:held(?:in|en)?|hero|h[ée]ros)(?:${NAME_EDGE}|$)`, 'i'));
  const n = m ? parseCount(m[1]) : 0;
  return Number.isFinite(n) && n <= 99 ? n : 0;
}
function namedCounts(text, tribe) {
  const u = Array(10).fill(0);
  const seen = new Set();
  let hits = 0, work = text;
  for (const { name, i } of namesFor(tribe)) {
    if (seen.has(i)) continue;
    const n = escapeRe(name);
    const re = new RegExp(`(?:^|${NAME_EDGE})(?:${n}[ \\t]*[:.]?[ \\t]*${COUNT_RE}|${COUNT_RE}[ \\t]*${n})(?=${NAME_EDGE}|$)`, 'i');
    const m = re.exec(work);
    if (!m) continue;
    const v = parseCount(m[1] || m[2]);
    if (!Number.isFinite(v) || v > 1e9) continue;
    u[i] = v;
    seen.add(i);
    hits++;
    work = work.slice(0, m.index) + ' ' + work.slice(m.index + m[0].length);
  }
  return { u, hits, hero: namedHero(text) };
}
export function detectTribe(text) {
  const lower = pasteText(text).toLowerCase();
  let best = 0, bestN = 0, second = 0;
  for (const id of PLAYABLE) {
    let n = 0;
    for (let i = 0; i <= 5; i++) {
      const names = [TRIBES[id].units[i][0], ...(UNIT_ALIASES[id]?.[i] || [])];
      if (names.some(nm => lower.includes(nm.toLowerCase()))) n++;
    }
    if (n > bestN) { second = bestN; bestN = n; best = id; }
    else if (n > second) second = n;
  }
  return bestN >= 2 && bestN > second ? best : 0;
}
// De eerste reeks van minstens tien losse getallen. Cijfers in een dorpsnaam of kop staan niet in zo'n reeks.
const COUNT_ONLY = /^(?:\d{1,3}(?:[.,]\d{3})+|\d+)$/;
function countRun(text) {
  let run = [];
  for (const token of pasteText(text).split(/\s+/)) {
    if (COUNT_ONLY.test(token)) run.push(parseCount(token));
    else if (run.length >= 10) break;
    else run = [];
  }
  return run.length >= 10 ? run : [];
}
// loose: zonder namen van eenheden tellen ook kale getallen, op volgorde.
function readTroopBlock(text, tribe, loose = true) {
  const t = tribe || detectTribe(text);
  const named = t ? namedCounts(text, t) : { u: Array(10).fill(0), hits: 0, hero: namedHero(text) };
  let u, hero = named.hero;
  if (named.hits >= 3) u = named.u;
  else {
    const nums = loose ? countRun(text) : [];
    if (nums.length < 10) return named.hits && loose ? { u: named.u, hero, tribe: t } : null;
    u = nums.slice(0, 10);
    if (!hero && nums.length >= 11 && nums[10] <= 20) hero = nums[10];
  }
  return { u, hero, tribe: t };
}

const HOME_RE = /troepen in dit dorp|troops in this village|truppen in diesem dorf|troupes dans ce village|tropas en (esta|esta) aldea|truppe in questo villaggio|own troops|eigene truppen|troupes pr[ée]sentes/i;
const HEAD_RE = /(troepen in dit dorp|troops in this village|truppen in diesem dorf|troupes dans ce village|own troops|eigene truppen|troupes pr[ée]sentes|aanval op\b|overval op\b|verovering op\b|versterking voor\b|versterking van\b|terugkeer\b|terugkomst\b|kolonisatie\b|avontuur\b|aanval van\b|overval van\b|verovering van\b|attack against\b|raid against\b|reinforcement for\b|reinforcement from\b|return from\b|incoming\b|angriff auf\b|überfall auf\b|verstärkung für\b|verstärkung von\b|angriff von\b|rückkehr\b|attaque contre\b|pillage contre\b|renfort pour\b|renfort de\b|retour de\b)/gi;
function isReturn(t) { return /terugkeer|terugkomst|return from|rückkehr|retour de/.test(t); }
function isIncoming(t) {
  if (isReturn(t)) return false;
  return /(?:aanval|overval|verovering)\s+van\b|versterking\s+van\b|incoming|reinforcement from|angriff von|überfall von|verstärkung von|attaque de|renfort de/.test(t);
}
function isOwnMovement(t) {
  if (isIncoming(t)) return false;
  return /aanval op|overval op|verovering op|versterking voor|terugkeer|terugkomst|kolonisatie|avontuur|attack against|raid against|reinforcement for|return from|angriff auf|überfall auf|verstärkung für|rückkehr|attaque contre|pillage contre|renfort pour|retour de/.test(t);
}
function splitMovements(text) {
  const hits = [...text.matchAll(new RegExp(HEAD_RE.source, 'gi'))];
  let home = '';
  const own = [];
  for (let i = 0; i < hits.length; i++) {
    const title = hits[i][0], body = text.slice(hits[i].index + title.length, hits[i + 1]?.index);
    if (HOME_RE.test(title) && !home) home = body;
    else if (isOwnMovement(title.toLowerCase())) own.push(body);
  }
  if (!home) {
    const first = hits.find(h => isOwnMovement(h[0].toLowerCase()) || isIncoming(h[0].toLowerCase()));
    home = first ? text.slice(0, first.index) : text;
  }
  return { home, own };
}
function headerVillage(text) {
  const head = pasteText(text).split(/\n/).slice(0, 30);
  for (let i = 0; i < head.length; i++) {
    const line = head[i].trim();
    const named = /^(.*\S)\s*\((-?\d{1,3})\|(-?\d{1,3})\)\s*$/.exec(line);
    if (named) return { vName: named[1].replace(/[★*●]/g, '').trim(), x: +named[2], y: +named[3] };
    const p = parseXY(line);
    if (p) {
      const prev = (head[i - 1] || '').trim().replace(/[★*●]/g, '');
      return { vName: prev && !parseXY(prev) && prev.length >= 2 && prev.length <= 40 ? prev : '', ...p };
    }
  }
  return {};
}
const SKIP_VILLAGE = /^(totaal|totale?|totales|summe|gesamt|sommes?|totali|sum|overall|toplam|σύνολο)$/i;
function villageNameFromLine(line) {
  // In een tabelrij is de eerste cel de naam. Zo blijven cijfers in een naam als "01 | Haven" staan.
  const full = pasteText(line).trim(), cell = full.split('\t')[0].trim();
  const inTable = cell !== full && /\p{L}/u.test(cell);
  return tidyName(inTable ? cell : full, inTable);
}
function tidyName(t, inTable) {
  const m = t.match(/^(.*\S)\s*\((-?\d{1,3})\|(-?\d{1,3})\)/);
  const raw = m ? m[1] : inTable && !parseXY(t) ? t : t.replace(/-?\d{1,3}\s*\|\s*-?\d{1,3}/g, ' ').replace(/\d{1,3}(?:[.,]\d{3})+|\d+/g, ' ').replace(/[;\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  const name = raw.replace(/[★*●]/g, '').replace(/\b(eigen troepen|own troops|eigene truppen)\s*$/i, '').trim();
  return name.length >= (inTable ? 1 : 2) && name.length <= 40 ? name : '';
}
function villageCoordsIndex(text) {
  const map = new Map();
  const lines = pasteText(text).split(/\n/).map(s => s.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const named = /^(.*\S)\s*\((-?\d{1,3})\|(-?\d{1,3})\)\s*$/.exec(lines[i]);
    if (named) {
      const name = named[1].replace(/[★*●]/g, '').trim();
      if (name && !SKIP_VILLAGE.test(name)) map.set(normVillageName(name), { vName: name, x: +named[2], y: +named[3] });
      continue;
    }
    const p = parseXY(lines[i]);
    if (p && numbersIn(lines[i]).length === 0) {
      // Een losse regel boven de coördinaat is de naam zelf, met cijfers en al.
      const above = lines[i - 1] || '';
      const prev = !above.includes('\t') && /[\p{L}\p{N}]/u.test(above) && above.length <= 40 && !parseXY(above) ? above.replace(/[★*●]/g, '').trim() : villageNameFromLine(above);
      if (prev && !parseXY(prev) && !SKIP_VILLAGE.test(prev)) {
        map.set(normVillageName(prev), { vName: prev, ...p });
      }
    }
  }
  return map;
}
function locateVillage(name, line, coords) {
  const vName = (name || '').replace(/[★*●]/g, '').trim();
  const fromLine = parseXY(line);
  const fromMap = vName ? coords.get(normVillageName(vName)) : null;
  const pos = fromLine || (fromMap ? { x: fromMap.x, y: fromMap.y } : null);
  return { vName: fromMap?.vName || vName, x: pos?.x, y: pos?.y };
}
// De tabel met troepen per dorp begint met een kop: het woord dorp, tien eenheden en vaak de held of het verbruik.
const VILLAGE_HEAD = /^(?:dorp|village|dorf|aldea|villaggio|köy|χωριό)(?!\p{L})/iu;
function plusHeader(line) {
  const cells = line.split('\t').map(s => s.trim()).filter(Boolean).length - 1;
  const kind = /(?<!\p{L})(?:held(?:in|en)?|hero|h[ée]ros|h[ée]roe|eroe|kahraman|ήρωας)\s*$/iu.test(line) ? 'hero'
    : /(?<!\p{L})(?:verbruik|upkeep|verbrauch|consumo|consommation|tüketim|κατανάλωση)(?!\p{L})/iu.test(line) ? 'crop' : 'units';
  return { kind, cols: cells >= 10 && cells <= 14 ? cells : kind === 'units' ? 0 : 11 };
}
// Een rij uit die tabel: de dorpsnaam en daarna alleen de aantallen. In een naam als "01 | Haven" staan ook cijfers, dus de
// kolommen bepalen wat een aantal is. cols is het aantal kolommen na de naam, of 0 als de kop dat niet vertelt.
function troopRow(line, cols = 0) {
  const full = pasteText(line).trim(), cells = full.split('\t').map(s => s.trim()).filter(Boolean);
  let name = '', nums;
  if (cells.length > 2) {
    const named = !COUNT_ONLY.test(cells[0]) || cells.length === cols + 1;
    name = named ? cells[0] : '';
    nums = cells.slice(named ? 1 : 0).filter(s => !/^\(?-?\d{1,3}\s*\|\s*-?\d{1,3}\)?$/.test(s));
  } else {
    const words = full.split(/\s+/);
    let from = words.length;
    while (from && COUNT_ONLY.test(words[from - 1])) from--;
    // Eindigt de naam zelf op een getal, zoals "Dorp 2", dan is de reeks langer dan de tabel breed is.
    if (cols && words.length - from > cols) from = words.length - cols;
    name = words.slice(0, from).join(' ');
    nums = words.slice(from);
  }
  if (nums.length < 10 || nums.length > 14 || !nums.every(s => COUNT_ONLY.test(s))) return null;
  const counts = nums.map(parseCount);
  return counts.slice(0, 10).some(n => n > 1e9) ? null : { name: tidyName(name, true), nums: counts };
}
function parseTableRows(text) {
  const lines = pasteText(text).split(/\n/).map(s => s.trim()).filter(Boolean);
  if (!lines.length || lines.length > 100) return [];
  const rows = [];
  for (const line of lines) {
    const parts = line.split(/[;\t]/).map(s => s.trim());
    if (parts.length !== 6) return [];
    const p = parseXY(parts[0]), vals = parts.slice(1);
    if (!p || vals.some(s => !/^\d+$/.test(s) || Number(s) > 1e9)) return [];
    const [infantry, cavalry, attack, scouts, crop] = vals.map(Number);
    rows.push({ x: p.x, y: p.y, infantry, cavalry, attack, scouts, crop, detail: false, u: Array(10).fill(0), hero: 0 });
  }
  return rows;
}
function parsePlusTable(text) {
  const raw = pasteText(text);
  const lines = raw.split(/\n/).map(s => s.trim()).filter(Boolean);
  const coords = villageCoordsIndex(raw);
  const rows = [];
  for (let i = 0; i < lines.length; i++) {
    if (!VILLAGE_HEAD.test(lines[i])) continue;
    let head = plusHeader(lines[i]);
    for (let j = i + 1; j < lines.length; j++) {
      if (SKIP_VILLAGE.test(lines[j].split(/[\t ]/)[0] || '')) break;
      const row = troopRow(lines[j], head.cols);
      if (!row) {
        // Een dorp kan ook "Aldea de Aurelia" heten en boven de tabel staan. De laatste kop voor de rijen telt.
        if (VILLAGE_HEAD.test(lines[j]) && plusHeader(lines[j]).kind !== 'units') {
          if (rows.length) break;
          head = plusHeader(lines[j]);
        }
        if (rows.length && numbersIn(lines[j]).length > 1 && !parseXY(lines[j])) break;
        continue;
      }
      const vName = row.name, nums = row.nums;
      if (!vName || SKIP_VILLAGE.test(vName)) continue;
      const place = locateVillage(vName, lines[j], coords);
      const hero = head.kind === 'hero' && nums.length >= 11 && nums[10] <= 99 ? nums[10] : 0;
      rows.push({ vName: place.vName, x: place.x, y: place.y, u: nums.slice(0, 10), hero, detail: true });
    }
    if (rows.length) return rows;
  }
  return rows;
}
function parsePlusRows(text) {
  const raw = pasteText(text);
  const coords = villageCoordsIndex(raw);
  const rows = [];
  let pendingName = '', pendingXY = null;
  for (const line of raw.split(/\n/)) {
    const xy = parseXY(line), row = troopRow(line), nums = row ? row.nums : numbersIn(line);
    if (row) {
      const u = nums.slice(0, 10);
      const vName = row.name || pendingName;
      if (SKIP_VILLAGE.test(vName)) { pendingName = ''; pendingXY = null; continue; }
      const place = locateVillage(vName, line, coords);
      const pos = xy || pendingXY || (place.x != null ? place : null);
      const hero = nums.length >= 11 && nums[10] <= 20 ? nums[10] : 0;
      rows.push({ vName: place.vName || vName, x: pos?.x, y: pos?.y, u, hero, detail: true });
      pendingName = '';
      pendingXY = null;
      continue;
    }
    if (xy && nums.length === 0) {
      pendingXY = xy;
      pendingName = villageNameFromLine(line) || pendingName;
      continue;
    }
    if (!xy && nums.length === 0) {
      const name = pasteText(line).trim().replace(/[★*●]/g, '');
      if (name.length >= 2 && name.length <= 40 && !SKIP_VILLAGE.test(name)) pendingName = name;
    }
  }
  return rows;
}
const UNITS_ROW = /^(?:eenheden|units|troops|truppen|einheiten|unità|truppe|unidades|tropas|unités|troupes|birlikler|μονάδες)(?!\p{L})/iu;
const OWN_ROW = /eigen troepen|own troops|eigene truppen|truppe proprie|tropas propias|troupes pr[ée]sentes|kendi birlikler|δικά σου στρατεύματα/iu;
// De verzamelplaats heeft een tabel per groep: thuis, onderweg en terugkerend. In de kop van elke tabel staat het
// dorp waar die troepen vandaan komen. Alles van het eigen dorp telt mee; versterking van een ander niet.
function parseRallyTable(text) {
  const raw = pasteText(text);
  const lines = raw.split(/\n/).map(s => s.trim()).filter(Boolean);
  const coords = villageCoordsIndex(raw);
  const tables = [];
  for (let i = 0; i < lines.length; i++) {
    if (!UNITS_ROW.test(lines[i])) continue;
    const nums = numbersIn(lines[i]);
    if (nums.length < 10 || nums.length > 12) continue;
    const title = lines[i - 2] || '', header = lines[i - 1] || '';
    tables.push({ title, place: locateVillage(villageNameFromLine(title), header, coords), from: parseXY(header),
      u: nums.slice(0, 10), hero: nums.length >= 11 && nums[10] <= 99 ? nums[10] : 0 });
  }
  if (!tables.length) return null;
  const home = tables.find(b => OWN_ROW.test(b.title)) || tables.find(b => isOwnMovement(b.title.toLowerCase())) || tables[0];
  const own = tables.filter(b => b === home || !OWN_ROW.test(b.title) && (home.from && b.from
    ? home.from.x === b.from.x && home.from.y === b.from.y : isOwnMovement(b.title.toLowerCase())));
  const fallback = headerVillage(raw);
  return {
    vName: home.place.vName || fallback.vName || '',
    x: home.place.x ?? fallback.x,
    y: home.place.y ?? fallback.y,
    u: home.u.map((_, i) => own.reduce((n, b) => n + b.u[i], 0)),
    hero: Math.min(99, own.reduce((n, b) => n + b.hero, 0)),
    detail: true
  };
}
function parseRally(text) {
  const raw = pasteText(text);
  // Zonder kop van de verzamelplaats tellen alleen aantallen met de naam van de eenheid erbij. Anders zou een andere pagina,
  // met bijvoorbeeld je grondstoffen bovenaan, als troepen gelezen worden.
  const known = HOME_RE.test(raw) || isOwnMovement(raw.toLowerCase());
  if (!known && !detectTribe(raw)) return null;
  const parts = splitMovements(raw);
  const tribe = detectTribe(parts.home) || detectTribe(raw);
  const home = readTroopBlock(parts.home, tribe, known);
  if (!home) return null;
  const u = home.u.slice();
  let hero = home.hero;
  for (const block of parts.own) {
    const add = readTroopBlock(block, home.tribe || tribe);
    if (!add) continue;
    for (let i = 0; i < 10; i++) u[i] += add.u[i];
    hero += add.hero;
  }
  const head = headerVillage(raw);
  const coords = villageCoordsIndex(raw);
  const named = head.vName ? coords.get(normVillageName(head.vName)) : null;
  return { ...head, ...(named || {}), u, hero: Math.min(99, hero), detail: true, tribe: home.tribe || tribe };
}

export function parseTroopPaste(text) {
  const raw = pasteText(text);
  if (!raw.trim()) return { kind: 'empty', rows: [] };
  const table = parseTableRows(raw);
  if (table.length) return { kind: 'table', rows: table };
  const plusTable = parsePlusTable(raw);
  if (plusTable.length) return { kind: 'plus', rows: plusTable };
  const rallyTable = parseRallyTable(raw);
  if (rallyTable) return { kind: 'rally', rows: [rallyTable], village: rallyTable };
  const plus = parsePlusRows(raw);
  const rally = parseRally(raw);
  if (plus.length >= 2) return { kind: 'plus', rows: plus };
  if (rally && (HOME_RE.test(raw) || plus.length < 1)) return { kind: 'rally', rows: [rally], village: rally };
  if (plus.length === 1) return { kind: 'plus', rows: plus };
  if (rally) return { kind: 'rally', rows: [rally], village: rally };
  return { kind: 'empty', rows: [] };
}
