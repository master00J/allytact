// Bouwstenen voor de invulvensters van Discord. Elke knop die een venster opent, heeft een sleutel ah:invul:soort:id.
export const FORM='ah:invul:';
// Het venster om je verzamelplaats te plakken (zie attack.mjs).
export const ATTACK=FORM+'attack:new';
export const isForm=key=>typeof key==='string' && key.startsWith(FORM);
export const field=(label,component,description='')=>({type:18,label:label.slice(0,45),...(description?{description:description.slice(0,100)}:{}),component});
export const input=(custom_id,more={})=>({type:4,custom_id,style:1,required:true,max_length:12,...more});
export const select=(custom_id,options,more={})=>({type:3,custom_id,options:options.slice(0,25),...more});
export const modal=(key,title,components)=>({modal:{custom_id:key,title:title.slice(0,45),components}});
