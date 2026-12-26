// De server gebruikt dezelfde rollen als de knoppen in de browser.
export const ROLES = { leider: 'Leider', diplomaat: 'Diplomaat', aanvalsleider: 'Aanvalsleider', verdedigingsleider: 'Verdedigingsleider', lid: 'Lid' };
export const LEADS = ['leider', 'diplomaat', 'aanvalsleider', 'verdedigingsleider'];
export const COMMAND = ['leider', 'aanvalsleider', 'verdedigingsleider'];
const rule = (create = 'all', manage = ['leider']) => ({ create, manage });
const attack = ['leider', 'aanvalsleider'];
const defense = ['leider', 'verdedigingsleider'];
const diplo = ['leider', 'diplomaat'];
export const RULES = {
  settings: rule(['leider']), announcements: rule(LEADS), tasks: rule(LEADS),
  defense: rule('all', defense), defense_resp: rule('all', defense), orders: rule(defense, defense),
  ops: rule(attack, attack), ops_part: rule('all', attack),
  plans: rule('all', []),
  resreq: rule(), respledge: rule(), diplo: rule(diplo, diplo), goals: rule(['leider']),
  claims: rule(), marks: rule(LEADS, attack), recruits: rule('all', diplo),
  donations: rule(), events: rule(LEADS), polls: rule(LEADS), messages: rule(), responses: rule('all', []),
  troops: rule('all', COMMAND),
  intel: rule('all', COMMAND), heroes: rule('all', COMMAND), supply: rule(defense, defense), supply_route: rule('all', defense),
  farms: rule('all', []),
  watch: rule('all', LEADS), artefacts: rule(attack, attack), sitters: rule(),
  shifts: rule(COMMAND, COMMAND), shift_in: rule('all', COMMAND), garrison: rule('all', defense), handovers: rule(attack, attack),
  jobs: rule(LEADS, LEADS), reviews: rule(attack, attack), archives: rule(['leider']), alarms: rule('all', LEADS),
  dms: rule('all', []), dm_seen: rule('all', [])
};
// Hoort bij één persoon en niet bij het spelaccount: een dual ziet dit niet en het logboek zwijgt erover.
export const PRIVATE = ['farms', 'dms', 'dm_seen'];
// Privéberichten staan in de werkruimte. Per gesprek, per afzender en samen blijft er een vast aantal bewaard.
export const DM = { length: 1000, thread: 200, sent: 600, total: 6000, days: 90, perMinute: 20 };
export const LABELS = {
  members: 'Lid', settings: 'Instellingen', announcements: 'Aankondiging', tasks: 'Taak',
  defense: 'Oproep', defense_resp: 'Hulp', orders: 'Opdracht', ops: 'Operatie', ops_part: 'Golf',
  plans: 'Groepsplan',
  resreq: 'Verzoek', respledge: 'Toezegging', diplo: 'Diplomatie', goals: 'Doel',
  claims: 'Nieuw dorp', marks: 'Markering', recruits: 'Kandidaat', events: 'Afspraak',
  donations: 'Bijdrage', polls: 'Stemming', messages: 'Bericht', responses: 'Reactie', troops: 'Troepenopgave',
  farms: 'Farmlijst',
  intel: 'Inlichting', heroes: 'Heldwaarneming', supply: 'Bevoorrading', supply_route: 'Handelsroute', watch: 'Volglijst', artefacts: 'Artefact', sitters: 'Sitteraanvraag',
  shifts: 'Wachtdienst', shift_in: 'Wachtdienst', garrison: 'Vaste verdediging', handovers: 'Artefactoverdracht', jobs: 'Verantwoordelijkheid',
  reviews: 'Evaluatie', archives: 'Seizoensarchief', alarms: 'Noodoproep', dms: 'Privébericht', dm_seen: 'Privébericht'
};
// Eindspel: wie doet wat, en de stappen van een artefactoverdracht.
export const JOB_AREAS = ['leiding', 'bouw', 'verdediging', 'graan', 'artefacten', 'nachtwacht', 'diplomatie'];
export const GARRISON_STATUS = ['gepland', 'aanwezig', 'weg'];
export const HANDOVER_STATUS = ['gepland', 'klaar', 'gedaan', 'gestopt'];
export const HANDOVER_CHECKS = ['treasury', 'space', 'home', 'hero', 'time'];
export const SHIFT_HOURS = 24;
// Artefacten: klein (één dorp), groot (alle dorpen) of uniek; de werking zoals in de schatkamer.
export const ARTEFACT_SIZES = ['klein', 'groot', 'uniek'];
export const ARTEFACT_EFFECTS = ['bouw', 'snelheid', 'oog', 'graan', 'training', 'opslag', 'verwarring', 'dwaas', 'plan'];
export const ARTEFACT_STATUS = ['open', 'gepland', 'veroverd'];
// Wat een lid van een sitter vraagt. Welke rechten de sitter krijgt, kiest het lid zelf in Travian.
export const SITTER_DUTIES = ['watch', 'build', 'train', 'raid', 'crop'];
export const SITTER_DAYS = 60;
// Nieuwe dorpen. Een claim geldt een aantal dagen, zodat een plek niet voor altijd bezet blijft. Daarna, of twee dagen na
// de verwachte aankomst zonder nieuw dorp op de dagkaart, mag een ander lid de plek overnemen.
export const CLAIM_TYPES = ['15c', '9c', '7c', 'normaal', 'anders'];
export const CLAIM_DAYS = 7, CLAIM_MAX = 30;
export const claimOver = (c, now) => !!c.for && (c.sent ? c.eta + 2 * 86400000 <= now : !!c.until && c.until <= now);
// Handelsroutes (Gold Club): het spel kent deze herhalingen in uren, en één tot drie leveringen per keer.
export const ROUTE_EVERY = [1, 2, 3, 4, 6, 8, 12, 24];
// Travian staat routes alleen toe naar eigen dorpen en naar wereldwonder- of artefactdorpen van de alliantie of confederatie.
export const SUPPLY_KINDS = ['ww', 'artifact'];
export const BALLOT = { yes: 'Aanwezig', maybe: 'Misschien', no: 'Afwezig' };
export const TROOPS = { infantry: 'Verdediging te voet', cavalry: 'Verdediging te paard', attack: 'Aanval', scouts: 'Verkenners', crop: 'Graan beschikbaar' };
export const allowed = (col, role) => {
  const r = RULES[col];
  return !!r && (r.create === 'all' || r.create.includes(role) || r.manage.includes(role));
};
export function editable(col, role, me, d) {
  const r = RULES[col];
  if (!r || !d) return false;
  if (r.manage.includes(role)) return true;
  if (['troops','ops_part','defense_resp','resreq','respledge','donations','supply_route','sitters','garrison','shift_in'].includes(col)) return (d.memberId || d.by) === me;
  if (col === 'claims' && d.for) return d.for === me;
  return allowed(col,role) && d.by === me;
}
export function visible(me, col, id, d) {
  if (!me.approved) return col === 'members' && id === me.id;
  if (col === 'plans') return d.by === me.id || d.players.includes(me.id);
  if (col === 'intel' && d.personal) return d.by === me.id && !me.dualId;
  if (col === 'farms') return d.by === me.id && !me.dualId;
  // Een privébericht bestaat alleen voor de afzender en de ontvanger, ook niet voor de leider of in een back-up.
  if (col === 'dms') return !me.dualId && (d.by === me.id || d.to === me.id);
  if (col === 'dm_seen') return !me.dualId && (d.by === me.id || d.peer === me.id);
  if (col === 'members' && !d.approved && me.role !== 'leider') return false;
  if (col === 'troops') return d.memberId === me.id || COMMAND.includes(me.role);
  if (col === 'orders') return [d.memberId, d.to].includes(me.id) || COMMAND.includes(me.role);
  // Een geheime operatie: de aanvoerders zien alles, een lid alleen de doelen waar het zelf naartoe stuurt.
  if ((col === 'ops' || col === 'ops_part') && d.secret) return COMMAND.includes(me.role) || (col === 'ops' ? !!d.crew?.includes(me.id) : d.memberId === me.id);
  if (col === 'reviews' && d.facts?.secret) return COMMAND.includes(me.role);
  if (col === 'messages' && d.channel === 'leiding') return LEADS.includes(me.role);
  return true;
}
