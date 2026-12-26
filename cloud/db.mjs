import { createClient } from '@supabase/supabase-js';
import { requireThat } from '../domain.mjs';

export const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
export function database(env) {
  requireThat(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY,'De database is nog niet gekoppeld.',503);
  return createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
}

export async function result(query) {
  const {data,error} = await query;
  if (error?.code === '23505') requireThat(false,'Dit account heeft al een eigen alliantie.',409);
  if (error) {
    console.error('Supabase request failed',error.code);
    requireThat(false,'Opslaan of ophalen is mislukt. Probeer het opnieuw.',503);
  }
  return data;
}

export const hasAccess = team => Date.parse(team.trial_until)>Date.now() ||
  (['active','trialing'].includes(team.stripe_state) && Date.parse(team.paid_until)>Date.now());

export function requireAccess(team) {
  requireThat(hasAccess(team),'Er is geen actief abonnement. Ga naar je account.',402);
}

export async function loadTeam(db,id,userId) {
  requireThat(uuid(id),'Kies je alliantie.',400);
  const team = await result(db.from('alliances').select('*').eq('id',id).contains('accounts',[userId]).maybeSingle());
  requireThat(team,'Geen toegang tot deze alliantie.',403);
  return team;
}

// Snelle synchronisatie: heeft dit scherm de laatste stand al, dan blijft de werkruimte zelf in de database.
// Toegang en abonnement worden ook dan gecontroleerd; bij twijfel volgt de gewone, volledige route.
export async function unchanged(db,id,userId,row) {
  if (!uuid(id) || !/^\d{1,15}$/.test(row || '')) return null;
  const team = await result(db.from('alliances').select('revision,trial_until,stripe_state,paid_until')
    .eq('id',id).contains('accounts',[userId]).maybeSingle());
  return team && team.revision===Number(row) && hasAccess(team) ? {now:Date.now(),unchanged:true} : null;
}

// Compare-and-swap keeps a second Vercel instance from overwriting concurrent edits.
// Never persist the Stripe or trial fields through a dashboard mutation.
export async function saveTeam(db,team) {
  const {id,revision,state,invite_code} = team;
  const {name,tag} = state.docs.settings.alliance.data;
  requireThat(Buffer.byteLength(JSON.stringify(state)) < 3000000,'De werkruimte is vol. Neem contact op met de beheerder.',413);
  const updated = await result(db.from('alliances').update({
    name,tag:tag || '',state,invite_code,accounts:Object.keys(state.auth),revision:revision+1
  }).eq('id',id).eq('revision',revision).select('id').maybeSingle());
  requireThat(updated,'Iemand heeft net iets gewijzigd. Controleer de nieuwe gegevens en probeer opnieuw.',409);
  return updated;
}
