import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../web/serve.mjs';
import { createApi } from '../api/[action].js';
import { addPlayer, emptyState, put } from '../cloud/workspace.mjs';
import { dashboard } from '../cloud/teams.mjs';
import { discordApi } from '../cloud/discord.mjs';
import { fresh } from '../discord/respond.mjs';

const server = serve(createApi({env:{}}));
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
try {
  const page = await browser.newPage({viewport:{width:1280,height:880}});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(()=>localStorage.setItem('allytact.lang','nl'));
  const visit = async view => {
    await page.evaluate(v=>{ location.hash=v; },view);
    await page.waitForSelector(`#tabs [href="#${view.split('/')[0]}"][aria-current]`,{state:'attached'});
    assert.deepEqual(errors,[]);
  };
  const action = async (act,extra='') => page.locator(`[data-act="${act}"]${extra}`).first().click();
  const submit = async () => {
    await page.click('#dlg-form button[type=submit]');
    await page.waitForSelector('#dlg',{state:'hidden'});
  };
  const change = async (id,name) => {
    await page.selectOption('#demo-role',id);
    await page.waitForFunction(n=>document.querySelector('#me-name')?.textContent===n,name);
  };
  await page.goto(base+'/demo/#farmlijsten');
  await page.waitForSelector('#farm-summary');
  await page.click('#farm-tab-hours');
  assert.ok(await page.locator('main tbody tr').count() > 0);
  await action('farm-new');
  await page.fill('#farm-name','Farms Alpha');
  await page.fill('#farm-text','18|-6 800 1000 0 2025-10-05 08:20 win\n4|0');
  await submit();
  assert.match(await page.innerText('main'),/Farms Alpha/);
  await action('hq-csv');
  const [file] = await Promise.all([page.waitForEvent('download'),submit()]);
  assert.match(file.suggestedFilename(),/^allytact-farms-.*\.csv$/);
  await visit('aanvallen');
  await action('ts-advice');
  await page.selectOption('#ts-max','10');
  assert.match(await page.innerText('#ts-result'),/Dageraad/);
  await page.keyboard.press('Escape');
  await action('op-repeat');
  assert.equal(await page.inputValue('#f-kind'),'mix');
  assert.equal(await page.inputValue('#f-landing'),'');
  await page.keyboard.press('Escape');
  await visit('aanvallen/artefacten');
  await action('art-paste');
  await page.fill('#f-text','A (70|10)\nB (80|10)\nA (70|10)');
  await page.selectOption('#art-size','uniek');
  await submit();
  await page.selectOption('#art-filter','open');
  assert.equal(await page.locator('[data-act=art-edit]').count(),3);
  await visit('farmlijsten');
  await action('farm-find');
  await page.waitForFunction(()=>location.hash==='#aanvallen/doelwitten');
  await page.selectOption('[data-chg=farm-search][data-k=farm]','out');
  await page.waitForSelector('[data-act=farm-target]');
  const first = await page.locator('[data-act=farm-hide]').first().getAttribute('data-key');
  await action('farm-hide');
  await submit();
  assert.equal(await page.locator(`[data-act=farm-hide][data-key="${first}"]`).count(),0);
  await action('farm-restore');
  await submit();
  await page.waitForSelector(`[data-act=farm-hide][data-key="${first}"]`);
  await visit('aanvallen/inlichtingen');
  await action('th-move','[data-id=verkenning]');
  await page.fill('#th-new-folder','West');
  await submit();
  await page.selectOption('#th-filter-folder',':West');
  assert.equal(await page.locator('.intel tbody tr').count(),1);
  await action('th-clear');
  await action('intel-new');
  await page.fill('#f-txy','18|-6');
  await page.fill('#f-note','Voor Aurelia');
  await page.check('#dlg [name=personal]');
  await submit();
  await page.waitForSelector('[data-act=intel-share]');
  await visit('verdediging');
  await action('th-focus');
  assert.match(await page.innerText('#th-call-alarm'),/Raven/);
  await action('th-hero','[data-player=Raven]');
  await page.fill('#th-xp','34800');
  await submit();
  await page.waitForSelector('#th-call-alarm[open]');
  assert.match((await page.innerText('#th-call-alarm')).replace(/\D/g,''),/34800/);
  await visit('grondstoffen');
  await action('prov-try');
  await page.fill('#pv-extra','5400');
  assert.equal(await page.locator('#pv-test .calc').count(),2);
  await page.keyboard.press('Escape');
  await action('prov-new','[data-col=supply][data-id=artefact]');
  await page.fill('#pv-stock','9400');
  await page.fill('#pv-incoming',new Date(Date.now()+3600000).toISOString().slice(11,19)+' 1500 ; Luna');
  await submit();
  await page.click('[data-key=prov-supply-artefact] summary');
  assert.match(await page.innerText('[data-key=prov-supply-artefact]'),/Luna/);
  await visit('aanvallen/groepsplannen');
  await action('plan-new');
  await page.fill('#plan-name','Noordgroep');
  await page.fill('#plan-pos','19|5');
  await page.fill('#plan-time',new Date(Date.now()+12*3600000).toISOString().slice(0,19));
  await page.check('[name=players][value=luna]');
  await submit();
  await change('luna','Luna');
  const plan = page.locator('article').filter({hasText:'Noordgroep'});
  await plan.locator('[data-act=plan-trip]').click();
  await page.click('details.rules summary');
  await page.fill('#f-exact','00:30:00');
  await submit();
  assert.match(await plan.innerText(),/0:30:00/);
  await visit('agenda');
  assert.match(await page.innerText('main'),/Noordgroep/);
  await visit('aanvallen/groepsplannen');
  await change('finn','Fenna');
  assert.doesNotMatch(await page.innerText('main'),/Noordgroep/);
  await visit('aanvallen/inlichtingen');
  assert.match(await page.innerText('.intel'),/Raven/);
  assert.doesNotMatch(await page.innerText('main'),/Voor Aurelia/);
  await visit('farmlijsten');
  assert.doesNotMatch(await page.innerText('main'),/Farms Alpha/);
  await visit('leden/deelname');
  assert.ok(await page.locator('#perf-rows tr').count());
  assert.equal(await page.locator('#perf-tab-army').count(),0);
  // Sitters: aanvragen, overnemen, instellen en afhaken, met de juiste knoppen per lid.
  const snap = name => process.env.SHOTS ? page.screenshot({path:process.env.SHOTS+'/'+name+'.png',fullPage:true}) : null;
  await visit('leden/sitters');
  await snap('sitters-page');
  assert.equal(await page.locator('article.call').count(),2);
  await action('sit-new');
  assert.match(await page.innerText('#f-span'),/2 dagen/);
  const inDays = n => new Date(Date.now()+n*86400000).toISOString().slice(0,16);
  await page.fill('#f-start',inDays(1));
  await page.fill('#f-end',inDays(6));
  assert.match(await page.innerText('#f-span'),/5 dagen/);
  await page.check('[name=do-crop]');
  await page.fill('#f-note','Eerst <b>Thebe</b>');
  await snap('sitters-form');
  await submit();
  const mine = page.locator('article.call').filter({hasText:'Eerst <b>Thebe</b>'});
  assert.match(await mine.innerText(),/Fenna[^]*5 dagen[^]*Nog geen sitter[^]*Graan op peil/);
  assert.deepEqual([await mine.locator('[data-act=sit-take]').count(),await page.locator('[data-act=sit-new]').count()],[0,0],'je eigen aanvraag neem je niet over');
  await change('luna','Luna');
  await mine.locator('[data-act=sit-take]').click();
  await mine.locator('[data-act=sit-drop]').waitFor();
  assert.match(await mine.innerText(),/Luna neemt het over[^]*Fenna moet je nog instellen/);
  assert.equal(await mine.locator('[data-act=sit-close], [data-act=sit-edit]').count(),0);
  await change('finn','Fenna');
  await visit('overzicht');
  assert.match(await page.textContent('.queue'),/Stel Luna in als je sitter/);
  await visit('leden/sitters');
  assert.match(await mine.innerText(),/Voeg Luna toe in Travian: Voorkeuren → Sitter/);
  await snap('sitters-step');
  await mine.locator('[data-act=sit-set]').click();
  await mine.getByText('Luna is ingesteld als sitter').waitFor();
  await mine.locator('[data-act=sit-close]').click();
  await page.locator('[data-key=sit-past]').waitFor();
  // Nieuwe dorpen: Fenna claimt een plek en meldt de kolonisten, Luna ziet dat en kan er niet overheen.
  await visit('kaart/dorpen');
  const spots = page.locator('.claims tbody tr'), free = '62|-5';
  assert.equal(await spots.count(),5);
  await action('settle-new');
  await page.fill('#f-xy','18|-6');
  assert.match(await page.innerText('#f-spot'),/al een dorp: Raven/);
  await page.fill('#f-xy','('+free+')');
  assert.match(await page.innerText('#f-spot'),/velden van je/);
  await page.selectOption('#f-type','9c');
  await page.fill('#f-note','Oase <b>50%</b>');
  await submit();
  const spot = spots.filter({hasText:'Oase <b>50%</b>'});
  assert.match(await spot.innerText(),/9-graan[^]*Jij[^]*Geclaimd[^]*tot /);
  await spot.locator('[data-act=settle-go]').click();
  assert.match(await page.innerText('#f-trip'),/looptijd van kolonisten: \d+:\d\d:\d\d/);
  assert.ok(await page.inputValue('#f-eta'));
  await submit();
  await spot.getByText('Kolonisten onderweg').waitFor();
  await snap('claims-page');
  await change('luna','Luna');
  assert.match(await spot.innerText(),/Fenna[^]*Kolonisten onderweg/);
  assert.equal(await spot.locator('button').count(),0,'de plek van een ander');
  await action('settle-new');
  await page.fill('#f-xy',free);
  assert.match(await page.innerText('#f-spot'),/Fenna heeft deze plek al geclaimd/);
  await page.click('#dlg-form button[type=submit]');
  await page.locator('#f-err:not([hidden])').waitFor();
  await page.click('.dh [data-close]');
  await spots.filter({hasText:'Vrij te nemen'}).locator('[data-act=settle-take]').click();
  await page.waitForFunction(()=>document.querySelectorAll('.claims tr.own').length===2);
  await change('lea','Aurelia');
  await visit('leden/deelname');
  await page.click('#perf-tab-army');
  assert.ok(await page.locator('#perf-rows tr').count());
  // Portretten zijn gedeelde afbeeldingen; lange troepenlijsten blijven zo snel.
  await visit('troepen');
  assert.match(await page.locator('.unit-chip .unit-art').first().evaluate(el=>getComputedStyle(el).backgroundImage),/^url\("data:image\/svg\+xml/);
  assert.equal(await page.locator('main .unit-art use').count(),0);
  for (const width of [1280,390,320]) {
    await page.setViewportSize({width,height:850});
    for (const view of ['farmlijsten','aanvallen','aanvallen/inlichtingen','aanvallen/doelwitten','aanvallen/artefacten','aanvallen/groepsplannen','verdediging','troepen','grondstoffen','leden','leden/sitters','leden/deelname','leden/werving','wereld','wereld/dagrapport','wereld/veroveringen','wereld/allianties','wereld/volglijst']) {
      await visit(view);
      assert.doesNotMatch(await page.innerText('main'),/\b(?:farm|th|prov|perf|plan|nav|labels|intel|tools|form|common|sit)\.\w+|\{[a-zA-Z]+\}|NaN|undefined/);
      const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(overflow <= 1,`${view} at ${width}px: ${overflow}px overflow`);
      const cells = await page.evaluate(()=>[...document.querySelectorAll('.stack td')].filter(c=>c.offsetParent && c.scrollWidth>c.clientWidth+1).map(c=>c.dataset.l+': '+c.textContent.trim().slice(0,40)));
      if (width<=600) assert.deepEqual(cells,[],`${view} at ${width}px: cell content does not fit`);
    }
  }
  // De publieke demo heeft geen accounts. Test de echte cloudweergave en
  // dashboard-handler met een tijdelijke alliantie en een lokale database-adapter.
  const state = emptyState();
  addPlayer(state,'owner','Aurelia',true);
  put(state,'settings','alliance',{name:'Test',tag:'LEG',worldSpeed:1,tzOffset:0,checklist:{}});
  const team = {id:'local',state,owner_id:'owner',revision:0,trial_until:new Date(Date.now()+86400000).toISOString()};
  const db = {from:()=>({update(data){Object.assign(team,data);return this;},eq(){return this;},
    select(){return this;},maybeSingle:()=>({data:{id:'local'}})})};
  // Een gekoppelde Discord-server met een bot die berichten kan vertalen.
  const guild = {guild_id:'710000000000000001',alliance_id:'local',seen_at:new Date().toISOString(),status:{botName:'Allytact',translate:true},
    inventory:{guildName:'Testserver',canCreate:true,roles:[],channels:[{id:'720000000000000001',name:'verdediging',category:'Allytact',public:false}]}};
  state.discord = {...fresh(),enabled:true,guildId:guild.guild_id,lang:'nl',routes:{defense:{channel:'720000000000000001',since:1}}};
  await page.setViewportSize({width:1280,height:850});
  await page.route('**/api/**',async route=>{
    const req = route.request(), url = new URL(req.url()), key = url.pathname.split('/').at(-1);
    if (key==='config') return route.fulfill({json:{url:'https://example.supabase.co',key:'sb_publishable_test',discord:true}});
    if (key==='discord') return route.fulfill({json:await discordApi(null,team,'owner',req.method()==='POST' ? req.postDataJSON() : null,{DISCORD_APP_ID:'700000000000000001'},
      {store:{guild:async()=>guild,save:async()=>{}}})});
    if (key==='world') return route.fulfill({json:{villages:[],growth:{},fetchedAt:Date.now()}});
    if (key==='coalition') return route.fulfill({json:{ids:[],coalitions:[],team:team.id}});
    const response = await dashboard(db,team,'owner',key,url.searchParams,req.method()==='POST' ? req.postDataJSON() : {});
    await route.fulfill({json:response});
  });
  await page.evaluate(()=>localStorage.setItem('allytact.session',JSON.stringify({
    access_token:'example',refresh_token:'example',expires_at:Math.floor(Date.now()/1000)+3600,
    user:{id:'owner',email:'owner@example.com'}
  })));
  await page.goto(base+'/app/?id=local#leden');
  await page.click('#me-btn');
  await page.locator('#menu button').filter({hasText:'Medespelers'}).click();
  await page.fill('#dual-label','West');
  await page.click('#dlg-form button[type=submit]');
  await page.waitForSelector('#dual-code');
  assert.match(await page.inputValue('#dual-code'),/^local\.[A-F0-9]{24}$/);
  await action('dual-revoke');
  await page.click('dialog[open] [value=yes]');
  await page.waitForSelector('#dual-code',{state:'detached'});
  assert.deepEqual(state.secret.duals,{});
  // De taal van de bot en het vertalen van berichten in de online versie.
  await page.keyboard.press('Escape');
  await page.waitForSelector('#dlg',{state:'hidden'});
  await visit('discord');
  const how = page.locator('main').getByText('Een bericht in een andere taal?');
  await how.waitFor();
  await action('dc-lang');
  await page.selectOption('#dc-lang','el');
  await submit();
  assert.equal(state.discord.lang,'el');
  assert.deepEqual(state.discord.outbox.map(i=>i.action),['names']);
  await action('dc-routes');
  assert.ok(await page.isChecked('[name=translate]'));
  assert.equal(await page.inputValue('#dc-lang'),'el');
  // Namen en volksrollen: standaard aan, met een link zolang de bot de rechten mist en een uitleg als het bij iemand niet lukt.
  const names = page.locator('#dc-names');
  assert.ok(await page.isChecked('[name=nicks]') && await page.isChecked('[name=tribes]'));
  await page.uncheck('[name=nicks]');
  if (process.env.SCREENSHOTS==='1') await page.locator('[name=translate]').scrollIntoViewIfNeeded().then(()=>page.screenshot({path:'../dc-translate.png'}));
  await page.uncheck('[name=translate]');
  await submit();
  assert.equal(state.discord.translate,false);
  assert.deepEqual([state.discord.nicks,state.discord.tribes],[false,true]);
  assert.match(await names.locator('a').getAttribute('href'),/permissions=402672656/);
  if (process.env.SHOTS) await names.screenshot({path:process.env.SHOTS+'/names-right.png'});
  await how.waitFor({state:'detached'});
  // Met de rechten verdwijnt de link. Bij wie de botrol te laag staat, vertelt het dashboard wat te doen.
  Object.assign(guild.inventory,{canNick:true,canRoles:true});
  state.discord.links['740000000000000001']={memberId:state.auth.owner.memberId,name:'aurelia',at:1,dm:0};
  guild.status.names={'740000000000000001':'above'};
  await page.reload();
  await names.locator('.note').waitFor();
  assert.equal(await names.locator('a').count(),0);
  assert.match(await names.innerText(),/Aurelia.*boven de rollen/s);
  if (process.env.SHOTS) await names.screenshot({path:process.env.SHOTS+'/names.png'});
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:850});
    const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(overflow <= 1,`discord at ${width}px: ${overflow}px overflow`);
  }
  // Rollen laten aanmaken. Een nieuwe server: de bot stelt Leden en Leiding voor, met rechten naar keuze.
  await page.setViewportSize({width:1280,height:900});
  const shot = async name => { if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'}); };
  const dialog = page.locator('#dlg'), value = s => page.inputValue(s), shown = s => dialog.locator(s).isVisible();
  Object.assign(state.discord,{routes:{},outbox:[],lang:'nl'});
  Object.assign(guild.inventory,{channels:[],roles:[{id:'730000000000000001',name:'Vrienden',mentionable:false}],rights:['nicknames','channels']});
  await page.reload();
  await names.waitFor();
  await action('dc-rooms');
  assert.deepEqual([await value('#dc-audience'),await value('#dc-lead')],['new:member','new:lead']);
  assert.deepEqual([await page.isChecked('[name=rank-defense]'),await page.isChecked('[name=rank-offense]'),await page.isChecked('[name=rank-own]')],[true,true,false]);
  assert.deepEqual([await shown('#dc-member-new'),await shown('[data-rights=lead]'),await shown('[data-rights=own]'),await shown('#dc-own'),await shown('#dc-lack')],[true,true,false,false,false]);
  await shot('ranks-form');
  await page.selectOption('#dc-lead','');
  assert.equal(await shown('[data-rights=lead]'),false);
  await page.selectOption('#dc-lead','new:lead');
  await page.selectOption('#dc-audience','*');
  assert.equal(await shown('#dc-member-new'),false);
  await page.selectOption('#dc-audience','new:member');
  // Een recht dat de bot zelf mist: eerst toestaan, met alles wat hij al had erbij.
  assert.equal(await shown('[name=right-lead-kick]'),false,'extra rechten staan eerst ingeklapt');
  await dialog.locator('[data-rights=lead] summary').click();
  await page.check('[name=right-lead-channels]');
  assert.equal(await shown('#dc-lack'),false);
  await page.check('[name=right-lead-kick]');
  assert.equal(await shown('#dc-lack'),true);
  const wanted = BigInt(new URL(await dialog.locator('#dc-lack a').getAttribute('href')).searchParams.get('permissions'));
  assert.equal(wanted,402672656n | 2n);
  await page.click('#dlg-form button[type=submit]');
  await dialog.getByText('De bot heeft deze rechten nog niet').waitFor();
  assert.deepEqual(state.discord.outbox,[]);
  await dialog.locator('#dc-lack').scrollIntoViewIfNeeded();
  await shot('ranks-lack');
  await dialog.locator('[data-rights=lead]').scrollIntoViewIfNeeded();
  await shot('ranks-rights');
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:850});
    const over = await dialog.evaluate(el=>el.scrollWidth-el.clientWidth);
    assert.ok(over <= 1,`rollen at ${width}px: ${over}px overflow`);
    if (width===390) await shot('ranks-390');
  }
  await page.setViewportSize({width:1280,height:900});
  // Na het toestaan slaagt dezelfde knop, zonder het venster te sluiten.
  guild.inventory.rights.push('kick');
  await submit();
  assert.deepEqual(state.discord.outbox.map(i=>[i.action,i.roleId,i.leadRole,i.ranks]),[['channels','new:member','new:lead',
    [{key:'member',name:'Leden',rights:[]},{key:'lead',name:'Leiding',rights:['channels','kick']},{key:'defense',name:'Verdedigers',rights:[]},{key:'offense',name:'Aanvallers',rights:[]}]]]);
  assert.equal(await page.locator('[data-act=dc-ranks]').count(),0,'zolang de bot bezig is, staat de knop er niet');
  // Later: een eigen rol erbij. De rollen die er al zijn, staan in het overzicht met wie ze krijgt.
  Object.assign(state.discord,{outbox:[],ranks:{member:{id:'730000000000000002'},lead:{id:'730000000000000003'}}});
  guild.inventory.roles.push({id:'730000000000000002',name:'Leden'},{id:'730000000000000003',name:'Leiding',extra:true});
  await page.reload();
  await page.locator('[data-act=dc-ranks]').waitFor();
  assert.match(await names.innerText(),/Leden\s+Wie zijn profiel koppelt[^]*Leiding\s+Deze rol heeft extra rechten/);
  if (process.env.SHOTS) await names.screenshot({path:process.env.SHOTS+'/ranks-panel.png'});
  await action('dc-ranks');
  assert.deepEqual([await page.locator('[name=rank-member]').count(),await page.locator('[name=rank-lead]').count(),await page.locator('[name=rank-defense]').count()],[0,0,1]);
  await page.click('#dlg-form button[type=submit]');
  await dialog.getByText('Kies minstens één rol.').waitFor();
  await page.check('[name=rank-own]');
  await page.fill('#dc-own-name','Officier <b>');
  await page.check('[name=right-own-channels]');
  await shot('ranks-own');
  await submit();
  assert.deepEqual(state.discord.outbox.map(i=>[i.action,i.topics,i.ranks.map(r=>[r.key,r.rights])]),[['channels',[],[['own',['channels']]]]]);
  // Het uitdelen van Leden en Leiding kan uit.
  state.discord.outbox=[];
  await page.reload();
  await names.waitFor();
  await action('dc-routes');
  assert.ok(await page.isChecked('[name=handout]'));
  await page.uncheck('[name=handout]');
  await submit();
  assert.equal(state.discord.handout,false);
  assert.deepEqual(errors,[]);
  console.log('Dashboard: import, privérapport, map, held, voorraad, groepsplan, dual, ledenrechten, Discord-taal en vertalen en drie schermbreedtes geslaagd.');
} finally {
  await browser.close();
  server.close();
}
