import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOps } from '../domain.mjs';
import {
  HOUR, WINDOW, MAX_LOADS, serverTime, parseIncoming, provisionError, forecast, timedPlan, contributions
} from '../public/provision.js';
import { registerProvision } from '../public/locales-provision.js';

const at = Date.UTC(2026, 11, 16, 20, 30);
const time = hours => at + hours * HOUR;
const load = (h, crop, player = 'Luna') => ({ arrival: time(h), player, crop });
const measurement = changes => ({ at, stock: 120, max: 300, net: -60, buffer: 30, incoming: [], ...changes });

test('servertijd, volgende dag, datums en één of vier grondstoffen', () => {
  // 20:30 UTC = 23:30 op de server. Ook bij een browser in een andere tijdzone.
  const parsed = parseIncoming('23:45:00 250 ; Luna\r\n\n00:30\t12\t30\t50\t200\tMax\n2026-12-18 16:30;10', at, 180);
  assert.deepEqual(parsed.incoming, [
    load(.25, 250), { ...load(1, 200, 'Max'), wood: 12, clay: 30, iron: 50 }, load(41, 10, '')
  ]);
  assert.equal(serverTime('2026-12-16T17:00', -210), at);
  assert.equal(serverTime('23:30', 180, at), time(24));
  for (const stamp of ['2026-02-29T10:00', '2026-12-16T24:00:00', '01:99', '02:30:60', '13:00Z']) {
    assert.ok(Number.isNaN(serverTime(stamp, 0, at)), stamp);
  }
});

test('foutieve rijen, HTML, verlopen tijden en dubbel geplakte vrachten blokkeren de hele invoer', () => {
  for (const line of [
    '20:00 40 ; <img src=x>', '09:10 10 -20 0 300', '09:10 0', '09:10 50.5',
    '09:10 10 20', '09:10;100;200', '09:10 0 0 10 5 0', '09:10;;200', '09:10 1000000001',
    '2026-12-16 20:30:00 42', '2026-12-24 12:00 42', '<table>12:00 30</table>', '09:10 0 0 0 10 ; LUNA'
  ]) {
    const result = parseIncoming('09:10 10 ; Luna\n' + line, at);
    assert.ok(result.error, line);
    assert.equal(result.line, 2);
    assert.equal(result.incoming, undefined);
  }
  assert.deepEqual(parseIncoming(' ', at), { incoming: [] });
  assert.equal(parseIncoming(Array.from({ length: MAX_LOADS + 1 }, (_, i) => `10:10 ${i + 1}`).join('\n'), at).error, 'limit');
});

test('prognose sorteert, groepeert gelijktijdige leveringen, kapt overloop af en rekent verder dan de horizon', () => {
  const p = measurement({ incoming: [load(4, 30), load(1, 190), load(1, 120, 'Max')] });
  const copy = structuredClone(p);
  const result = forecast(p, at, time(2));
  assert.deepEqual(p, copy);
  assert.equal(result.overflow, 70);
  assert.equal(result.timeline[1].before, 60);
  assert.equal(result.timeline[1].stock, 300);
  assert.equal(result.timeline[1].loads.length, 2);
  assert.equal(result.final, 240);
  assert.equal(result.emptyAt, time(6.5));
  assert.equal(result.shortage, 0);
  assert.equal(result.extra, 0);
});

test('te laat is echt te laat: tekort en benodigde buffer blijven staan na een grote lading', () => {
  const p = measurement({ incoming: [load(3, 330)] });
  const result = forecast(p, at, time(4), time(2.5));
  assert.equal(result.emptyAt, time(2));
  assert.equal(result.bufferAt, time(1.5));
  assert.equal(result.extra, 90);
  assert.equal(result.shortage, 60);
  assert.equal(result.overflow, 30);
  assert.equal(result.final, 240);
  const event = result.timeline[1];
  assert.equal(event.late, true);
  assert.equal(event.dry, time(2));
  assert.equal(event.afterDeadline, true);
  assert.equal(event.before, 0);
  assert.equal(event.stock, 300);
});

test('op tijd tot op de seconde, stilstand, productie en aanvulling in meerdere delen', () => {
  const exact = forecast(measurement({ incoming: [load(2, 60)] }), at, time(4));
  assert.equal(exact.emptyAt, time(3));
  assert.equal(exact.timeline[1].late, false);
  assert.equal(exact.shortage, 60);
  assert.equal(exact.extra, 90);
  const growing = forecast(measurement({ stock: 20, net: 80, incoming: [load(4, 50)] }), at, time(5));
  assert.equal(growing.emptyAt, null);
  assert.equal(growing.overflow, 170);
  assert.equal(growing.extra, 10);
  const steady = forecast(measurement({ stock: 0, net: 0 }), at, time(1));
  assert.equal(steady.bufferAt, at);
  assert.equal(steady.extra, 30);
  assert.equal(steady.shortage, 0);
  const quick = forecast(measurement({ stock: 1, net: -3600, buffer: 0 }), at, at + 1500);
  assert.equal(quick.emptyAt, at + 1000);
  assert.equal(quick.shortage, 0.5);
  assert.equal(quick.extra, 1);
});

test('alleen sinds de meting; tekort vóór nu is geen toekomstige schuld', () => {
  const p = measurement({ incoming: [load(-1, 900), load(0, 900), load(3, 320)] });
  const result = forecast(p, time(3.5), time(4));
  assert.equal(result.present, 270);
  assert.equal(result.pastShortage, 60);
  assert.equal(result.pastOverflow, 20);
  assert.equal(result.shortage, 0);
  assert.equal(result.overflow, 0);
  assert.equal(result.extra, 0);
  assert.equal(result.emptyAt, time(8));
  assert.throws(() => forecast(p, time(-1), at), RangeError);
});

test('alternatieve planning telt geen vertrektijd, inactieve routes, vervolgritten of onbevestigde tijden', () => {
  const route = { active: true, mode: 'deliver', hour: 0, minute: 30, every: 4, times: 3, crop: 125 };
  const routes = [route, { ...route, active: false }, { ...route, mode: 'send' }];
  assert.deepEqual(timedPlan('supply', routes, at, time(5), 180), [
    { arrival: time(1), crop: 125 }, { arrival: time(5), crop: 125 }
  ]);
  assert.deepEqual(timedPlan('supply', routes, time(1), time(4), 180), []);
  const sent = { sent: true, sentAt: time(-1), exact: 7200, crop: 90 };
  const pledges = [sent, { ...sent, received: true }, { ...sent, sent: false }, { ...sent, exact: null },
    { ...sent, sentAt: null }, { ...sent, sentAt: time(-2) }, { ...sent, sentAt: time(1) }];
  assert.deepEqual(timedPlan('resreq', pledges, at, time(3)), [{ arrival: time(1), crop: 90 }]);
});

test('bijdragen per speler splitsen statussen en houden gemelde vracht apart', () => {
  const base = { memberId: 'max', crop: 10, wood: 5 };
  const rows = contributions('resreq', [base, { ...base, sent: true }, { ...base, sent: true, received: true },
    { ...base, received: true }, { ...base, memberId: 'lea' }], [load(1, 10, 'Max'), load(2, 250, 'MAX')]);
  assert.deepEqual(rows.map(g => [g.player, g.state, g.crop, g.wood]), [
    ['max', 'pledged', 10, 5], ['max', 'sent', 10, 5], ['max', 'received', 20, 10],
    ['lea', 'pledged', 10, 5], ['Max', 'reported', 260, 0]
  ]);
  const route = { ...base, every: 4, times: 3 };
  assert.deepEqual(contributions('supply', [route, { ...route, active: true }]).map(g => [g.state, g.crop]),
    [['planned', 180], ['active', 180]]);
});

test('ongeldige en onbekende velden worden ook zonder formulier geweigerd', () => {
  assert.equal(provisionError(measurement({ incoming: [load(1, 20)] }), at), null);
  for (const bad of [null, false, [], { stock: 301 }, { stock: 0.5 }, { stock: -1 }, { net: '12' },
    { max: 0 }, { buffer: 301 }, { buffer: -1 }, { net: 1000000001 }, { at: at + 1 }, { at: at - WINDOW - 1 },
    { by: 'fake' }, { incoming: {} }, ...[null, load(0, 1), load(1, 0), load(1, -1), load(1, 5, '<b>'),
      load(1, 5, 'A\nB'), { ...load(1, 100), wood: null }, { ...load(1, 10), html: 'no' }]
      .map(row => ({ incoming: [row] })), { incoming: Array(MAX_LOADS + 1).fill(load(1, 1)) }]) {
    const p = bad && typeof bad === 'object' && !Array.isArray(bad) ? measurement(bad) : bad;
    assert.ok(provisionError(p, at), JSON.stringify(p));
  }
});

test('gedeelde metingen op beide kaarten: eigenaar, versie, afsluiten, wissen en dorp wisselen', () => {
  const member = (id, role = 'lid') => ({ id, role, approved: true, name: id });
  const lead = member('lea', 'leider'), owner = member('max'), other = member('luna');
  const members = Object.fromEntries([lead, owner, other].map(m => [m.id, { data: m, v: 1 }]));
  const db = { docs: { members }, rev: 0 };
  const p = measurement({ at: Date.now() - 1000, incoming: [{ player: 'Luna', arrival: Date.now() + HOUR, crop: 120 }] });
  applyOps(db, owner, [
    { col: 'resreq', id: 'los', op: 'set', data: { crop: 100, x: null, y: null, provision: p } },
    { col: 'resreq', id: 'los', op: 'merge', data: { x: null, y: null, reason: 'Graan' } }
  ]);
  assert.deepEqual(db.docs.resreq.los.data.provision, p);
  for (const col of ['resreq', 'supply']) {
    const id = 'dorp', req = col === 'resreq', writer = req ? owner : lead;
    const write = (who, data, ifV, op = 'merge') => applyOps(db, who, [{ col, id, data, op, ifV }]);
    const record = () => db.docs[col][id].data;
    write(writer, { x: 2, y: -4, crop: 500, ...(req ? { status: 'open' } : { name: 'WW', kind: 'ww' }) }, undefined, 'set');
    assert.throws(() => write(other, { provision: p }), { status: 403 });
    assert.throws(() => write(writer, { provision: { ...p, net: '0' } }), { status: 400 });
    assert.throws(() => write(writer, { provision: { ...p, incoming: [...p.incoming, ...p.incoming] } }), { status: 400 });
    assert.throws(() => write(writer, { provision: p, provisionBy: 'luna' }), { status: 400 });
    write(writer, { provision: p }, 1);
    assert.equal(record().provisionBy, writer.id);
    assert.deepEqual(record().provision, p);
    assert.throws(() => write(writer, { provision: null }, 1), { status: 409 });
    write(lead, { crop: 700 });
    assert.equal(record().provisionBy, writer.id);
    write(writer, { provision: null });
    assert.equal('provision' in record(), false);
    assert.equal('provisionBy' in record(), false);
    write(writer, { provision: p });
    write(writer, { x: 3 });
    assert.equal('provision' in record(), false);
    write(writer, { provision: p });
    write(writer, { status: req ? 'klaar' : 'gestopt' });
    assert.throws(() => write(writer, { provision: p }), { status: 409 });
  }
});

test('alle meldingen hebben vijf vertalingen met dezelfde variabelen', () => {
  const keys = new Set();
  registerProvision((key, ...texts) => {
    assert.equal(keys.has(key), false, key);
    keys.add(key);
    assert.equal(texts.length, 5, key);
    const placeholders = s => (s.match(/\{\w+\}/g) || []).sort();
    for (const text of texts) {
      assert.ok(text?.length, key);
      assert.deepEqual(placeholders(text), placeholders(texts[0]), key);
    }
  });
  for (const k of ['time', 'amounts', 'range', 'cargo', 'duplicate', 'limit', 'arrival', 'format']) assert.ok(keys.has('prov.error.' + k));
});

test('beide kaarten, plakken en handmatige invoer werken via de bestaande helpers, wat-als schrijft niets', async () => {
  const { installProvision } = await import('../public/provisionview.js');
  const { setLang } = await import('../public/i18n.js');
  const { toLocalInput } = await import('../public/calc.js');
  const now = Math.floor(Date.now() / 1000) * 1000;
  const p = measurement({ at: now - 1000, incoming: [{ arrival: now + HOUR, crop: 35, player: 'A & B' }] });
  const target = { id: 'demo', name: 'Test', by: 'lea', provision: p, _v: 5 };
  const route = { supplyId: 'demo', memberId: 'lea', mode: 'deliver', hour: 4, minute: 30, active: true, every: 4, times: 2, crop: 500 };
  const pledge = { reqId: 'demo', memberId: 'lea', sent: true, sentAt: now - HOUR, exact: 5400, crop: 100 };
  const A = {}, CHG = {}, writes = [];
  let modal, mayEdit = true;
  const view = installProvision({
    A, CHG, list: col => col === 'supply_route' ? [route] : [pledge], doc: () => target,
    esc: s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
    N: String, canEdit: () => mayEdit, mname: () => '<img>', when: String, tz: () => 120, cd: () => '',
    patch: (...args) => writes.push(args), openForm: args => { modal = args; }, toast() {},
    fld: (k, label, html) => html, opt: (_, label) => label, $: (sel, form) => form[sel]
  });
  assert.equal(typeof CHG['prov-hours'], 'function');
  for (const lang of ['en', 'de', 'it', 'es', 'nl']) {
    await setLang(lang, { persist: false });
    for (const card of [view.supply, view.request]) {
      const html = card(target);
      assert.doesNotMatch(html, /<img>|prov\.\w+|\{(?:at|n|count|by)\}/);
      assert.match(html, /A &amp; B/);
      assert.match(html, /&lt;img&gt;/);
      assert.match(html, /data-act="prov-edit"/);
      assert.doesNotMatch(card({ ...target, status: 'klaar' }), /data-act="prov-/);
    }
  }
  mayEdit = false;
  assert.doesNotMatch(view.supply(target), /data-act="prov-(?:edit|new|clear)"/);
  const el = { dataset: { col: 'resreq', id: 'demo' } };
  A['prov-try'](el);
  assert.equal(modal.submit, '');
  const result = { replaceChildren() {} };
  const form = { '#pv-test': result, '#pv-msg': {}, querySelectorAll: () => [] };
  modal.onInput({ arrival: toLocalInput(now + 2 * HOUR, 120), extra: '150' }, form);
  assert.match(result.innerHTML, /Met extra vracht/);
  assert.equal(writes.length, 0);
  mayEdit = true;
  A['prov-edit'](el);
  assert.match(modal.body, /A &amp; B/);
  await modal.onSubmit({
    at: toLocalInput(p.at, 120), stock: '80', max: '300', net: '-20', buffer: '15',
    incoming: toLocalInput(now + HOUR, 120) + ' 300 ; Luna', arrival: toLocalInput(now + HOUR * 2, 120),
    player: 'Max', wood: '100', crop: '150'
  });
  assert.equal(writes.length, 1);
  const [col, original, data] = writes[0];
  assert.equal(col, 'resreq');
  assert.equal(original._v, 5);
  assert.equal(provisionError(data.provision), null);
  assert.deepEqual(data.provision.incoming, [
    { arrival: now + HOUR, crop: 300, player: 'Luna' },
    { arrival: now + 2 * HOUR, wood: 100, clay: 0, iron: 0, crop: 150, player: 'Max' }
  ]);
  assert.equal(p.incoming.length, 1);
});
