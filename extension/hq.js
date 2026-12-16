(() => {
  const {runtime} = globalThis.browser ?? chrome;
  const onHQ = () => window === window.top && selectionPolicy.isHQ(location);
  if (!onHQ()) return;

  // Ook Troepen heeft #import-lines, maar met 8 rijen en een dorpskeuze.
  const fields = [
    'textarea#import-lines[name="lines"][rows="5"]',
    'textarea#f-report[name="text"][rows="10"][required]',
    'textarea#f-text[name="text"][rows="9"][required]',
    'textarea#th-paste[name="paste"]',
    'textarea#pv-incoming[name="incoming"]',
    'textarea#farm-text[name="text"]'
  ].join(', ');
  function supported(field) {
    return field?.matches(fields) && field.form?.id === 'dlg-form' &&
      field.closest('dialog#dlg[open] > form#dlg-form > .db') &&
      !field.form.querySelector('#import-pick-wrap') && !field.readOnly &&
      !field.matches(':disabled') && !field.closest('[hidden], [inert]') && field.isConnected;
  }

  let pending;
  function offer(text, dialog, toasts) {
    const expires = Date.now() + 5 * 60_000;
    const panel = document.createElement('div');
    panel.lang = 'nl';
    const hint = document.createElement('span');
    const insert = document.createElement('button');
    const discard = document.createElement('button');
    insert.type = discard.type = 'button';
    insert.textContent = 'Selectie invoegen';
    discard.textContent = 'Selectie wissen';
    panel.append(hint, insert, discard);
    let field;

    function clear() {
      text = '';
      field = pending = null;
      clearTimeout(timer);
      document.removeEventListener('focusin', place);
      dialog.removeEventListener('close', place);
      window.removeEventListener('pagehide', clear);
      panel.remove();
    }
    function valid() {
      if (text && onHQ() && Date.now() < expires) return true;
      if (text) clear();
      return false;
    }
    function place() {
      if (!valid() || panel.contains(document.activeElement)) return;
      const next = supported(document.activeElement) ? document.activeElement : null;
      if (field === next && panel.isConnected) return;
      field = next;
      if (field) {
        panel.className = 'calc row';
        insert.className = 'btn small';
        discard.className = 'btn small quiet';
        insert.hidden = false;
        hint.setAttribute('role', 'status');
        hint.textContent = 'Controleer de tekst na het invoegen. Er wordt niets opgeslagen.';
        field.after(panel);
      } else {
        panel.className = 'toast';
        discard.className = '';
        insert.hidden = true;
        hint.removeAttribute('role');
        hint.textContent = 'Selectie klaar. Kies het lege plakveld voor aanvallen, rapporten, artefacten, helden, handelaren of farmlijsten.';
        toasts.append(panel);
      }
    }
    insert.addEventListener('click', event => {
      if (!event.isTrusted || !valid() || !document.hasFocus() ||
          ![insert, field].includes(document.activeElement) || !supported(field)) return;
      const target = field;
      target.focus();
      if (!valid() || document.activeElement !== target || !supported(target)) return;
      if (target.value !== '') {
        hint.textContent = 'Dit veld bevat al tekst. Maak het eerst zelf leeg om de selectie in te voegen.';
        return;
      }
      if (target.maxLength > 0 && text.length > target.maxLength) {
        hint.textContent = 'Deze selectie is te lang voor dit veld. Wis de selectie en kies minder regels.';
        return;
      }
      target.value = text;
      clear();
      // Alleen de bestaande voorbeeldweergave bijwerken, nooit het formulier versturen.
      target.dispatchEvent(new Event('input', {bubbles: true}));
    });
    discard.addEventListener('click', event => {
      if (!event.isTrusted) return;
      const target = field ?? document.querySelector('#main');
      clear();
      target?.focus();
    });

    pending = {valid};
    const timer = setTimeout(clear, expires - Date.now());
    window.addEventListener('pagehide', clear);
    document.addEventListener('focusin', place);
    dialog.addEventListener('close', place);
    place();
  }

  runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== runtime.id || sender.tab || message?.type !== selectionPolicy.message ||
        !selectionPolicy.isText(message.text) || !onHQ()) return;
    const dialog = document.querySelector('dialog#dlg');
    const toasts = document.querySelector('#toasts');
    if (!dialog || !toasts) return;
    if (pending?.valid()) return respond('busy');
    offer(message.text, dialog, toasts);
    respond('ready');
  });
})();
