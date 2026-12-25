// Leden toelaten of weigeren vanuit Discord. De knoppen staan op de kaart uit cards.mjs; alleen de leider mag ze gebruiken.
import { requireThat } from '../domain.mjs';
import { button,clean,message } from './cards.mjs';

export function admit(v,me,id,answer,write) {
  requireThat(me.role==='leider','Alleen de leider mag deze ledengegevens wijzigen.',403);
  const L=v.L,row=v.get('members',id),d=row && {...row,id},key='ah:members:'+id+':0:';
  if (!v.current('members',d) || answer==='back') return v.card('members',d);
  const name=clean(d.name,40);
  if (answer==='admit') {
    write([{op:'merge',col:'members',id,data:{approved:true}}]);
    return message(L('join.ok',{name}),L('join.okP'),[],0x277f78);
  }
  if (answer==='refuse') return message(L('join.sure',{name}),L('join.sureP'),[button(L('join.sureYes'),key+'refuseok',4),button(L('join.back'),key+'back')],0xb13c31);
  requireThat(answer==='refuseok','Onbekende reactie.');
  write([{op:'delete',col:'members',id}]);
  return message(L('join.refused',{name}),L('join.gone'),[],0x747b83);
}
