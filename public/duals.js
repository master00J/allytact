import { t } from './i18n.js';

export function installDuals({ api, S, A, role, esc, when, mname, openForm, fld, copyText, confirmBox, enabled }) {
  const button = (id = S.me) => enabled && !S.dual && (id === S.me || role() === 'leider')
    ? `<button class="btn small" type="button" data-act="duals" data-id="${esc(id)}">${t('dual.title')}</button>` : '';

  async function show(memberId = S.me, result) {
    const { slots, limit, code } = result || await api('/api/duals', { action:'list', memberId });
    const canInvite = memberId === S.me && slots.length < limit;
    openForm({
      title: `${t('dual.title')} · ${mname(memberId)}`,
      body: `<p>${t('dual.lead')}</p>
        ${code ? `<div class="note">${t('dual.use')}
          ${fld('dual-code',t('account.codeField'),`<input id="dual-code" readonly autocomplete="off" value="${esc(code)}">`)}
          <button type="button" class="btn small" data-act="dual-copy">${t('action.copy')}</button></div>` : ''}
        <p class="muted small">${t('dual.count',{n:slots.length,limit})}</p>
        ${slots.map(s => `<div class="task"><span class="tag ${s.until ? 'dim' : 'grow'}">${t(s.until?'dual.pending':'dual.active')}</span>
          <span><b>${esc(s.label)}</b><small>${t(s.until?'dual.until':'dual.since',{time:esc(when(s.until || s.since))})}</small></span>
          <button type="button" class="btn small" data-act="dual-revoke" data-id="${esc(memberId)}" data-slot="${esc(s.dualId)}">${t('dual.revoke')}</button></div>`).join('')}
        ${canInvite ? fld('dual-label',t('dual.label'),'<input id="dual-label" name="label" required maxlength="32" autocomplete="off">',t('dual.use')) : ''}`,
      submit: canInvite ? t('dual.invite') : '',
      async onSubmit({label}) {
        const response = await api('/api/duals',{action:'invite',memberId,label});
        await show(memberId,response);
        return false;
      }
    });
  }

  A.duals = el => show(el.dataset.id);
  A['dual-copy'] = () => copyText(document.getElementById('dual-code').value);
  A['dual-revoke'] = async el => {
    const {id:memberId,slot:dualId} = el.dataset;
    if (!await confirmBox(t('dual.revoke'),t('dual.check'),t('dual.revoke'))) return;
    await show(memberId, await api('/api/duals',{action:'revoke',memberId,dualId}));
  };
  return {button, show};
}
