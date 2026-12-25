// Wie zich online aanmeldt heeft alleen een naam. Deze test volgt zo iemand tot volk en dorpen kloppen:
// vanzelf bij een zekere match, met één klik bij een vermoeden, of via een geplakte verzamelplaats.
// Daarna de koppelknop uit Discord, ook voor wie eerst nog moet inloggen.
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { serve } from '../web/serve.mjs';
import { createApi } from '../api/[action].js';
import { addPlayer, emptyState, put } from '../cloud/workspace.mjs';
import { dashboard } from '../cloud/teams.mjs';
import { getWorld } from '../cloud/maps.mjs';
import { discordApi, hash } from '../cloud/discord.mjs';
import { fresh as discordFresh } from '../discord/respond.mjs';
import { gameDay, nameLinks } from '../public/insights.js';

const shots = process.env.SHOTS;
// [x, y, volk, dorp-id, dorp, speler-id, speler, alliantie-id, tag, inwoners, hoofddorp]
const villages = [
  [-31,15,1,1,'01 | Kust',501,'Wolfram',7,'LEG',812,1],[-30,15,1,2,'02 | Duin',501,'Wolfram',7,'LEG',344,0],
  [4,4,3,3,'Bos',502,'Selma',7,'LEG',500,1],[9,9,2,4,'Rots',503,'Tarik',9,'RAV',410,1],[0,0,5,5,'Natar',1,'Natars',0,'',900,0]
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
const selma = join('selma','Selma'), tarik = join('tarik','Tarik'), nieuw = join('nieuw','Nieuweling');
const team = {id:'local',state,owner_id:'owner',world:'ts1.x1.europe.travian.com',revision:0,trial_until:new Date(Date.now()+86400000).toISOString()};
const world = {day:gameDay(Date.now(),0),source:team.world,villages,growth:{},fetchedAt:Date.now(),changes:[]};
const snapshot = gzipSync(JSON.stringify({world,history:{days:{}}})).toString('base64');
let table;
const db = {from(name){table=name;return this;},update(data){Object.assign(team,data);return this;},eq(){return this;},select(){return this;},
  maybeSingle:async()=>({data:table==='day_maps'?{snapshot}:{id:'local'}})};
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
  async function open(user,size={width:1280,height:880},hash='#overzicht',login=true) {
    const page = await (await browser.newContext({viewport:size})).newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('**/api/**',async route=>{
      const req = route.request(), url = new URL(req.url()), key = url.pathname.split('/').at(-1);
      if (key==='config') return route.fulfill({json:{url:'https://example.supabase.co',key:'sb_publishable_test',discord:true}});
      if (key==='teams') return route.fulfill({json:[{id:'local',name:'Test',tag:'LEG',world:team.world,active:true,trial:team.trial_until}]});
      if (key==='coalition') return route.fulfill({json:{ids:[],coalitions:[],team:team.id}});
      try {
        const body = req.method()==='POST' ? req.postDataJSON() : {};
        await route.fulfill({json:key==='world' ? await getWorld(db,team,user)
          : key==='discord' ? await discordApi(null,team,user,req.method()==='POST' ? body : null,{DISCORD_APP_ID:'700000000000000001'},{store}) : await dashboard(db,team,user,key,url.searchParams,body)});
      } catch (e) { await route.fulfill({status:e.status || 500,json:{error:e.message}}); }
    });
    await page.addInitScript(({id,login})=>{
      localStorage.setItem('allytact.lang','nl');
      if (!login && !localStorage.getItem('test.login')) return;
      localStorage.setItem('allytact.session',JSON.stringify({access_token:'example',refresh_token:'example',
        expires_at:Math.floor(Date.now()/1000)+3600,user:{id,email:'lid@example.com'}}));
    },{id:user,login});
    await page.goto(base+'/app/?id=local'+hash);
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
  assert.deepEqual(errors,[]);
  console.log('Koppelen: vanzelf bij dezelfde naam, met één klik, via een geplakte verzamelplaats, met de hand en met de knop uit Discord geslaagd.');
} finally {
  await browser.close();
  server.close();
}
