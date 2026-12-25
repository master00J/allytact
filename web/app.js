import {connect} from './client.js';
import {keepJoin,takeJoin} from './join.js';

const id = new URLSearchParams(location.search).get('id');
keepJoin(id);
const client = await connect().catch(()=>null);
if (!id || !client || !await client.session()) {
  location.replace('/account/');
} else {
  globalThis.allytact = {
    prefix:'allytact.'+id+'.', api:(path,body)=>client.api(path,body,id),logout:client.logout,discord:client.discord,join:takeJoin(id)
  };
  client.auth.onAuthStateChange((event,session)=>{
    if (event==='SIGNED_OUT' || !session) location.replace('/account/');
  });
  await import('../public/app.js');
}
