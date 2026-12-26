// Wie zich online aanmeldt heeft alleen een naam. Deze test volgt zo iemand tot volk en dorpen kloppen:
// vanzelf bij een zekere match, met één klik bij een vermoeden, of via een geplakte verzamelplaats.
// Daarna de koppelknop uit Discord, ook voor wie eerst nog moet inloggen, en de rondleiding Aan de slag.
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { serve } from '../web/serve.mjs';
import { createApi } from '../api/[action].js';
import { addPlayer, emptyState, put } from '../cloud/workspace.mjs';
import { dashboard, inviteInfo, joinTeam } from '../cloud/teams.mjs';
import { getWorld } from '../cloud/maps.mjs';
import { discordApi, hash } from '../cloud/discord.mjs';
import { fresh as discordFresh } from '../discord/respond.mjs';
import { gameDay, nameLinks } from '../public/insights.js';

const shots = process.env.SHOTS;
// [x, y, volk, dorp-id, dorp, speler-id, speler, alliantie-id, tag, inwoners, hoofddorp]
const villages = [
  [-31,15,1,1,'01 | Kust',501,'Wolfram',7,'LEG',812,1],[-30,15,1,2,'02 | Duin',501,'Wolfram',7,'LEG',344,0],
  [4,4,3,3,'Bos',502,'Selma',7,'LEG',500,1],[9,9,2,4,'Rots',503,'Tarik',9,'RAV',410,1],[0,0,5,5,'Natar',1,'Natars',0,'',900,0],
  [6,6,1,6,'Heuvel',504,'Vera',7,'LEG',700,1],[7,6,1,7,'Dal',504,'Vera',7,'LEG',120,0]
];
// De regels zonder browser: alleen dezelfde naam in dezelfde alliantie is zeker genoeg.
const person = (id,name,more={}) => ({id,name,approved:true,_v:1,...more});
const uids = (s,people) => nameLinks(villages,s,people).map(r=>[r.op.id,r.uid]);
assert.deepEqual(uids({tag:'leg'},[person('a','SELMA')]),[['a',502]]);
assert.deepEqual(uids({tag:'leg',aid:7},[person('a','Selma'),person('b','Tarik')]),[['a',502]]);
assert.deepEqual(uids({tag:'LEG'},[person('a','Tarik'),person('b','Natars')]),[]);
assert.deepEqual(uids({tag:'LEG'},[person('a','Selma',{uid:null})]),[],'een bewust losgemaakt lid blijft los');
assert.deepEqual(uids({tag:'LEG'},[person('a','Selma',{approved:false})]),[]);
assert.deepEqual(uids({tag:'LEG'},[person('a','Selma'),person('b','Iemand',{uid:502})]),[]);
assert.deepEqual(uids({tag:''},[person('a','Natars')]),[]);

const state = emptyState();
const lead = addPlayer(state,'owner','ROBIN',true);
put(state,'settings','alliance',{name:'Test',tag:'LEG',worldSpeed:1,tzOffset:0,checklist:{}});
const join = (user,name) => { const id = addPlayer(state,user,name); state.docs.members[id].data.approved = true; return id; };
const selma = join('selma','Selma'), tarik = join('tarik','Tarik'), nieuw = join('nieuw','Nieuweling'), vera = join('vera','Vera'), noor = join('noor','Noor');
const team = {id:'local',state,owner_id:'owner',world:'ts1.x1.europe.travian.com',revision:0,trial_until:new Date(Date.now()+86400000).toISOString(),invite_code:'AB12'.repeat(6)};
const world = {day:gameDay(Date.now(),0),source:team.world,villages,growth:{},fetchedAt:Date.now(),changes:[]};
const snapshot = gzipSync(JSON.stringify({world,history:{days:{}}})).toString('base64');
let table;
const db = {from(name){table=name;return this;},update(data){Object.assign(team,data);return this;},eq(){return this;},select(){return this;},
  maybeSingle:async()=>({data:table==='day_maps'?{snapshot}:{id:'local'}})};
// Voor de uitnodigingslink zoekt de server de alliantie op haar code.
const invited = {from(){ let hit = true, patch; return {
  select(){return this;}, update(p){patch=p;return this;}, eq(k,v){hit &&= team[k]===v;return this;},
  maybeSingle:async()=>{ if (hit && patch) Object.assign(team,patch); return {data:hit?team:null}; }
}; }};
const data = id => state.docs.members[id].data;
// Een gekoppelde Discord-server, met koppelknoppen die de bot al aan twee leden gaf.
const guild = '710000000000000001', key = n => String(n).repeat(32);
state.discord = {...discordFresh(),enabled:true,guildId:guild,lang:'nl'};
state.secret.discordJoin = Object.fromEntries([['1','Wolf'],['2','Beer <b>']].map(([n,name])=>[hash(key(n)),{uid:'74000000000000000'+n,name,until:Date.now()+900000}]));
const store = {save:async()=>{},guild:async()=>({guild_id:guild,seen_at:new Date().toISOString(),inventory:{guildName:'Legioen'},status:{}})};

const server = serve(createApi({env:{}}));
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
try {
  const errors = [];
  async function open(user,size={width:1280,height:880},hash='#overzicht',login=true,path='/app/?id=local') {
    const page = await (await browser.newContext({viewport:size})).newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('**/api/**',async route=>{
      const req = route.request(), url = new URL(req.url()), key = url.pathname.split('/').at(-1);
      if (key==='config') return route.fulfill({json:{url:'https://example.supabase.co',key:'sb_publishable_test',discord:true}});
      if (key==='teams') return route.fulfill({json:!state.auth[user]?[]:[{id:'local',name:'Test',tag:'LEG',world:team.world,active:true,trial:team.trial_until}]});
      if (key==='coalition') return route.fulfill({json:{ids:[],coalitions:[],team:team.id}});
      try {
        const body = req.method()==='POST' ? req.postDataJSON() : {};
        await route.fulfill({json:key==='invite' ? await inviteInfo(invited,url.searchParams.get('code')) : key==='join' ? await joinTeam(invited,user,body) : key==='world' ? await getWorld(db,team,user)
          : key==='discord' ? await discordApi(null,team,user,req.method()==='POST' ? body : null,{DISCORD_APP_ID:'700000000000000001'},{store}) : await dashboard(db,team,user,key,url.searchParams,body)});
      } catch (e) { await route.fulfill({status:e.status || 500,json:{error:e.message}}); }
    });
    await page.addInitScript(({id,login})=>{
      localStorage.setItem('allytact.lang','nl');
      if (!login && !localStorage.getItem('test.login')) return;
      localStorage.setItem('allytact.session',JSON.stringify({access_token:'example',refresh_token:'example',
        expires_at:Math.floor(Date.now()/1000)+3600,user:{id,email:'lid@example.com'}}));
    },{id:user,login});
    await page.goto(base+path+hash);
    if (!login) return page;
    await page.waitForSelector('#paste-btn:visible');
    return page;
  }
  const submit = page => page.click('#dlg-form button[type=submit]');
  const closed = page => page.waitForSelector('#dlg',{state:'hidden'});

  // De leider heet hier anders dan in Travian. Niemand anders op de kaart heet ROBIN, dus Allytact vraagt het.
  const page = await open('owner');
  await page.waitForSelector('#map-link-card');
  if (shots) await page.screenshot({path:shots+'/link-home.png'});
  assert.equal(data(selma).uid,502,'Selma is vanzelf gekoppeld');
  assert.equal(data(tarik).uid,undefined,'Tarik zit in een andere alliantie');
  assert.equal(data(lead).uid,undefined);
  await page.click('#map-link-card [data-act=map-link]');
  await page.fill('#ml-who','Onbekend');
  assert.match(await page.innerText('#ml-out'),/niet op de dagkaart/);
  assert.equal(await page.isVisible('#dlg-form button[type=submit]'),false);
  await page.fill('#ml-who','selma');
  assert.match(await page.innerText('#ml-out'),/al gekoppeld aan Selma/);
  await page.fill('#ml-who','(0|0)');
  assert.equal(await page.isVisible('#dlg-form button[type=submit]'),false,'een Natarendorp is van niemand');
  await page.keyboard.press('Escape');

  // Een geplakte verzamelplaats wijst zelf de speler aan. Daarna gaat het plakken verder.
  await page.click('#paste-btn');
  await page.fill('#pa-text',['Verzamelplaats','Troepen in dit dorp en bijbehorende oases. (1)','01 | Kust\tEigen troepen',
    '(−31|15)\tLegionair\tPraetoriaan\tImperiaan\tEquites Legati\tEquites Imperatoris\tEquites Caesaris\tRam\tVuurkatapult\tSenator\tKolonist\tHeld',
    'Eenheden\t16\t5'+'\t0'.repeat(8)+'\t1'].join('\n'));
  assert.match(await page.innerText('#pa-link'),/\(-31\|15\).*Wolfram/s);
  assert.equal(await page.isVisible('#dlg-form button[type=submit]'),false,'eerst koppelen, dan pas controleren');
  if (shots) await page.screenshot({path:shots+'/link-paste.png'});
  await page.click('#pa-link button');
  assert.match(await page.innerText('#ml-out'),/Wolfram.*Romeinen.*2 dorpen/s);
  if (shots) await page.screenshot({path:shots+'/link-pick.png'});
  await submit(page);
  await page.waitForSelector('#pa-text');
  assert.equal(data(lead).uid,501);
  assert.equal(await page.locator('#pa-link').count(),0);
  await submit(page);
  await page.waitForSelector('#import-result .note');
  assert.match(await page.innerText('#import-result'),/ROBIN.*16 Legionair/);
  await submit(page);
  await closed(page);
  const troops = Object.values(state.docs.troops)[0].data;
  assert.deepEqual([troops.x,troops.y,troops.u1,troops.u2,troops.hero],[-31,15,16,5,1]);
  await page.evaluate(()=>{location.hash='leden';});
  const row = name => page.locator('main tbody tr').filter({hasText:name});
  assert.match(await row('ROBIN').innerText(),/Romeinen/);
  assert.match((await row('ROBIN').innerText()).replace(/\D/g,''),/21156/,'twee dorpen en 1.156 inwoners');
  assert.equal(await page.locator('#map-link-card').count(),0);
  if (shots) await page.screenshot({path:shots+'/link-members.png'});
  // De leider kan ook een ander lid koppelen.
  await row('Nieuweling').locator('[data-act=map-link]').click();
  assert.match(await page.innerText('#dialog-title'),/Nieuweling/);
  await page.keyboard.press('Escape');

  // Dezelfde naam in een andere alliantie: één klik om het te bevestigen.
  const other = await open('tarik',{width:375,height:760});
  await other.waitForSelector('#map-link-card');
  assert.match(await other.innerText('#map-link-card'),/Ben jij Tarik\?.*\[RAV\].*Germanen.*1 dorp/s);
  if (shots) await other.screenshot({path:shots+'/link-tel.png'});
  await other.click('[data-act=map-link-me]');
  await other.waitForSelector('#map-link-card',{state:'detached'});
  assert.equal(data(tarik).uid,503);

  // Een nieuw account staat nog niet op de dagkaart. Dorp en volk kunnen dan met de hand.
  const fresh = await open('nieuw');
  await fresh.click('#map-link-card [data-act=map-link]');
  await fresh.fill('#ml-who','(20|-20)');
  assert.match(await fresh.innerText('#ml-out'),/nog geen dorp/);
  await fresh.selectOption('#ml-tribe','7');
  await fresh.fill('#ml-village','Steppe');
  await submit(fresh);
  await closed(fresh);
  assert.deepEqual(data(nieuw).villages,[{x:20,y:-20,name:'Steppe'}]);
  assert.equal(data(nieuw).tribe,7);
  assert.equal(await fresh.locator('#map-link-card').count(),0);
  // Een gewoon lid mag anderen niet koppelen.
  await fresh.evaluate(()=>{location.hash='leden';});
  await fresh.waitForSelector('main tbody tr');
  assert.equal(await fresh.locator('main tbody [data-act=map-link]').count(),1);
  // De koppelknop uit Discord. Eerst staat er om welk account het gaat; de sleutel verdwijnt uit de adresbalk.
  const links = () => Object.values(state.discord.links).map(l=>[l.name,l.memberId]);
  const wolf = await open('selma',{width:1280,height:880},'#discord='+key(1));
  await wolf.waitForSelector('#dlg-form [name=own]');
  assert.ok(!wolf.url().includes(key(1)));
  assert.match(await wolf.innerText('#dlg-form'),/Wolf op Discord hoort daarna bij je spelersprofiel Selma.*Legioen/s);
  if (shots) await wolf.screenshot({path:shots+'/link-discord.png'});
  await submit(wolf);
  assert.deepEqual(links(),[],'zonder vinkje gebeurt er niets');
  await wolf.check('#dlg-form [name=own]');
  await submit(wolf);
  await closed(wolf);
  assert.deepEqual(links(),[['Wolf',selma]]);
  await wolf.reload();
  await wolf.waitForSelector('#paste-btn:visible');
  assert.equal(await wolf.isVisible('#dlg'),false,'na het koppelen vraagt het dashboard niets meer');
  // Nog niet ingelogd: na het inloggen gaat het vanzelf verder.
  const beer = await open('tarik',{width:375,height:760},'#discord='+key(2),false);
  await beer.waitForURL('**/account/');
  await beer.waitForSelector('input[name=email]');
  await beer.evaluate(()=>localStorage.setItem('test.login','ja'));
  await beer.reload();
  await beer.waitForSelector('#dlg-form [name=own]');
  assert.match(await beer.innerText('#dlg-form'),/Beer <b>/,'een naam uit Discord is tekst, geen opmaak');
  if (shots) await beer.screenshot({path:shots+'/link-discord-tel.png'});
  await beer.check('#dlg-form [name=own]');
  await submit(beer);
  await closed(beer);
  assert.equal(links().length,2);

  // Aan de slag gaat vanzelf open wanneer iemand de website zonder pagina in het adres opent.
  const heading = (p,key) => p.locator('#start-'+key+' .start-head');
  const active = (p,key) => p.waitForSelector('#start-'+key+' .start-head[aria-expanded=true]');
  const small = await open('noor',{width:375,height:760},'');
  await active(small,'account');
  assert.ok(small.url().endsWith('#start'));
  assert.ok(await heading(small,'troops').isDisabled(),'zonder Travian-account kan de rest nog niet');
  if (shots) await small.screenshot({path:shots+'/start-tel.png',fullPage:true});
  await small.click('#start-account [data-act=map-link]');
  await small.fill('#ml-who','(30|-30)');
  await small.selectOption('#ml-tribe','3');
  await submit(small);
  await closed(small);
  await small.waitForSelector('#start-account .start-villages');
  await small.click('#start-account [data-act=start-next]');
  await active(small,'troops');
  assert.equal(data(noor).intro,1);
  // Later verdergaan: het overzicht wijst de weg terug, ook op een ander toestel.
  await small.click('.head a[href="#overzicht"]');
  assert.match(await small.innerText('#start-card'),/1 van 4 stappen klaar.*Je troepen/s);
  assert.equal(await small.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

  const tour = await open('vera',{width:1280,height:880},'');
  await active(tour,'account');
  await tour.waitForFunction(()=>/Heuvel.*Dal/s.test(document.querySelector('#start-account').innerText));
  assert.match(await tour.innerText('#start-account'),/Vera.*Romeinen.*2 dorpen/s);
  if (shots) await tour.screenshot({path:shots+'/start-account.png'});
  await tour.click('#start-account [data-act=start-next]');
  await active(tour,'troops');
  if (shots) await tour.screenshot({path:shots+'/start-troops.png'});
  await tour.click('#start-troops [data-act=paste-all]');
  await tour.fill('#pa-text',['Verzamelplaats','Troepen in dit dorp en bijbehorende oases. (1)','Heuvel\tEigen troepen',
    '(6|6)\tLegionair\tPraetoriaan\tImperiaan\tEquites Legati\tEquites Imperatoris\tEquites Caesaris\tRam\tVuurkatapult\tSenator\tKolonist\tHeld',
    'Eenheden\t10\t20'+'\t0'.repeat(9)].join('\n'));
  await submit(tour);
  await tour.waitForSelector('#import-result .note');
  await submit(tour);
  await closed(tour);
  await tour.waitForFunction(()=>/Nog niet: Dal/.test(document.querySelector('#start-troops').innerText));
  await tour.click('#start-troops [data-act=start-next]');
  await active(tour,'discord');
  await tour.waitForSelector('#start-discord [data-act=dc-code]');
  assert.match(await tour.innerText('#start-discord'),/\/alliantie koppel/);
  if (shots) await tour.screenshot({path:shots+'/start-discord.png'});
  await tour.click('#start-discord [data-act=dc-code]');
  await tour.waitForSelector('#dc-code');
  await tour.keyboard.press('Escape');
  // Zodra de koppeling in Discord gelukt is, ziet deze pagina dat vanzelf.
  state.discord.links['740000000000000009'] = {memberId:vera,name:'Vera op Discord',dm:false};
  await tour.waitForFunction(()=>/Vera op Discord is gekoppeld/.test(document.querySelector('#start-discord').innerText),null,{timeout:16000});
  await tour.click('#start-discord [data-act=start-next]');
  await active(tour,'how');
  assert.match(await tour.innerText('#start-how'),/Je wordt aangevallen.*Knoppen onder een bericht/s);
  if (shots) await tour.screenshot({path:shots+'/start-how.png',fullPage:true});
  await tour.click('#start-how [data-act=start-next]');
  await tour.waitForFunction(()=>location.hash==='#overzicht');
  assert.equal(data(vera).intro,4);
  assert.equal(await tour.locator('#start-card').count(),0);
  assert.equal(await tour.locator('#tabs [href="#start"]').count(),0,'wie klaar is, ziet de pagina niet meer in het menu');
  await tour.goto(base+'/app/?id=local');
  await tour.waitForSelector('#paste-btn:visible');
  assert.ok(!tour.url().endsWith('#start'),'daarna gaat ze niet meer vanzelf open');
  await tour.click('#me-btn');
  await tour.click('#menu >> text=Aan de slag');
  await active(tour,'how');
  assert.equal(await tour.locator('.start-steps li.done').count(),4);
  // De leider ziet wie nog bezig is. Een lid ziet dat niet.
  await page.reload();
  await page.waitForSelector('#start-team');
  assert.match(await page.innerText('#start-team'),/1 van 6 leden.*Noor/s);
  if (shots) await page.screenshot({path:shots+'/start-team.png'});
  await tour.evaluate(()=>{location.hash='leden';});
  await tour.waitForSelector('main tbody tr');
  assert.equal(await tour.locator('#start-team').count(),0);

  // De Discord-pagina toont beide commandolijsten.
  await page.evaluate(()=>{location.hash='discord';});
  await page.waitForFunction(()=>document.querySelectorAll('#main .dc-cmds').length===2);
  assert.match(await page.locator('#main .dc-cmds').last().innerText(),/nachtwacht/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if (shots) await page.screenshot({path:shots+'/discord-pagina.png',fullPage:true});

  // De uitnodigingslink: de leider kopieert hem met een bericht voor Travian.
  const code = team.invite_code, link = base+'/j/'+code;
  await page.goto(base+'/app/?id=local#leden');
  await page.reload();
  await page.click('main [data-act=invite]');
  assert.equal(await page.inputValue('#inv-link'),link);
  const letter = await page.inputValue('#inv-text');
  assert.ok(letter.includes('[url='+link+']Aanmelden bij Test[/url]') && letter.endsWith('\n'+link),letter);
  if (shots) await page.screenshot({path:shots+'/invite-dialog.png'});
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.fill('#inv-text',letter+'\nTot zo');
  await page.click('[data-act=invite-text]');
  await page.waitForFunction(()=>/Bericht gekopieerd/.test(document.body.innerText));
  assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r/g,''),letter+'\nTot zo','ook met eigen tekst erbij');
  await page.click('[data-act=invite-link]');
  await page.waitForFunction(()=>/Link gekopieerd/.test(document.body.innerText));
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),link);
  await page.keyboard.press('Escape');

  // Een nieuw lid opent de link op een telefoon. De naam staat al als beheerprofiel in de lijst.
  put(state,'members','kas1',{name:'Kasimir',role:'aanvalsleider',approved:true,managed:true,tribe:3,status:'actief',joined:1,lastSeen:1,by:lead,at:1,villages:[{x:40,y:41,name:'Weide'}]});
  const guest = await open('kas',{width:375,height:760},'',false,'/j/'+code.toLowerCase());
  await guest.waitForSelector('input[name=email]');
  assert.ok(guest.url().endsWith('/account/'),'de code verdwijnt uit de adresbalk');
  assert.match(await guest.innerText('.box'),/Word lid van Test \[LEG\].*Je leider heeft je uitgenodigd.*ts1\.x1\.europe/s);
  if (shots) await guest.screenshot({path:shots+'/invite-login.png'});
  await guest.evaluate(()=>localStorage.setItem('test.login','ja'));
  await guest.reload();
  await guest.waitForSelector('input[name=playerName]');
  assert.equal(await guest.locator('input[name=code]').count(),0,'de code hoeft niemand over te typen');
  if (shots) await guest.screenshot({path:shots+'/invite-name.png'});
  await guest.fill('input[name=playerName]','Kasimir');
  await guest.click('form button[type=submit]');
  await guest.waitForURL('**/app/?id=local**');
  await guest.waitForSelector('.gate');
  assert.equal(await guest.evaluate(()=>localStorage.getItem('allytact.invite')),null);
  await page.reload();
  await page.waitForSelector('[data-act=approve]');
  assert.match(await page.innerText('main'),/Krijgt het bestaande profiel met deze naam\. Rol: Aanvalsleider\./);
  if (shots) await page.screenshot({path:shots+'/invite-approve.png'});
  await page.click('[data-act=approve]');
  await page.waitForSelector('[data-act=approve]',{state:'detached'});
  assert.deepEqual(state.auth.kas,{memberId:'kas1'});
  assert.equal(data('kas1').managed,false);
  await guest.waitForSelector('#tabs a[href="#aanvallen"], #tabs a',{timeout:16000,state:'attached'});
  await guest.waitForFunction(()=>document.getElementById('me-name').textContent==='Kasimir',null,{timeout:16000});
  // Wie al lid is, gaat met dezelfde link meteen naar het dashboard. Een oude link zegt wat er mis is.
  await guest.goto(link);
  await guest.waitForURL('**/app/?id=local**');
  team.invite_code = 'CD34'.repeat(6);
  assert.deepEqual(errors,[]);
  const late = await open('laat',{width:1280,height:880},'',false,'/j/'+code);
  await late.waitForSelector('input[name=email]');
  assert.match(await late.innerText('.box'),/werkt niet meer.*Welkom terug|Welkom terug.*werkt niet meer/s);
  if (shots) await late.screenshot({path:shots+'/invite-old.png'});
  // De browser meldt zelf de verwachte 404 van de oude link.
  assert.match(errors.splice(0,1)[0] || '',/404/);

  assert.deepEqual(errors,[]);
  console.log('Koppelen: vanzelf bij dezelfde naam, met één klik, via een geplakte verzamelplaats, met de hand, met de knop uit Discord, via Aan de slag en via de uitnodigingslink geslaagd.');
} finally {
  await browser.close();
  server.close();
}
