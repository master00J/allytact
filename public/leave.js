// Wie de alliantie verliet. De server vergelijkt de leden met de dagkaart en zet left op het profiel (zie markLeavers in
// domain.mjs). Hier beslist de leider: vanzelf laten stoppen, per lid kiezen, of iemand weer toelaten.
import { t, tn } from './i18n.js';

export function installLeave({ S, A, $, esc, avatar, list, doc, role, settings, patch, write, openForm, fld, toast, confirmBox, refresh, cloud }) {
  const lead = () => role() === 'leider';
  const all = () => lead() ? list('members').filter(m => m.left).sort((a, b) => b.left.at - a.left.at) : [];
  // Nog toegang: hier moet de leider iets kiezen. De rest is al gestopt.
  const open = () => all().filter(m => m.approved), shut = () => all().filter(m => !m.approved);
  const own = () => settings().tag || settings().name;
  // De eigen toegang stop je nooit zelf.
  const others = () => open().filter(m => m.id !== S.me);
  const btn = (act, label, id = '', cls = '') => `<button class="btn small ${cls}" type="button" data-act="${act}"${id ? ` data-id="${id}"` : ''}>${label}</button>`;
  const inside = m => [settings().aid, ...(settings().wings || [])].includes(S.idx?.byUid.get(Number(m.uid))?.aid);
  const day = ms => new Date(ms + (Number(settings().tzOffset) || 0) * 60000).toISOString().slice(0, 10);

  function row(m, buttons) {
    const now = S.idx?.byUid.get(Number(m.uid)), tag = now ? now.tag : m.left.tag;
    const where = inside(m) ? t('left.back', { tag: esc(own()) }) : tag ? t('left.now', { tag: esc(tag) }) : t('left.alone');
    return `<div class="task"><span>${avatar(m.name)}</span><span><b>${esc(m.name)}</b><small>${where} · ${t('left.seen', { date: esc(day(m.left.at)) })}</small></span><span class="row">${buttons}</span></div>`;
  }
  function panel() {
    if (!lead()) return '';
    // Wie terug is in de alliantie blijft in beeld; de rest staat in een lijst die dicht kan.
    const s = settings(), busy = open(), back = shut().filter(inside), gone = shut().filter(m => !inside(m));
    const closed = m => row(m, btn('approve', t('left.admit'), m.id, inside(m) ? 'primary' : '') + btn('left-del', t('left.del'), m.id, 'quiet'));
    const lead1 = !s.aid ? t('left.noAlly') : s.autoLeave ? t('left.on', { tag: esc(own()) }) + (s.kickLeft && cloud ? ' ' + t('left.onKick') : '') : t('left.off', { tag: esc(own()) });
    return `<div class="panel" id="left-panel" style="margin-bottom:18px"><div class="section-title"><h3>${t('left.h')}</h3>${s.aid ? btn('left-set', t('left.set')) : S.idx ? btn('import-roster', t('mem.import')) : ''}</div>
      <p class="muted small">${lead1}</p>
      ${busy.length ? `${busy.some(m => m.left.hold) ? `<p class="note small">${t('left.hold', { tag: esc(own()) })}</p>` : ''}
        ${busy.map(m => row(m, (m.id === S.me ? '' : btn('left-stop', t('left.stop'), m.id, 'primary')) + btn('left-keep', t('left.keep'), m.id, 'quiet'))).join('')}
        ${others().length > 1 ? `<div class="row" style="margin:12px 0">${btn('left-stop', t('left.stopAll', { n: others().length }))}</div>` : ''}` : ''}
      ${back.map(closed).join('')}
      ${gone.length ? `<details data-key="left-gone"><summary>${t('left.shut', { n: gone.length })}</summary>
        ${gone.map(closed).join('')}</details>` : ''}</div>`;
  }
  const feed = () => {
    const n = open().length;
    return n ? [{ ic: 'leden', href: '#leden', t: null, title: tn(n, 'left.feedOne', 'left.feedMany'), sub: t('feed.seeMembers'), small: '' }] : [];
  };

  A['left-stop'] = async el => {
    const rows = el.dataset.id ? [doc('members', el.dataset.id)].filter(Boolean) : others();
    if (!rows.length) return;
    const text = t(settings().kickLeft && cloud ? 'left.stopKick' : 'left.stopP');
    if (!await confirmBox(rows.length > 1 ? t('left.stopAll', { n: rows.length }) : t('left.stopQ', { name: rows[0].name }), text, t('left.stop'))) return;
    try {
      for (let i = 0; i < rows.length; i += 100) await write(rows.slice(i, i + 100).map(m => ({ op: 'merge', col: 'members', id: m.id, data: { approved: false } })));
      toast(t('left.stopped'));
    } catch { }
  };
  A['left-keep'] = el => patch('members', doc('members', el.dataset.id), { left: null }).then(() => toast(t('left.kept'))).catch(() => { });
  A['left-del'] = async el => {
    const m = doc('members', el.dataset.id);
    if (!m || !await confirmBox(t('left.delQ', { name: m.name }), t('left.delP'), t('left.del'))) return;
    write([{ op: 'delete', col: 'members', id: m.id, ifV: m._v }]).then(() => toast(t('action.deleted'))).catch(() => { });
  };
  A['left-set'] = () => {
    const s = settings(), tags = (s.wings || []).map(aid => S.idx?.byAid.get(Number(aid))?.tag || aid).join(', ');
    // Wie al vertrokken was voordat dit aanging: de leider beslist hier in één keer over hen.
    const before = s.autoLeave ? [] : others();
    openForm({
      title: t('left.h'),
      body: `<p>${t('left.formP', { tag: esc(own()) })}</p>
        <label class="check"><input type="checkbox" name="autoLeave"${s.autoLeave ? ' checked' : ''}>${t('left.auto')}</label>
        ${before.length ? `<div id="left-before" hidden><p class="small">${t('left.before')}</p><div class="checklist-scroll">${before.map(m => `<label class="check"><input type="checkbox" name="stop" value="${m.id}" checked>${esc(m.name)}${m.left.tag ? ` <span class="tag dim">${esc(m.left.tag)}</span>` : ''}</label>`).join('')}</div></div>` : ''}
        ${cloud ? `<label class="check"><input type="checkbox" name="kickLeft"${s.kickLeft ? ' checked' : ''}>${t('left.kick')}</label><p class="muted small">${t('left.kickHint')}</p>` : ''}
        <div style="margin:14px 0">${fld('f-wings', t('left.wings'), `<input id="f-wings" name="wings" maxlength="120" value="${esc(tags)}" autocomplete="off">`, t('left.wingsHint'))}</div>
        <p class="note small">${t('left.safe')}</p>`,
      onInput(fd) { const el = $('#left-before'); if (el) el.hidden = !fd.autoLeave; },
      async onSubmit(fd, f) {
        const wings = String(fd.wings || '').split(',').map(x => x.trim()).filter(Boolean).map(x => {
          const hit = [...(S.idx?.byAid.values() || [])].find(a => a.tag && String(a.tag).toLowerCase() === x.toLowerCase());
          const aid = hit ? hit.aid : /^\d+$/.test(x) ? Number(x) : 0;
          if (!aid) throw new Error(t('left.noTag', { tag: x }));
          return aid;
        });
        const stop = new FormData(f).getAll('stop');
        await write([{ op: 'merge', col: 'settings', id: 'alliance', ifV: s._v, data: { autoLeave: !!fd.autoLeave, ...(cloud ? { kickLeft: !!fd.kickLeft } : {}), wings } },
          ...(fd.autoLeave ? before.map(m => ({ op: 'merge', col: 'members', id: m.id, data: stop.includes(m.id) ? { approved: false } : { left: null } })) : [])], true);
        toast(t('toast.settingsSaved'));
        // De server kijkt meteen opnieuw, met deze keuzes.
        refresh().catch(() => { });
      }
    });
  };
  return { panel, feed, waiting: () => open().length };
}
