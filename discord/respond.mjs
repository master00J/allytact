// Antwoorden op commando's, knoppen en aanvullen. De lokale bot en de online bot gebruiken deze
// regels allebei; zij regelen zelf de opslag, de koppelcodes en de controle op server en rol.
import { randomBytes } from 'node:crypto';
import { applyOps,requireThat } from '../domain.mjs';
import { clean,message } from './cards.mjs';
import { execute,help,autocomplete } from './commands.mjs';
import { say,botLang,cmd } from './text.mjs';

export const fresh=()=>({enabled:false,guildId:'',routes:{},links:{},receipts:{},minutes:10,digest:'08:00',roleId:'',pingRole:'',reminders:false,chat:false,allowRequests:false,pending:{}});
export const pinCode=()=>randomBytes(8).toString('hex').toUpperCase();
export const denied=(lang='nl')=>message(say(lang,'hq'),say(lang,'denied',{cmd:cmd(lang,'koppel')}),[],0xa84335);
// Antwoorden volgen de Discord-taal van het lid, anders de taal van de alliantie.
export const replyLang=(e,c)=>botLang(e.locale) || (c?c.lang || 'nl':'en');
export const canUse=(c,e,snowflake)=>e.guildId===c.guildId && snowflake(e.userId) && (!c.roleId || !!e.roles?.includes(c.roleId));

// ctx: db (werkruimte), c (Discord-instellingen), v (weergave in de antwoordtaal), now (ms),
// codes (Map-achtig: get en delete), limited (Map met pogingen per Discord-account),
// once(id) (false als deze interactie al verwerkt is), save() na een kleine wijziging,
// changed(who,what,label) na een gelogde wijziging en wrote() na nieuwe alliantiegegevens.
// translate is waar als leden berichten kunnen laten vertalen.
export function respond(e,ctx) {
  const {db,c,v,now}=ctx,lang=v.lang,L=v.L,uid=e.userId,link=c.links[uid];
  // Privéberichten gebruiken de laatst bekende Discord-taal van het lid.
  if (link && botLang(e.locale) && link.lang!==botLang(e.locale)) { link.lang=botLang(e.locale);ctx.save(); }
  const m=link && v.get('members',link.memberId);
  const me=m?.approved?{id:link.memberId,...m}:null;
  if (e.autocomplete) return me?autocomplete(v,me,e.cmd,e.autocomplete.field,e.autocomplete.input):[];
  if (e.cmd==='help') return help(lang,ctx.translate);
  if (!ctx.once(e.id)) return message(L('hq'),L('handled'));
  if (e.cmd==='koppel') {
    const recent=(ctx.limited.get(uid) || []).filter(t=>now-t<600000);
    requireThat(recent.length<6,'Te veel pogingen. Wacht tien minuten.');
    ctx.limited.set(uid,[...recent,now]);
    requireThat(!link,'Je bent al gekoppeld. Ontkoppel eerst je huidige account.');
    const pin=String(e.args?.code || '').trim().toUpperCase();
    const player=String(e.args?.spelernaam || '').trim();
    if (!pin) {
      requireThat(c.allowRequests,'Vraag de leider om een persoonlijke Discord-code.');
      requireThat(player.length>=2 && player.length<=40,'Vul je spelernaam in om een koppeling aan te vragen.');
      c.pending ||= {};
      requireThat(c.pending[uid] || Object.keys(c.pending).length<120,'Er zijn te veel aanvragen. Neem contact op met de leider.');
      c.pending[uid]={id:pinCode(),name:clean(e.name,60),player,at:now,until:now+7*86400000};
      ctx.changed('Discord','koppeling aangevraagd',player);
      return message(L('reqTitle'),L('reqP',{cmd:cmd(lang,'overzicht')}));
    }
    requireThat(!player,'Gebruik een code of een spelernaam, niet beide.');
    const request=ctx.codes.get(pin);
    const target=request && v.get('members',request.memberId);
    requireThat(target?.approved && request.until>now && !Object.values(c.links).some(l=>l.memberId===request.memberId),'Deze Discord-code is ongeldig of verlopen.');
    ctx.codes.delete(pin);ctx.limited.delete(uid);
    if (c.pending) delete c.pending[uid];
    c.links[uid]={memberId:request.memberId,name:clean(e.name,60),at:now,dm:0,...(botLang(e.locale)?{lang:botLang(e.locale)}:{})};
    ctx.changed(target.name,'Discord gekoppeld',target.name);
    return message(L('linked',{name:clean(target.name)}),L('linkedP',{overview:cmd(lang,'overzicht'),dm:cmd(lang,'meldingen')}));
  }
  if (!me) return denied(lang);
  if (e.cmd==='ontkoppel') {
    delete c.links[uid];
    ctx.changed(me.name,'Discord ontkoppeld',me.name);
    return message(L('hq'),L('unlinked'));
  }
  if (e.cmd==='meldingen') {
    link.dm=e.args?.keuze==='aan'?now:0;
    delete link.warning;
    ctx.changed(me.name,'privéberichten '+(link.dm?'aan':'uit'),me.name);
    return message(L('hq'),L(link.dm?'dmOn':'dmOff'));
  }
  return execute({v,me,chat:c.chat,cmd:e.cmd,args:e.args,key:e.key,write:ops=>{
    applyOps(db,me,ops);
    // Markeer de bron, zonder het Discord-token, de code of de opdracht te loggen.
    db.activity[0].who=me.name+' · Discord';
    ctx.wrote();
  }});
}
