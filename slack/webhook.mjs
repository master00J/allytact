import { uuid } from '../cloud/db.mjs';

export const topics = {
  defense: {label:'Verdedigingsoproep', time:'arrival', open:'open', closed:'gesloten'},
  ops: {label:'Operatie', time:'landing', open:'gepland', closed:'afgerond'},
  resreq: {label:'Grondstoffenverzoek', time:'deadline', open:'open', closed:'klaar'}
};

// Controleer de volledige, onbewerkte URL: geen userinfo, andere poort, query of padnormalisatie.
const incoming = /^https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]{8,31}\/B[A-Z0-9]{8,31}\/[a-zA-Z0-9_-]{16,128}$/;
export function slackRoutes(raw) {
  if (!raw?.trim()) return [];
  const invalid = () => { throw new Error('Ongeldige SLACK_WEBHOOKS_JSON.'); };
  let map;
  try { map = JSON.parse(raw); } catch { invalid(); } // Een SyntaxError kan het geheim bevatten.
  if (!map || typeof map !== 'object' || Array.isArray(map)) invalid();
  const routes = [];
  for (const [key, value] of Object.entries(map)) {
    const id = key.toLowerCase(), {webhook, topics: selected} = value || {};
    if (!uuid(id) || typeof webhook !== 'string' || !incoming.test(webhook) || Object.keys(value).length !== 2 ||
        !Array.isArray(selected) || !selected.length || selected.some(t => typeof t !== 'string' || !Object.hasOwn(topics,t)) ||
        routes.some(r => r.id === id || r.webhook === webhook)) invalid();
    routes.push({id, webhook, topics:[...new Set(selected)].sort()});
  }
  return routes;
}

// Geef alleen de uitkomst door; noch de fout van fetch, noch de antwoordtekst hoort in een log.
export async function post(webhook, text, send, signal) {
  if (!incoming.test(webhook)) return {retry:false};
  try {
    const res = await send(webhook, {
      method:'POST', redirect:'error', signal:AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      headers:{'content-type':'application/json'},
      body:JSON.stringify({text, mrkdwn:false, unfurl_links:false, unfurl_media:false})
    });
    if (res.status === 200) return {ok:(await res.text()).trim() === 'ok'};
    await res.body?.cancel();
    const delay = Number(res.headers?.get('retry-after'));
    return {retry:res.status === 429 || res.status === 408 || res.status >= 500,
      delay:Number.isFinite(delay) && delay > 0 ? Math.min(delay,3600)*1000 : 0};
  } catch {
    return {retry:true};
  }
}
