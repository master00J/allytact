import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync,execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { csv, calendar } from '../public/export.js';
const dir = await mkdtemp(join(tmpdir(),'alliantie-team-'));
Object.assign(process.env,{PORT:'0',HOST:'127.0.0.1',OFFLINE:'1',DATA_DIR:dir});
let server, base, passed=0;
async function boot() {
  const {start} = await import('../server.mjs?test='+Date.now());
  server=await start();
  base='http://127.0.0.1:'+server.address().port;
}
async function call(p,body,token,status=200) {
  const r = await fetch(base+p,{
    method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:body?JSON.stringify(body):undefined
  });
  const result = await r.json();
  assert.equal(r.status,status,p+' '+(result.error || 'onverwacht resultaat'));
  return result;
}
const sync=(u,prev)=>call('/api/sync?since='+(prev?.rev || 0)+'&scope='+(prev?.scope || ''),null,u.token);
const has = (s,col,id)=>s.changes.some(c=>c.col===col && (!id || id===c.id) && !c.deleted);
const w=(u,ops,status)=>call('/api/write',{ops},u.token,status);
const set=(col,id,data)=>({op:'set',col,id,data});
const change=(col,id,data)=>({op:'merge',col,id,data});
const del=(col,id)=>({op:'delete',col,id});
async function t(name,fn) { await fn(); passed++; console.log('  ok  '+name); }
const today=Date.now();
const joinCode='test12345';
try {
  await boot();
  await t('demo kan worden gewijzigd zonder de echte werkruimte in te richten',async()=>{
    const leader=await call('/demo/api/demo',{as:'lea'});
    const demo=await call('/demo/api/sync',null,leader.token);
    assert.ok(has(demo,'troops'));
    await call('/demo/api/write',{ops:[set('messages','test',{channel:'alliantie',body:'goed'})]},leader.token);
    assert.equal((await call('/api/state')).setup,false);
    await call('/api/sync',null,leader.token,401);
    assert.equal((await readdir(dir)).length,0);
  });
  const L=await call('/api/setup',{playerName:'Leider',name:'Team',joinCode});
  const M=await call('/api/join',{playerName:'Lid',joinCode});
  const N=await call('/api/join',{playerName:'Ander',joinCode});
  await t('wachtende spelers en goedkeuring zien precies de juiste gegevens',async()=>{
    const before=await sync(M);
    assert.equal(before.changes.length,1);
    await w(L,[change('members',M.memberId,{approved:true})]);
    const after=await sync(M,before);
    assert.ok(after.reset && has(after,'members',L.memberId) && !has(after,'members',N.memberId));
    await w(L,[change('members',N.memberId,{approved:true})]);
  });
  await t('een fout later in een opdracht laat niets half opgeslagen achter',async()=>{
    const v=(await sync(L)).rev;
    await w(L,[set('goals','unused',{title:'Leeg',target:100}),set('troops','broken',{x:0,y:0,infantry:-1})],400);
    const state=await sync(L);
    assert.equal(state.rev,v);
    assert.ok(!has(state,'goals','unused'));
    await w(L,[change('members',L.memberId,{approved:false})],403);
    await w(L,[change('members',M.memberId,{role:'leider'}),change('members',L.memberId,{role:'lid'}),del('members',M.memberId)],403);
    await w(M,[set('members',M.memberId,{name:'Lid'})],409);
    await w(M,[change('members',M.memberId,{name:'LEIDER'})],409);
    await w(M,[change('members',M.memberId,{villages:[{x:1,y:201,name:'fout'}]})],400);
  });
  await t('alleen eigen opgaven, afgeschermde chat en nieuwe rol direct toegepast',async()=>{
    const report={x:2,y:3,infantry:300,cavalry:40,attack:0,scouts:15,crop:20,available:true};
    await w(M,[set('troops','tr1',report)]);
    await w(M,[change('troops','tr1',{detail:true})],400);
    await w(M,[change('troops','tr1',{detail:true,u1:10,u2:0,u3:0,u4:5,u5:0,u6:0,u7:0,u8:0,u9:0,u10:0,hero:1,infantry:10,cavalry:0,attack:0,scouts:5})]);
    await w(M,[set('troops','tr2',{...report,x:4,memberId:N.memberId})],403);
    await w(L,[set('messages','msg1',{body:'privé',channel:'leiding'})]);
    await w(M,[set('messages','msg2',{body:'test',channel:'leiding'})],403);
    const reg=await sync(N);
    assert.ok(!has(reg,'troops') && !has(reg,'messages') && !reg.activity);
    await w(L,[change('members',N.memberId,{role:'diplomaat'})]);
    const diplo=await sync(N,reg);
    assert.ok(diplo.reset && has(diplo,'messages') && !has(diplo,'troops'));
    await w(L,[change('members',N.memberId,{role:'aanvalsleider'})]);
    const command=await sync(N,diplo);
    assert.ok(command.reset && has(command,'troops'));
    await w(L,[change('members',N.memberId,{role:'lid'})]);
    const regular=await sync(N,command);
    assert.ok(regular.reset && !has(regular,'troops') && !has(regular,'messages'));
    assert.ok((await sync(L)).activity.length>0);
  });
  await t('één stem per persoon, geen stemmen meer na sluiting, taken per lid',async()=>{
    await w(L,[set('polls','p1',{title:'Kies',options:['A','B']}),set('tasks','t1',{title:'Dorp invullen',assignee:'iedereen'}),set('tasks','t2',{title:'Solo',assignee:M.memberId})]);
    const vote={topic:'polls',targetId:'p1',round:1,choice:'A'};
    await w(M,[set('responses','s1',vote)]);
    await w(M,[set('responses','s2',vote)],409);
    await w(N,[change('responses','s1',{choice:'B'})],403);
    await w(M,[change('responses','s1',{choice:'B'})]);
    await w(L,[change('polls','p1',{closed:true})]);
    await w(M,[del('responses','s1')],403);
    await w(N,[set('responses','s2',vote)],403);
    const task={topic:'tasks',targetId:'t1',round:1,choice:'done'};
    await w(M,[set('responses','s3',task)]);
    await w(N,[set('responses','s4',task)]);
    await w(N,[set('responses','s5',{...task,targetId:'t2'})],403);
    await w(L,[change('tasks','t1',{title:'Nieuwe inhoud'})]);
    await w(L,[set('responses','s6',task)],409);
    await w(M,[change('responses','s3',{round:2})]);
    await w(L,[del('tasks','t1')]);
    assert.ok(!has(await sync(M),'responses','s3'));
  });
  await t('gelijktijdige toezeggingen overschrijden het gevraagde aantal niet',async()=>{
    await w(L,[set('resreq','req',{wood:500})]);
    const status=await Promise.all([M,N].map(async (u,i)=>{
      const r=await fetch(base+'/api/write',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+u.token},body:JSON.stringify({ops:[set('respledge','gift'+i,{reqId:'req',wood:400})]})});
      return r.status;
    }));
    assert.deepEqual(status.sort(),[200,409]);
    await w(L,[del('resreq','req')]);
    assert.ok(!has(await sync(L),'respledge'));
    await w(N,[set('respledge','dangling',{reqId:'req',wood:20})],409);
  });
  await t('gedeelde plek kan door het reserverende lid worden vrijgegeven',async()=>{
    await w(M,[set('claims','tip',{x:-4,y:3,for:''})]);
    await w(N,[change('claims','tip',{for:N.memberId})]);
    await w(M,[del('claims','tip')],403);
    await w(N,[del('claims','tip')]);
  });
  await t('koppelen, inlogsleutel roteren, sessies afmelden en eenmalig herstel',async()=>{
    const device=await call('/api/linkcode',{},L.token);
    const old=await call('/api/link',{code:device.code});
    const {code}=await call('/api/personal',{logoutOthers:true},L.token);
    await call('/api/sync',null,old.token,401);
    assert.ok(!(await readFile(join(dir,'db.json'),'utf8')).includes(code));
    assert.equal((await call('/api/link',{code})).memberId,L.memberId);
    await call('/api/personal',{revoke:true},L.token);
    await call('/api/link',{code},null,403);
    const msg=execFileSync(process.execPath,[fileURLToPath(new URL('../beheer.mjs',import.meta.url)),'herstel'],{encoding:'utf8'});
    const recovery=msg.match(/[A-F0-9]{24}/)[0];
    assert.equal((await call('/api/link',{code:recovery})).memberId,L.memberId);
    await call('/api/link',{code:recovery},null,403);
  });
  await t('privéback-up en direct na herstart alle wijzigingen beschikbaar',async()=>{
    await call('/api/backup',{},N.token,403);
    const {file}=await call('/api/backup',{},L.token);
    assert.ok(JSON.parse(await readFile(join(dir,file),'utf8')).docs.members[M.memberId]);
    await w(L,[set('events','ev1',{title:'Morgen',start:today+86400000})]);
    await new Promise(resolve=>server.close(resolve));
    await boot();
    assert.ok(has(await sync(M),'events','ev1'));
    assert.equal((await call('/api/world')).unavailable,true);
  });
  await t('agenda bevat UTC en geen extra regels uit data, CSV behandelt tekst als tekst',async()=>{
    const ics=calendar([{key:'a',title:'A;B\nBEGIN:VEVENT'+('ë'.repeat(90)),detail:'test,extra',time:Date.UTC(2026,1,1,15,0,0)}]);
    assert.match(ics,/DTSTART:20260201T150000Z/);
    assert.equal(ics.split('\r\n').filter(l=>l==='BEGIN:VEVENT').length,1);
    assert.ok(ics.split('\r\n').every(l=>Buffer.byteLength(l)<=75));
    assert.match(csv([['=formule','"naam"',-2]]),/"'=formule";"""naam""";"-2"/);
  });
  await t('alleen de lokale stopopdracht met toegang tot de juiste datamap sluit de server',async()=>{
    await call('/api/stop',{proof:'onjuist'},L.token,403);
    const close=new Promise(resolve=>server.once('close',resolve));
    const env={...process.env,PORT:String(server.address().port)};
    await promisify(execFile)(process.execPath,[fileURLToPath(new URL('../beheer.mjs',import.meta.url)),'stop'],{env,windowsHide:true,timeout:6000});
    await close;
    assert.equal(server.listening,false);
  });
  console.log('\n'+passed+' extra tests geslaagd');
} finally {
  server?.close();
  await rm(dir,{recursive:true,force:true});
}
