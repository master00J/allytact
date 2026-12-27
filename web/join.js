// De koppelknop in Discord opent /app/?id=…#discord=sleutel. De sleutel staat achter het hekje, dus hij komt nooit
// in een serverlogboek. Moet iemand eerst inloggen, dan bewaart dit tabblad hem zolang hij geldig is.
const KEY = 'allytact.discord', VALID = 900000;
const read = () => {
  try {
    const join = JSON.parse(sessionStorage.getItem(KEY));
    return join && Date.now()-join.at<VALID ? join : null;
  } catch { return null; }
};
export function keepJoin(id) {
  const token = new URLSearchParams(location.hash.slice(1)).get('discord');
  if (!token) return;
  history.replaceState(null,'',location.pathname+location.search);
  if (!id || !/^[0-9a-f]{32}$/.test(token)) return;
  try { sessionStorage.setItem(KEY,JSON.stringify({id,token,at:Date.now()})); } catch {}
}
// De alliantie waarvoor een koppeling klaarstaat.
export const waitingJoin = () => read()?.id || '';
export function takeJoin(id) {
  const join = read();
  if (join?.id!==id) return '';
  sessionStorage.removeItem(KEY);
  return join.token;
}

// De uitnodigingslink van een alliantie (/j/CODE) of een coalitie (/c/CODE). Inloggen kan via de mail in een ander tabblad
// verdergaan, dus deze code staat in localStorage, hooguit een dag. Zonder opslag blijft hij gelden zolang de pagina open is.
const INVITE = 'allytact.invite', DAY = 86400000;
let held = null;
export function keepInvite() {
  const [, kind, code] = /^\/([jc])\/([^/]*)/.exec(location.pathname) || [];
  if (!kind) return;
  held = {kind,code:code.slice(0,64) || '-',at:Date.now()};
  history.replaceState(null,'','/account/');
  try { localStorage.setItem(INVITE,JSON.stringify(held)); } catch {}
}
export function waitingInvite() {
  if (held) return held;
  try {
    const invite = JSON.parse(localStorage.getItem(INVITE));
    if (invite && Date.now()-invite.at<DAY) return {kind:invite.kind==='c' ? 'c' : 'j',code:String(invite.code)};
    localStorage.removeItem(INVITE);
  } catch {}
  return null;
}
export function dropInvite() {
  held = null;
  try { localStorage.removeItem(INVITE); } catch {}
}
