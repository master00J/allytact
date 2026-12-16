// Alle databasetoegang voor Discord in de online versie: de koppeling tussen een Discord-server
// en een alliantie, en wat de bot over die server bijhoudt. De API en de bot gebruiken dezelfde functies.
import { requireThat } from '../domain.mjs';
import { result, saveTeam } from './db.mjs';
import { storedMap } from './maps.mjs';

export function discordStore(db) {
  return {
    // Alle gekoppelde servers, met de verzonden berichten die de bot bijwerkt.
    links:()=>result(db.from('discord_guilds').select('guild_id,alliance_id,receipts,status')),
    // Werkruimte en abonnement hebben elk een eigen revisie; Stripe verhoogt alleen billing_rev.
    async revisions(ids) {
      if (!ids.length) return new Map();
      const rows=await result(db.from('alliances').select('id,revision,billing_rev').in('id',ids));
      return new Map(rows.map(r=>[r.id,r.revision+':'+r.billing_rev]));
    },
    load:id=>result(db.from('alliances').select('*').eq('id',id).maybeSingle()),
    save:team=>saveTeam(db,team),
    guild:allianceId=>result(db.from('discord_guilds').select('*').eq('alliance_id',allianceId).maybeSingle()),
    async link(guildId,allianceId) {
      const {error}=await db.from('discord_guilds').insert({guild_id:guildId,alliance_id:allianceId});
      if (error?.code==='23505') requireThat(false,'Deze alliantie of Discord-server is al gekoppeld. Wis eerst de oude koppeling in het dashboard.',409);
      if (error) await result(Promise.resolve({error}));
    },
    unlink:guildId=>result(db.from('discord_guilds').delete().eq('guild_id',guildId)),
    receipts:(guildId,receipts)=>result(db.from('discord_guilds').update({receipts}).eq('guild_id',guildId)),
    status:(guildId,patch)=>result(db.from('discord_guilds').update(patch).eq('guild_id',guildId)),
    heartbeat:(ids,at)=>ids.length?result(db.from('discord_guilds').update({seen_at:at}).in('guild_id',ids)):null,
    map:(host,offset)=>storedMap(db,host,offset),
    // Coalities van een alliantie: eerst alleen de revisies, de inhoud pas bij een wijziging.
    coalitionRevs:id=>result(db.from('coalitions').select('id,revision').contains('alliances',[id])),
    coalitions:id=>result(db.from('coalitions').select('id,revision,state').contains('alliances',[id]))
  };
}
