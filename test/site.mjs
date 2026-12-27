import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../web/serve.mjs';
import { createApi } from '../api/[action].js';

const server=serve(createApi({env:{}}));
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base = 'http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
const errors=[];
try {
  const page=await browser.newPage({locale:'nl-NL'});
  await page.addInitScript(()=>localStorage.setItem('allytact.lang','nl'));
  page.setDefaultTimeout(6000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{if(r.status()>=400) errors.push(r.url())});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  for (const width of [320,390,701,820,980,981,1024,1280,1440,1920]) {
    await page.setViewportSize({width,height:900});
    await page.goto(base+'/nl/',{waitUntil:'networkidle'});
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout at '+width);
    assert.match(await page.innerText('#prijzen'),/2,99\s+per maand\s+incl\. btw/);
    if(width===390){
      await page.click('#toggle');
      await page.click('#nav a[href="#faq"]');
      await page.click('details:first-of-type summary');
      assert.ok(await page.locator('details[open] p').isVisible());
    }
  }
  // Landingspagina: rondleiding met tabs, kaartvoorbeeld, Discord, rekenhulp en prijs per lid.
  await page.setViewportSize({width:1280,height:900});
  await page.goto(base+'/nl/',{waitUntil:'networkidle'});
  await page.click('#tab-map');
  assert.ok(await page.isVisible('#pane-map') && await page.isHidden('#pane-def'));
  await page.click('[data-mode="act"]');
  assert.match(await page.innerText('[data-key]'),/Inactief/);
  await page.focus('#tab-map');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getAttribute('#tab-dc','aria-selected'),'true');
  await page.waitForFunction(()=>document.querySelector('[data-reply]').classList.contains('on'),null,{timeout:8000});
  assert.equal(await page.innerText('[data-type]'),'/alliantie hulp code:d1 dorp:12|4');
  await page.keyboard.press('ArrowRight');
  assert.ok(await page.isVisible('#pane-coal') && await page.isHidden('#pane-dc'));
  assert.match(await page.innerText('#pane-coal'),/Cassia \(NOVA\)/);
  assert.equal(await page.getAttribute('#pane-coal .more-link','href'),'/demo/#coalitie');
  // Toetatis donder (snelheid 19), 38 velden, toernooiveld 10: (20 + 18/3) / 19 uur = 1:22:06.
  await page.selectOption('#calc [name=tribe]','3');
  await page.selectOption('#calc [name=unit]','3');
  await page.fill('#calc [name=from]','0|0');
  await page.fill('#calc [name=to]','38|0');
  await page.fill('#calc [name=ts]','10');
  await page.fill('#calc [name=landing]','01:00:00');
  assert.equal(await page.innerText('[data-out=travel]'),'1:22:06');
  assert.equal(await page.innerText('[data-out=depart]'),'23:37:54');
  assert.match(await page.innerText('[data-out=day]'),/dag ervoor/);
  await page.fill('#calc [name=to]','201|0');
  assert.ok(await page.isVisible('[data-out=bad]'));
  await page.fill('#per-members','10');
  assert.match(await page.innerText('[data-per-cost]'),/0,30/);
  await page.click('.actions .gold');
  await page.waitForSelector('.box .info');
  assert.match(await page.innerText('.box'),/2,99 per maand incl\. btw/);
  await page.click('.box a[href="/demo/"]');
  await page.waitForSelector('#map-mini .v');
  for(const [role,name] of Object.entries({max:'Maximus',ida:'Iduna',luna:'Luna',finn:'Fenna',lea:'Aurelia'})) {
    await page.selectOption('#demo-role',role);
    await page.waitForFunction(name=>document.getElementById('me-name').textContent===name,name);
  }
  // Kaart: kleurmodus met legenda, alliantie markeren, bereik, meten, overzicht en afbeelding.
  await page.evaluate(()=>{location.hash='kaart';});
  await page.waitForSelector('#map-full.near .hut');
  await page.selectOption('[data-chg=map-mode]','ally');
  assert.match(await page.innerText('.mapleg'),/\[RAV\]/);
  await page.fill('#map-q','[RAV]');
  await page.press('#map-q','Enter');
  await page.waitForSelector('.mapfocus');
  await page.waitForSelector('#map-full:not(.near) .v');
  assert.ok(await page.locator('#map-full .v.fade').count()>0 && await page.locator('#map-full .v.hi').count()>0);
  await page.fill('#map-q','18|-6');
  await page.press('#map-q','Enter');
  await page.selectOption('[data-chg=map-reach][data-k=unit]','0');
  await page.waitForSelector('#map-full circle.reach');
  await page.click('[data-act=map-anchor]');
  await page.fill('#map-q','0|0');
  await page.press('#map-q','Enter');
  await page.waitForSelector('#map-full line.measure');
  await page.waitForFunction(()=>/\d/.test(document.getElementById('mapstats')?.textContent || ''));
  assert.ok(await page.locator('#map-full .chg').count()>0,'dagwijzigingen uit de demokaart');
  const [png]=await Promise.all([page.waitForEvent('download'),page.click('[data-act=map-png]')]);
  assert.match(png.suggestedFilename(),/^allytact-.*\.png$/);
  await page.selectOption('[data-chg=map-mode]','rel');
  await page.click('[data-act=map-unfocus]');
  // Kaart als grasland: linialen, sprong naar coördinaten, huizen dichtbij, tooltip en grote kaart.
  assert.ok(await page.locator('.ruler.rx span').count()>2 && await page.locator('.ruler.ry span').count()>2,'coordinate rulers');
  await page.fill('.mapjump [name=x]','12');
  await page.fill('.mapjump [name=y]','-7');
  await page.click('.mapjump button[type=submit]');
  await page.waitForFunction(()=>/12\|-7/.test(document.getElementById('tile')?.textContent || ''));
  await page.waitForSelector('#map-full.near use.hut');
  assert.ok(await page.locator('#map-full use.hut').count()>3,'villages drawn as houses when zoomed in');
  await page.selectOption('[data-chg=map-mode]','tribe');
  assert.equal(await page.locator('.tribes .village-icon').count(),8);
  assert.equal(await page.locator('.hood-cell.on use').getAttribute('href'),'#house-1-full');
  const roman=page.locator('[data-act=map-tribe][data-tid="1"]');
  await roman.click();
  assert.equal(await roman.getAttribute('aria-pressed'),'true');
  assert.ok(await page.locator('#map-full .hut.t1.hi').count()>0);
  assert.equal(await page.locator('#map-full .hut.hi:not(.t1)').count(),0);
  assert.ok(await page.locator('#map-full .hut.fade').count()>0);
  await roman.press('Space');
  assert.equal(await page.locator('#map-full .hut.fade').count(),0);
  await page.setViewportSize({width:390,height:850});
  await page.click('[data-act=map-me]');
  await page.waitForSelector('#map-full.near .hut');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1280,height:900});
  await page.selectOption('[data-chg=map-mode]','rel');
  await page.locator('#map-full').scrollIntoViewIfNeeded();
  const box=await page.locator('#map-full').boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.waitForSelector('.maptip:not([hidden])');
  assert.match(await page.innerText('.maptip'),/\(12\|-7\)|Castrum/);
  assert.match(await page.innerText('.maptip'),/Romeinen/);
  await page.click('[data-act=map-full]');
  await page.waitForSelector('.mapbox.big');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mapbox:not(.big)');
  // Wereld: statistieken, veroveringen, alliantieprofiel en volglijst.
  await page.click('#tabs a[href="#wereld"]');
  await page.waitForSelector('.stats4 .stat');
  assert.equal(await page.locator('.stats4 .stat').count(),4);
  assert.match(await page.innerText('.stats4'),/sinds gisteren/);
  await page.click('.wtabs a[href="#wereld/veroveringen"]');
  await page.waitForFunction(()=>/Veldzicht II/.test(document.querySelector('main').innerText));
  assert.match(await page.innerText('main'),/Veldzicht II/);
  await page.click('.wtabs a[href="#wereld/allianties"]');
  await page.fill('[data-form=w-find] [name=q]','[SOL]');
  await page.press('[data-form=w-find] [name=q]','Enter');
  await page.waitForFunction(()=>/\[SOL\]/.test(document.querySelector('.section-title h2')?.textContent || ''));
  await page.click('[data-act=w-follow][data-kind=ally]');
  await page.waitForSelector('.tag.grow');
  await page.click('.wtabs a[href="#wereld/volglijst"]');
  await page.waitForFunction(()=>document.querySelectorAll('.wcard').length===3);
  assert.match(await page.innerText('main'),/Raven verloor/);
  // Rekenhulp: reistijd en tegenaanval vanuit de verdedigingsoproep.
  await page.click('#tabs a[href="#rekenhulp"]');
  await page.fill('form[data-tool] [name=to]','18|-6');
  await page.waitForFunction(()=>document.querySelectorAll('#tool-out tbody tr').length===10);
  await page.click('.wtabs [data-tab=counter]');
  const call=await page.$$eval('form[data-tool] [name=call] option',os=>os.map(o=>o.value).filter(Boolean)[0]);
  await page.selectOption('form[data-tool] [name=call]',call);
  await page.waitForSelector('#tool-out [data-act=tool-counter-op]');
  assert.equal(await page.inputValue('form[data-tool] [name=enemy]'),'18|-6');
  await page.click('.wtabs [data-tab=build]');
  assert.match(await page.innerText('#tool-out'),/7\.340/,'main building 0→10 costs 7,340 in total');
  // Aanvallen en Leden in tabbladen: eigen adres, terugknop, en het menu opent weer het eerste.
  const onlyTab = async (hash,here,gone) => {
    await page.waitForFunction(h=>location.hash===h && document.querySelector('main .wtabs [aria-current]')?.getAttribute('href')===h,hash);
    assert.ok(await page.locator(here).count()>0,hash+' toont '+here);
    assert.equal(await page.locator(gone).count(),0,hash+' verbergt '+gone);
  };
  await page.click('#tabs a[href="#aanvallen"]');
  await onlyTab('#aanvallen','article.call','.targets, .intel, [data-act=art-edit]');
  await page.click('.wtabs a[href="#aanvallen/doelwitten"]');
  await onlyTab('#aanvallen/doelwitten','.targets tbody tr','article.call, .intel, [data-act=art-edit]');
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'#aanvallen/doelwitten','toetsenbord blijft op het tabblad');
  await page.click('.wtabs a[href="#aanvallen/inlichtingen"]');
  await onlyTab('#aanvallen/inlichtingen','.intel tbody tr','article.call, .targets');
  await page.goBack();
  await onlyTab('#aanvallen/doelwitten','.targets','.intel');
  await page.click('#tabs a[href="#aanvallen"]');
  await onlyTab('#aanvallen','article.call','.targets');
  await page.click('#tabs a[href="#leden"]');
  await onlyTab('#leden','tr[data-act=member]','#perf-title, [data-act=recruit-new]');
  await page.click('.wtabs a[href="#leden/deelname"]');
  await onlyTab('#leden/deelname','#perf-title','tr[data-act=member], [data-act=recruit-new]');
  await page.click('.wtabs a[href="#leden/werving"]');
  await onlyTab('#leden/werving','[data-act=recruit-new]','tr[data-act=member], #perf-title');
  // Oude adressen van pagina's die een tabblad zijn geworden.
  for (const [old,now] of [['groepen','#aanvallen/groepsplannen'],['rapport','#wereld/dagrapport']]) {
    await page.evaluate(h=>{location.hash=h;},old);
    await page.waitForFunction(h=>location.hash===h && document.querySelector('main .wtabs [aria-current]')?.getAttribute('href')===h,now);
    assert.equal(await page.locator(`#tabs a[href="#${old}"]`).count(),0,old+' staat niet meer in het menu');
  }
  await page.evaluate(()=>{location.hash='aanvallen/onbekend';});
  await page.waitForFunction(()=>document.querySelector('main .wtabs [aria-current]')?.getAttribute('href')==='#aanvallen');
  await page.click('.wtabs a[href="#aanvallen/artefacten"]');
  await page.waitForSelector('[data-act=art-edit]');
  assert.ok(await page.locator('[data-act=art-op]').count()>=2);
  // Coalitie: chat met de partner, gedeelde oproepen, hulp aan de partner en rechten per rol.
  await page.click('#tabs a[href="#coalitie"]');
  await page.waitForSelector('.coal-ally');
  assert.match(await page.innerText('.coal-allies'),/LEG[\s\S]*NOVA/);
  assert.match(await page.innerText('#coal-log'),/Felix/);
  await page.fill('#coal-text','We versterken vanavond het westfront.');
  await page.click('#coal-form button[type=submit]');
  await page.waitForFunction(()=>/westfront\./.test(document.getElementById('coal-log').textContent));
  assert.equal(await page.inputValue('#coal-text'),'');
  await page.click('[data-act=coal-channel][data-id=leads]');
  await page.waitForFunction(()=>/SOL/.test(document.getElementById('coal-log').textContent));
  await page.click('[data-act=coal-invite]');
  await page.waitForSelector('#dlg[open] #inv-link');
  const partner = await page.inputValue('#inv-link');
  assert.match(partner,/\/c\/\S+[a-f0-9]{24}$/);
  assert.ok((await page.inputValue('#inv-text')).includes('[url='+partner+']Coalitie Noordfront[/url]'));
  assert.match(await page.innerText('#dlg'),/Dit is de demo/);
  assert.equal(await page.locator('.coal-link').count(),1,'an open invitation stays visible on the page');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
  await page.click('#tabs a[href="#verdediging"]');
  await page.waitForSelector('.coal-call');
  assert.match(await page.innerText('.call:not(.coal-call)'),/Cassia/,'partner help in our own call');
  assert.match(await page.innerText('.call:not(.coal-call) .coal-shared'),/\S/);
  await page.click('.coal-call [data-act=coal-help]');
  await page.waitForSelector('#dlg[open] #f-h0');
  await page.fill('#f-h1','300');
  await page.click('#dlg-form button[type=submit]');
  await page.waitForSelector('#dlg',{state:'hidden'});
  await page.waitForFunction(()=>/Aurelia/.test(document.querySelector('.coal-call').textContent));
  assert.match(await page.innerText('.coal-call .goal'),/10\.500 \/ 80\.000/,'300 Praetorians count 10,500 against cavalry');
  await page.click('#tabs a[href="#kaart"]');
  await page.waitForSelector('#map-full .coalmark');
  assert.ok(await page.locator('#map-full .coalmark').count()>=3,'shared marks from the coalition');
  await page.selectOption('#demo-role','luna');
  await page.waitForFunction(()=>document.getElementById('me-name').textContent==='Luna');
  await page.click('#tabs a[href="#coalitie"]');
  await page.waitForSelector('#coal-log');
  assert.equal(await page.locator('[data-act=coal-channel]').count(),0,'members only use the shared channel');
  assert.doesNotMatch(await page.innerText('#coal-log'),/SOL/);
  assert.equal(await page.locator('[data-act=coal-invite]').count(),0);
  await page.selectOption('#demo-role','lea');
  await page.waitForFunction(()=>document.getElementById('me-name').textContent==='Aurelia');
  await page.click('#tabs a[href="#leden"]');
  await page.click('[data-act=approve]');
  await page.waitForSelector('[data-act=approve]',{state:'detached'});
  await page.reload();
  await page.waitForSelector('[data-act=approve]');
  await page.click('#demo-tools a');
  await page.click('.map');
  await page.waitForSelector('#tabs a[href="#kaart"][aria-current]');
  // A returning subscriber must be able to cancel even when new sales are disabled.
  await page.route('**/api/config', route=>route.fulfill({json:{
    url:'https://example.supabase.co',key:'sb_publishable_test',billing:false,portal:true
  }}));
  await page.route('**/api/teams',route=>route.fulfill({json:[
    {id:'active',name:'Legio',tag:'LEG',world:'ts8',owner:true,customer:true,status:'active',until:'2030-01-01'},
    {id:'ended',name:'Oud',tag:'OUD',world:'ts8',owner:true,active:false,customer:false}
  ]}));
  await page.evaluate(()=>localStorage.setItem('allytact.session',JSON.stringify({
    access_token:'example',refresh_token:'example',expires_at:Math.floor(Date.now()/1000)+3600,
    user:{id:'owner',email:'owner@example.com'}
  })));
  await page.goto(base+'/account/');
  await page.waitForSelector('[data-action="portal"]');
  assert.equal(await page.locator('[data-action="checkout"]').count(),0);
  assert.equal(await page.locator('[data-action="portal"]').count(),1);
  assert.equal(await page.innerText('[data-action="portal"]'),'Abonnement beheren');
  assert.match(await page.innerText('.box'),/Nieuwe betalingen zijn tijdelijk uit/);
  await page.unroute('**/api/config');
  await page.unroute('**/api/teams');
  await page.route('**/api/config', route=>route.fulfill({json:{
    url:'https://example.supabase.co',key:'sb_publishable_test',billing:true,portal:true
  }}));
  await page.route('**/api/teams',route=>route.fulfill({json:[
    {id:'trial',name:'Nova',tag:'NOV',world:'ts8',owner:true,active:true,customer:false,trial:'2030-01-01'}
  ]}));
  await page.goto(base+'/account/');
  await page.waitForSelector('.box');
  assert.match(await page.innerText('.box'),/Gratis proefperiode tot/);
  assert.equal(await page.locator('[data-action="checkout"]').count(),0);
  assert.equal(await page.locator('[data-action="portal"]').count(),0);
  // Eerste bezoek is Engels, ook met een Duitse browser; de taalkeuze blijft bewaard.
  const visitor=await browser.newPage({locale:'de-DE'});
  visitor.on('pageerror',err=>errors.push(err.message));
  visitor.on('response',r=>{if(r.status()>=400) errors.push(r.url())});
  await visitor.goto(base+'/',{waitUntil:'networkidle'});
  assert.equal(new URL(visitor.url()).pathname,'/');
  assert.equal(await visitor.getAttribute('html','lang'),'en');
  assert.match(await visitor.innerText('h1'),/Lead your alliance/);
  assert.equal(await visitor.locator('script[src*="locales"]').count(),0);
  await visitor.selectOption('[data-site-lang]','de');
  await visitor.waitForURL(/\/de\/$/);
  assert.match(await visitor.innerText('h1'),/Führe deine Allianz/);
  await visitor.goto(base+'/account/');
  await visitor.waitForFunction(()=>document.documentElement.lang==='de');
  assert.match(await visitor.title(),/Konto/);
  assert.equal(await visitor.getAttribute('.foot [data-i18n="action.privacy"]','href'),'/de/privacy/');
  await visitor.goto(base+'/nl/privacy/');
  assert.equal(await visitor.getAttribute('html','lang'),'nl','de URL gaat voor op de bewaarde taal');
  assert.equal(await visitor.locator('select').count(),1);
  assert.equal(await visitor.innerText('h1'),'Privacy bij Allytact');
  await visitor.selectOption('[data-site-lang]','it');
  await visitor.waitForURL(/\/it\/privacy\/$/);
  assert.equal(await visitor.getAttribute('.brand','href'),'/it/');
  await visitor.close();
  const robots=await (await fetch(base+'/robots.txt')).text();
  assert.match(robots,/Sitemap: https:\/\/www\.allytact\.com\/sitemap\.xml/);
  assert.match(robots,/Disallow: \/api\//);
  assert.doesNotMatch(robots,/Disallow: \/(account|app|demo)/);
  for(const path of ['/account/','/app/','/demo/']){
    assert.match(await (await fetch(base+path)).text(),/<meta name="robots" content="noindex">/,path);
  }
  // Onderwerppagina's: elk adres uit de sitemap bestaat, met eigen canonieke link en geldige gestructureerde gegevens.
  const sitemap=await (await fetch(base+'/sitemap.xml')).text();
  const urls=[...sitemap.matchAll(/<loc>https:\/\/www\.allytact\.com(\/[^<]*)<\/loc>/g)].map(m=>m[1]);
  assert.equal(urls.length,40);
  assert.equal(new Set(urls).size,urls.length);
  const alternates=new Map(), titles=new Set();
  const topics=urls.filter(u=>/\/travian-/.test(u));
  assert.equal(topics.length,30);
  for(const path of urls){
    const res=await fetch(base+path);
    assert.equal(res.status,200,path);
    const html=await res.text();
    const url='https://www.allytact.com'+path;
    assert.ok(html.includes('<link rel="canonical" href="'+url+'">'),'canonical '+path);
    assert.equal((html.match(/<h1\b/g)||[]).length,1,path);
    assert.doesNotMatch(html,/noindex|#undefined/);
    const alts=new Map([...html.matchAll(/rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m=>[m[1],m[2]]));
    assert.equal(alts.size,6,path);
    assert.equal(alts.get('x-default'),alts.get('en'));
    alternates.set(url,alts);
    const graph=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const pages=graph.filter(node=>node['@type']==='WebPage');
    assert.equal(pages.length,1,path);
    assert.equal(pages[0].url,url);
    assert.equal(alts.get(pages[0].inLanguage),url);
    assert.equal(pages[0].name,html.match(/<title[^>]*>(.*?)<\/title>/)[1].replaceAll('&amp;','&'));
    titles.add(pages[0].name);
    const app=graph.find(node=>node['@type']==='SoftwareApplication');
    if(path.endsWith('/privacy/')) assert.equal(app,undefined);
    else assert.equal(app.offers.price,'2.99');
    if(topics.includes(path)){
      assert.match(html,/"@type":"FAQPage"/,path);
      if(html.includes('href="/demo/#kaart"')) assert.equal((html.match(/class="village-icon"/g)||[]).length,8,path);
    }
  }
  assert.equal(titles.size,urls.length);
  for(const [url,alts] of alternates) for(const target of alts.values()){
    assert.deepEqual(alternates.get(target),alts,url+' → '+target);
  }
  await page.goto(base+'/nl/',{waitUntil:'networkidle'});
  assert.equal(await page.locator('#gidsen a').count(),6);
  for(const width of [320,820,1440]){
    await page.setViewportSize({width,height:900});
    for(const path of urls){
      await page.goto(base+path,{waitUntil:'load'});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout '+path+' at '+width);
    }
  }
  await page.setViewportSize({width:1280,height:900});
  await page.goto(base+'/nl/travian-looptijd-berekenen/',{waitUntil:'networkidle'});
  await page.selectOption('#calc [name=tribe]','3');
  await page.selectOption('#calc [name=unit]','3');
  await page.fill('#calc [name=from]','0|0');
  await page.fill('#calc [name=to]','38|0');
  await page.fill('#calc [name=ts]','10');
  assert.equal(await page.innerText('[data-out=travel]'),'1:22:06');
  await page.selectOption('[data-site-lang]','de');
  await page.waitForURL(/\/de\/travian-laufzeit-rechner\/$/);
  await page.goto(base+'/es/travian-bot-discord/',{waitUntil:'networkidle'});
  await page.click('.topic-hero .glass');
  await page.waitForURL(/#voorbeeld$/);
  await page.waitForFunction(()=>document.querySelector('[data-reply]').classList.contains('on'),null,{timeout:8000});
  assert.match(await page.innerText('.crumbs'),/Bot de Discord para Travian/);
  await page.goto(base+'/nl/travian-kaart-inactieven/');
  assert.equal(await page.locator('.tribe-guide li').count(),8);
  await page.click('.topic-hero .glass');
  await page.waitForSelector('#map-full.near .hut');
  // Promovideo: Nederlands op de Nederlandse site, Engels elders met een melding, en vindbaar als video.
  for(const [path,film,note] of [['/nl/','nl',false],['/','en',false],['/de/','en',true]]){
    const html=await (await fetch(base+path)).text();
    assert.ok(html.includes('<source src="/assets/video/allytact-'+film+'.mp4" type="video/mp4">'),'video '+path);
    assert.equal(html.includes('class="film-note'),note,'melding '+path);
    assert.match(html,/"@type":"VideoObject"[^}]*"duration":"PT1M18S"/,'VideoObject '+path);
  }
  for(const file of ['nl.mp4','en.mp4','nl.jpg','en.jpg']){
    const res=await fetch(base+'/assets/video/allytact-'+file);
    assert.equal(res.status,200,file);
    assert.match(res.headers.get('content-type'),/^(video\/mp4|image\/jpeg)/,file);
  }
  await page.goto(base+'/nl/',{waitUntil:'networkidle'});
  assert.equal(await page.evaluate(()=>document.querySelector('#video video').getAttribute('aria-label')),'Video: Allytact in 90 seconden');
  assert.deepEqual(errors,[]);
  console.log('Verkoopsite, mobiele navigatie, FAQ, prijs, registratie zonder configuratie en interactieve demo geslaagd.');
} finally {
  await browser.close();
  server.close();
}
