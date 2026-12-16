import { createHash, randomBytes } from 'node:crypto';
import { log, newId, requireThat } from '../domain.mjs';
import { member } from './workspace.mjs';

const digest = key => createHash('sha256').update(key).digest('hex');
const limit = 5;
const ttl = 15 * 60 * 1000;

// Alleen de naam die de speler zelf koos en een herroepbaar slotnummer gaan naar
// de browser. Geen Supabase-gebruikersnummers, e-mailadressen of uitnodigingssleutels.
function slots(state, memberId) {
  const active = Object.values(state.auth).filter(a => a.memberId === memberId && a.dualId);
  const pending = Object.values(state.secret.duals || {}).filter(a => a.memberId === memberId && a.until > Date.now());
  return [...active, ...pending].map(({ dualId, label, since, until }) => ({ dualId, label, since, until }));
}

export function dualAccess(team, me, body) {
  const state = team.state;
  requireThat(me.approved && !me.dualId, 'Je mag alleen je eigen account beheren.', 403);
  const target = member(state, body.memberId || me.id);
  const own = target.id === me.id;
  requireThat(own || me.role === 'leider', 'Je mag alleen je eigen account beheren.', 403);
  if (body.action === 'list') return { slots: slots(state, target.id), limit };
  const pending = state.secret.duals ||= {};
  const now = Date.now();
  for (const [key, a] of Object.entries(pending)) if (a.until <= now) delete pending[key];
  let code;
  if (body.action === 'invite') {
    requireThat(own && !target.managed, 'Je mag alleen je eigen account beheren.', 403);
    const label = typeof body.label === 'string' && body.label.trim();
    const current = slots(state, target.id);
    requireThat(label && label.length <= 32 && !/[\u0000-\u001f]/.test(label), 'Ongeldige invoer.');
    requireThat(current.length < limit, 'Alle vijf dualplekken zijn bezet.', 409);
    requireThat(!current.some(a => a.label.toLowerCase() === label.toLowerCase()), 'Deze naam is al in gebruik.', 409);
    const key = randomBytes(12).toString('hex').toUpperCase();
    pending[digest(key)] = { memberId: me.id, label, dualId: newId(), until: now + ttl };
    code = team.id + '.' + key;
    log(state, me.name, 'members', 'dual uitgenodigd', label);
  } else {
    requireThat(body.action === 'revoke', 'Ongeldige invoer.');
    const slot = slots(state, target.id).find(s => s.dualId === body.dualId);
    requireThat(slot, 'Dit onderdeel bestaat niet meer.', 409);
    for (const dict of [pending, state.auth]) {
      for (const [key, a] of Object.entries(dict)) {
        if (a.memberId === target.id && a.dualId === slot.dualId) delete dict[key];
      }
    }
    log(state, me.name, 'members', 'dual ingetrokken', `${target.name} · ${slot.label}`);
  }
  state.rev++;
  return { slots: slots(state, target.id), limit, code };
}

// De koppeling en verbruikte uitnodiging worden in dezelfde revision-check opgeslagen.
export function acceptDual(state, userId, key) {
  const hash = digest(key);
  const link = state.secret.duals?.[hash];
  if (!link) return false;
  const target = member(state, link.memberId);
  requireThat(!state.auth[userId] && target.approved && !target.managed && link.until > Date.now()
    && slots(state, target.id).length <= limit, 'De uitnodiging is ongeldig of verlopen.');
  const { memberId, label, dualId } = link;
  state.auth[userId] = { memberId, label, dualId, since: Date.now() };
  delete state.secret.duals[hash];
  state.rev++;
  log(state, target.name, 'members', 'dual gekoppeld', label);
  return true;
}
