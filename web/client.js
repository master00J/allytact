import {createClient} from '@supabase/supabase-js';
import { t, serverText } from '../public/i18n.js';

export async function connect() {
  const response = await fetch('/api/config',{cache:'no-store'});
  if (!response.ok) throw new Error(t('account.err.conn'));
  const config = await response.json();
  if (!config.url || !config.key) return null;
  const {auth} = createClient(config.url,config.key,{
    auth:{detectSessionInUrl:true,storageKey:'allytact.session'}
  });
  const session = async () => (await auth.getSession()).data.session;
  async function api(path,body,id) {
    const current = await session();
    if (!current) {
      location.replace('/account/');
      throw new Error(t('account.err.relogin'));
    }
    const r = await fetch(path,{
      method:body?'POST':'GET', cache:'no-store',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+current.access_token,
        ...(id?{'X-Alliance-ID':id}:{})},
      body:body ? JSON.stringify(body) : undefined
    });
    const data = await r.json();
    if (r.status===401) await logout();
    if (!r.ok) throw Object.assign(new Error(await serverText(data.error) || t('err.generic',{status:r.status})),{status:r.status});
    return data;
  }
  async function logout() {
    await auth.signOut({scope:'local'});
    location.replace('/');
  }
  return {auth,session,api,logout,billing:config.billing,portal:config.portal,discord:!!config.discord};
}
