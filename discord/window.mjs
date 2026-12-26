// Bouwstenen voor de invulvensters van Discord. Elke knop die een venster opent, heeft een sleutel ah:invul:soort:id.
import { requireThat } from '../domain.mjs';
import { fromLocalInput,toLocalInput } from '../public/calc.js';

export const FORM='ah:invul:';

// Het venster om je verzamelplaats te plakken (zie attack.mjs).
export const ATTACK=FORM+'attack:new';
// Het venster om een sitter aan te vragen (zie sitter.mjs).
export const SITTER=FORM+'sitter:new';
// Het venster om een plek voor een nieuw dorp te claimen (zie settle.mjs).
export const CLAIM=FORM+'claim:new';
// Een tijd die iemand intypt, in servertijd. Zonder datum geldt vandaag.
export function moment(str,v) {
  let value=String(str || '').trim().replace(' ','T');
  const clock=/^\d\d:\d\d(:\d\d)?$/.test(value);
  if (clock) value=v.day+'T'+value;
  if (value.length===16) value+=':00';
  const ms=fromLocalInput(value,v.s.tzOffset);
  requireThat(Number.isFinite(ms) && toLocalInput(ms,v.s.tzOffset)===value,'Geef de servertijd op als UU:MM:SS of JJJJ-MM-DD UU:MM.');
  return {ms,clock};
}
// Knoppen die hetzelfde doen als een commando (zie respond.mjs).
export const DO={link:'ah:doe:koppel',warn:'ah:doe:meldingen',help:'ah:doe:help'};
export const isForm=key=>typeof key==='string' && key.startsWith(FORM);
export const field=(label,component,description='')=>({type:18,label:label.slice(0,45),...(description?{description:description.slice(0,100)}:{}),component});
export const input=(custom_id,more={})=>({type:4,custom_id,style:1,required:true,max_length:12,...more});
export const select=(custom_id,options,more={})=>({type:3,custom_id,options:options.slice(0,25),...more});
export const modal=(key,title,components)=>({modal:{custom_id:key,title:title.slice(0,45),components}});
