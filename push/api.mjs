// Pushmeldingen in het dashboard: dit apparaat aan- of afmelden, voorkeuren per apparaat en een testmelding.
// Alles staat in het afgeschermde deel van de werkruimte (state.secret); andere leden en back-ups zien het niet.
import { requireThat } from '../domain.mjs';
import { requireAccess, saveTeam } from '../cloud/db.mjs';
import { accountMember } from '../cloud/workspace.mjs';
import { MAX_DEVICES, PUSH_DEFAULT, PUSH_KINDS } from '../public/push-options.js';
import { say } from '../discord/text.mjs';
import { deviceId, newKeys, sendPush, validSubscription } from './webpush.mjs';

const LANGS = ['nl', 'en', 'de', 'it', 'es'];
// Apparaten van wie geen toegang meer heeft, verdwijnen vanzelf.
export const devicesOf = (state, id) => (state.secret?.push?.devices || []).filter(d => state.auth[d.user] && state.auth[d.user].memberId === d.member && state.docs.members?.[d.member]?.data?.approved && (!id || d.member === id));

export async function pushApi(db, team, userId, body, { save = saveTeam, send = sendPush, now = Date.now() } = {}) {
  requireAccess(team);
  const { state } = team, me = accountMember(state, userId);
  requireThat(me.approved, 'Alleen voor goedgekeurde leden.', 403);
  const box = state.secret.push ||= { ...newKeys(), devices: [] };
  const mine = () => box.devices.filter(d => d.user === userId);
  const show = extra => ({ key: box.pub, devices: mine().map(({ id, name, at, on, lang }) => ({ id, name, at, on, lang })), ...extra });
  // De sleutel hoort bij de alliantie en ontstaat bij de eerste vraag; daarna moet hij gelijk blijven.
  const store = async () => { box.devices = devicesOf(state); await save(db, team); team.revision++; };
  if (!body) { if (!box.saved) { box.saved = true; await store(); } return show(); }
  // Een dual ziet de privéberichten van de speler niet, en krijgt er dus ook geen melding van.
  const { action } = body, kinds = list => (Array.isArray(list) ? PUSH_KINDS.filter(k => list.includes(k)) : PUSH_DEFAULT).filter(k => k !== 'dm' || !me.dualId);
  box.saved = true;
  if (action === 'on') {
    requireThat(validSubscription(body.sub), 'Deze browser wordt niet ondersteund voor pushmeldingen.');
    const id = deviceId(body.sub.endpoint), old = box.devices.find(d => d.id === id && d.user === userId);
    box.devices = box.devices.filter(d => d.id !== id && d.id !== body.replaces);
    const others = mine().sort((a, b) => b.at - a.at).slice(MAX_DEVICES - 1);
    box.devices = box.devices.filter(d => !others.includes(d));
    box.devices.push({ id, user: userId, member: me.id, endpoint: body.sub.endpoint, p256dh: body.sub.keys.p256dh, auth: body.sub.keys.auth, name: String(body.name || '').replace(/[^\p{L}\p{N} ·().-]/gu, '').slice(0, 40),
      lang: LANGS.includes(body.lang) ? body.lang : 'nl', on: kinds(body.kinds), at: old?.at || now });
    await store();
    return show({ id });
  }
  const device = mine().find(d => d.id === body.id);
  requireThat(device, 'Dit apparaat is niet aangemeld.', 404);
  if (action === 'off') box.devices = box.devices.filter(d => d !== device);
  else if (action === 'test') {
    const sent = await send(device, box, { title: say(device.lang, 'push.testT'), body: say(device.lang, 'push.testP'), tag: 'test', url: '/app/?id=' + team.id }, { ttl: 300, urgent: true, now });
    if (!sent.gone) { requireThat(sent.ok, 'De melding kon niet worden bezorgd. Probeer het later opnieuw.', 502); return show(); }
    box.devices = box.devices.filter(d => d !== device);
    await store();
    requireThat(false, 'Dit apparaat is niet aangemeld.', 404);
  } else requireThat(false, 'Onbekende actie.', 404);
  await store();
  return show();
}
