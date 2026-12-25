// Berichten vertalen met een nagebootste Claude: geen sleutel, geen netwerk en geen kosten.
import test from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { createTranslator,MODEL } from '../discord/translate.mjs';
import { localeLang,languageName } from '../discord/text.mjs';

const quiet={warn(){}};
const reply=(source,translation,stop_reason='end_turn')=>({stop_reason,parsed_output:translation==null?null:{source,translation}});
function setup(answer=()=>reply('tr','Hallo')) {
  const asked=[],clock={now:Date.UTC(2026,11,25,12)};
  const client={messages:{parse:async body=>{asked.push(body);return answer(body);}}};
  const translate=createTranslator({client,now:()=>clock.now,logger:quiet});
  return {asked,clock,ask:(text,extra={})=>translate({text,locale:'nl',allianceId:'a',userId:'u',...extra})};
}

test('het verzoek past bij het model en geeft het bericht alleen als te vertalen tekst mee',async()=>{
  const s=setup();
  assert.deepEqual(await s.ask('Merhaba (12|-34)',{locale:'es-419'}),{source:'tr',text:'Hallo'});
  const body=s.asked[0];
  assert.equal(body.model,MODEL);
  assert.match(body.system,/into Spanish\./);
  assert.equal(body.messages[0].content,'<message>\nMerhaba (12|-34)\n</message>');
  assert.equal(body.output_config.format.type,'json_schema');
  // Deze velden weigert het model.
  for (const k of ['temperature','top_p','top_k']) assert.equal(body[k],undefined);
});

test('de echte bibliotheek stuurt het verzoek en leest het antwoord, ook na een denkblok',async()=>{
  const sent=[];
  const client=new Anthropic({apiKey:'test-zonder-netwerk',maxRetries:0,fetch:async(url,init)=>{
    sent.push([String(url),JSON.parse(init.body)]);
    return new Response(JSON.stringify({id:'msg_1',type:'message',role:'assistant',model:MODEL,stop_reason:'end_turn',stop_sequence:null,
      content:[{type:'thinking',thinking:'',signature:'x'},{type:'text',text:'{"source":"EL","translation":"Goedemorgen"}'}],usage:{input_tokens:1,output_tokens:1}}),
    {headers:{'content-type':'application/json'}});
  }});
  const translate=createTranslator({client,logger:quiet});
  assert.deepEqual(await translate({text:'Καλημέρα',locale:'nl',allianceId:'a',userId:'u'}),{source:'el',text:'Goedemorgen'});
  assert.match(sent[0][0],/\/v1\/messages$/);
  assert.deepEqual(sent[0][1].output_config.format.schema.required,['source','translation']);
  assert.equal(sent[0][1].output_config.effort,'low');
});

test('hetzelfde bericht gaat per taal één keer naar Claude, ook als velen tegelijk vragen',async()=>{
  const s=setup();
  await Promise.all(['u1','u2','u3'].map(userId=>s.ask('Merhaba',{userId})));
  assert.equal(s.asked.length,1);
  await s.ask('Merhaba',{locale:'de'});
  assert.equal(s.asked.length,2);
  s.clock.now+=3600000;
  await s.ask('Merhaba');
  assert.equal(s.asked.length,3,'na een uur is de vertaling vergeten');
});

test('grenzen per lid en per alliantie; een bewaarde vertaling telt niet mee',async()=>{
  const s=setup();
  for (let i=0;i<20;i++) await s.ask('bericht '+i);
  await assert.rejects(s.ask('bericht 20'),{why:'wait'});
  await s.ask('bericht 3');
  await s.ask('bericht 20',{userId:'ander'});
  s.clock.now+=600000;
  await s.ask('bericht 21');
  let n=s.asked.length;
  for (;n<500;n++) await s.ask('meer '+n,{userId:'lid'+n});
  await assert.rejects(s.ask('te veel',{userId:'laat'}),{why:'day'});
  await s.ask('andere alliantie',{userId:'laat',allianceId:'b'});
  s.clock.now+=86400000;
  await s.ask('te veel',{userId:'laat'});
});

test('een weigering, een afgebroken antwoord of een storing geeft een nette fout en blijft niet hangen',async()=>{
  for (const bad of [()=>reply('','','refusal'),()=>reply('tr',null),()=>reply('tr','half','max_tokens'),()=>{throw Object.assign(new Error('x'),{status:529});}]) {
    let broken=true;
    const s=setup(()=>broken?bad():reply('tr','Hallo'));
    await assert.rejects(s.ask('Merhaba'),{why:'fail'});
    broken=false;
    assert.equal((await s.ask('Merhaba')).text,'Hallo');
  }
});

test('in het logboek staat nooit de tekst van een bericht',async()=>{
  const lines=[];
  const client={messages:{parse:async()=>{throw Object.assign(new Error('geheim plan'),{status:401});}}};
  const translate=createTranslator({client,logger:{warn:(...a)=>lines.push(a.join(' '))}});
  await assert.rejects(translate({text:'geheim plan',locale:'nl',allianceId:'a',userId:'u'}));
  assert.deepEqual(lines,['Vertalen mislukt: 401']);
});

test('taalcodes en taalnamen',()=>{
  assert.deepEqual(['en-GB','es-419','sv-SE','pt-BR','zh-TW','tr'].map(localeLang),['en','es','sv','pt-BR','zh-TW','tr']);
  assert.equal(languageName('nl','tr'),'Turks');
  assert.equal(languageName('de','el'),'Griechisch');
  assert.equal(languageName('tr','en'),'İngilizce');
  assert.equal(languageName('nl','geen taal'),'geen taal');
});
