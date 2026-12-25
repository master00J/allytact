// Antwoorden op commando's, knoppen en aanvullen. De lokale bot en de online bot gebruiken deze
// regels allebei; zij regelen zelf de opslag, de koppelcodes en de controle op server en rol.
import { randomBytes } from 'node:crypto';
import { applyOps,requireThat } from '../domain.mjs';
import { button,clean,message } from './cards.mjs';
import { execute,help,autocomplete } from './commands.mjs';
import { askForm,open,reopen,submit } from './forms.mjs';
import { ATTACK,FORM,isForm } from './window.mjs';
import { DO } from './plan.mjs';
import { say,botLang,BOT_LANGS,cmd } from './text.mjs';
import { BOT_LANGUAGES } from '../public/discord-options.js';

export const fresh=()=>({enabled:false,guildId:'',routes:{},links:{},receipts:{},minutes:10,digest:'08:00',roleId:'',pingRole:'',reminders:false,chat:false,allowRequests:false,pending:{}});
export const pinCode=()=>randomBytes(8).toString('hex').toUpperCase();
// own is de taal waarin de commando's op deze server staan.
export const denied=(lang='nl',own=lang)=>message(say(lang,'hq'),say(lang,'denied',{cmd:cmd(own,'koppel')}),[],0xa84335);
// Antwoorden volgen de Discord-taal van het lid, anders de taal van de alliantie.
// Op een gekoppelde server spreekt de bot de taal die de leider koos, net als de commando's. Een lid kan voor zichzelf een
// andere taal kiezen (speaks). Zonder koppeling telt de Discord-taal van wie iets vraagt.
export const speaks=(c,uid)=>c.links?.[uid]?.speaks || c.lang || 'nl';
export const replyLang=(e,c)=>c?speaks(c,e.userId):botLang(e.locale) || 'en';
const TONGUE='ah:taal:';
// De knoppen op de vaste kaarten doen hetzelfde als een commando.
const DOES={[DO.link]:{cmd:'koppel'},[DO.warn]:{cmd:'meldingen',args:{keuze:'aan'}},[DO.help]:{cmd:'help'}};
// Zonder opties opent /alliantie oproep het venster om de verzamelplaats te plakken.
export const pastes=e=>e.cmd==='oproep' && !Object.values(e.args || {}).some(x=>x!=null);
// Een keuzelijst voor de eigen taal, onder de hulp en direct na het koppelen. where zegt welk antwoord erboven staat.
function withTongue(reply,lang,where) {
  reply.components.push({type:1,components:[{type:3,custom_id:TONGUE+where,placeholder:say(lang,'tongue'),
    options:Object.entries(BOT_LANGUAGES).map(([value,label])=>({label,value,default:value===lang}))}]});
  return reply;
}
export const canUse=(c,e,snowflake)=>e.guildId===c.guildId && snowflake(e.userId) && (!c.roleId || !!e.roles?.includes(c.roleId));

// ctx: db (werkruimte), c (Discord-instellingen), v (weergave in de antwoordtaal), now (ms),
// codes (Map-achtig: get en delete), limited (Map met pogingen per Discord-account),
// once(id) (false als deze interactie al verwerkt is), save() na een kleine wijziging,
// receipts (bewijzen van verstuurde berichten; zonder dit tellen die in c),
// changed(who,what,label) na een gelogde wijziging en wrote() na nieuwe alliantiegegevens. join({uid,name}) geeft,
// alleen online, een persoonlijke link naar het dashboard om het Discord-account te koppelen, of niets.
// e.instant: de knop vraagt om een venster en Discord wacht op antwoord. null betekent: vraag het straks gewoon opnieuw.
// translate is waar als leden berichten kunnen laten vertalen.
export function respond(e,ctx) {
  const {db,c,v,now}=ctx,lang=v.lang,L=v.L,uid=e.userId,link=c.links[uid];
  const m=link && v.get('members',link.memberId);
  const me=m?.approved?{id:link.memberId,...m}:null;
  if (e.autocomplete) return me?autocomplete(v,me,e.cmd,e.autocomplete.field,e.autocomplete.input):[];
  const pressed=Object.hasOwn(DOES,e.key || '');
  if (pressed) e={...e,key:undefined,...DOES[e.key]};
  else if (pastes(e)) e={...e,cmd:undefined,key:ATTACK};
  const own=c.lang || 'nl',asking=e.key===FORM+'ask';
  const greet=x=>message(x.L('linked',{name:clean(v.get('members',c.links[uid].memberId).name)}),x.L('linkedP',{overview:x.run('overzicht'),dm:x.run('meldingen')}),
    c.links[uid].dm?[]:[button(x.L('start.warn'),DO.warn,1)]);
  if (e.cmd==='help') return me?withTongue(help(lang,ctx.translate,own),lang,'help'):help(lang,ctx.translate,own);
  if (me && e.key?.startsWith(TONGUE)) {
    const next=e.values?.[0];
    requireThat(BOT_LANGS.includes(next),'Kies een taal voor de bot.');
    // Dezelfde taal als de server is geen eigen keuze: die verandert dan mee als de leider een andere kiest.
    if (next===own) delete link.speaks; else link.speaks=next;
    ctx.save();
    return withTongue(e.key===TONGUE+'help'?help(next,ctx.translate,own):greet(v.as(next)),next,e.key.slice(TONGUE.length));
  }
  // Nog geen koppeling: met de knop open je het dashboard, waar je bevestigt wie je bent.
  const offer=()=>{
    const url=ctx.join?.({uid,name:clean(e.name,60)});
    const ask=c.allowRequests?[button(L('f.ask'),FORM+'ask')]:[];
    if (!url) return {...denied(lang,own),components:message('','',ask).components};
    return message(L('f.linkTitle'),L('f.linkP',{n:15})+(ask.length?'\n\n'+L('f.askP'):''),[{type:2,style:5,label:L('f.linkBtn'),url},...ask]);
  };
  if (isForm(e.key) && !e.fields) {
    if (asking) return me?message(L('hq'),L('f.already',{name:clean(me.name,40)})):askForm(v);
    if (me) {
      const window=open(v,me,e.key);
      return e.instant || !window.modal?window:reopen(v,e.key);
    }
    if (e.instant) return null;
  }
  if (!ctx.once(e.id)) return message(L('hq'),L('handled'));
  if (asking) e={...e,key:undefined,cmd:'koppel',args:{spelernaam:e.fields?.name}};
  if (pressed && e.cmd==='koppel') return me?withTongue(greet(v),lang,'welkom'):offer();
  if (e.cmd==='koppel') {
    const recent=(ctx.limited.get(uid) || []).filter(t=>now-t<600000);
    requireThat(recent.length<6,'Te veel pogingen. Wacht tien minuten.');
    ctx.limited.set(uid,[...recent,now]);
    requireThat(!link,'Je bent al gekoppeld. Ontkoppel eerst je huidige account.');
    const pin=String(e.args?.code || '').trim().toUpperCase();
    const player=String(e.args?.spelernaam || '').trim();
    if (!pin && !player && ctx.join) return offer();
    if (!pin) {
      requireThat(c.allowRequests,'Vraag de leider om een persoonlijke Discord-code.');
      requireThat(player.length>=2 && player.length<=40,'Vul je spelernaam in om een koppeling aan te vragen.');
      c.pending ||= {};
      requireThat(c.pending[uid] || Object.keys(c.pending).length<120,'Er zijn te veel aanvragen. Neem contact op met de leider.');
      c.pending[uid]={id:pinCode(),name:clean(e.name,60),player,at:now,until:now+7*86400000};
      ctx.changed('Discord','koppeling aangevraagd',player);
      return message(L('reqTitle'),L('reqP',{cmd:v.run('overzicht')}));
    }
    requireThat(!player,'Gebruik een code of een spelernaam, niet beide.');
    const request=ctx.codes.get(pin);
    const target=request && v.get('members',request.memberId);
    requireThat(target?.approved && request.until>now && !Object.values(c.links).some(l=>l.memberId===request.memberId),'Deze Discord-code is ongeldig of verlopen.');
    ctx.codes.delete(pin);ctx.limited.delete(uid);
    if (c.pending) delete c.pending[uid];
    c.links[uid]={memberId:request.memberId,name:clean(e.name,60),at:now,dm:0};
    ctx.changed(target.name,'Discord gekoppeld',target.name);
    return withTongue(greet(v),lang,'welkom');
  }
  if (!me) return offer();
  if (e.cmd==='ontkoppel') {
    delete c.links[uid];
    ctx.changed(me.name,'Discord ontkoppeld',me.name);
    return message(L('hq'),L('unlinked'));
  }
  if (e.cmd==='meldingen') {
    // Wie ze al aan had, houdt het oude moment. Anders zou een oproep van net daarvoor niet meer tellen.
    const was=link.dm;
    link.dm=e.args?.keuze==='aan'?was || now:0;
    if (!was!==!link.dm || link.warning) {
      delete link.warning;
      ctx.changed(me.name,'privéberichten '+(link.dm?'aan':'uit'),me.name);
    }
    return message(L('hq'),L(link.dm?'dmOn':'dmOff'));
  }
  const write=ops=>{
    const last=db.activity?.[0],{results}=applyOps(db,me,ops);
    // Markeer de bron, zonder het Discord-token, de code of de opdracht te loggen.
    for (const a of db.activity) { if (a===last) break;a.who+=' · Discord'; }
    ctx.wrote();
    const all=results.map(({id},i)=>{const row=db.docs[ops[i].col]?.[id];return {id,v:row?.v,data:row?.data};});
    return {...all[0],all};
  };
  if (isForm(e.key)) return submit(v,me,e.key,e.fields,write,{...c,receipts:ctx.receipts || c.receipts});
  return execute({v,me,chat:c.chat,cmd:e.cmd,args:e.args,key:e.key,write});
}
