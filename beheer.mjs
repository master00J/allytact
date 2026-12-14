import { readFile, writeFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { execFile } from 'node:child_process';

const root = dirname(fileURLToPath(import.meta.url));
const data = process.env.DATA_DIR || join(root,'data');

async function herstel() {
  const db = JSON.parse(await readFile(join(data,'db.json'),'utf8'));
  const leader = Object.entries(db.docs.members).find(([id,d]) => !d.del && d.data.approved && d.data.role === 'leider' && (!process.argv[3] || id === process.argv[3]));
  if (!leader) throw new Error('Geen actief leidersprofiel gevonden.');
  const code = randomBytes(12).toString('hex').toUpperCase();
  const hash = createHash('sha256').update(code).digest('hex');
  await writeFile(join(data,'herstel.json'),JSON.stringify({memberId:leader[0],hash,until:Date.now()+15*60000}),{mode:0o600});
  console.log('Eenmalige herstelcode voor '+leader[1].data.name+' (15 minuten geldig)\n\n'+code+'\n');
  console.log('Open de lokale tool en klik op Al lid? Vul deze code in en kies Koppelen.');
  console.log('Deel de code met niemand. Bewaar daarna een persoonlijke inlogsleutel.');
}

async function stopLocal() {
  const port=Number(process.env.PORT ?? 38951);
  const base='http://127.0.0.1:'+port;
  const status=await fetch(base+'/api/state',{signal:AbortSignal.timeout(2000),redirect:'error'}).catch(()=>null);
  if (!status) { console.log('De lokale server staat al uit.');return; }
  if ((await status.json()).tool!=='alliantie-hq') throw new Error('Op deze poort draait een andere toepassing.');
  const proof=randomBytes(32).toString('hex');
  const hash=createHash('sha256').update(proof).digest('hex');
  const file=join(data,'stop-'+port+'.json');
  await writeFile(file,JSON.stringify({hash,until:Date.now()+15000}),{mode:0o600});
  try {
    const response=await fetch(base+'/api/stop',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({proof}),signal:AbortSignal.timeout(3000),redirect:'error'});
    if (!response.ok) throw new Error('Stoppen is mislukt. Controleer of de server vanuit dezelfde projectmap draait.');
    await response.json();
    console.log('De lokale server wordt afgesloten.');
  } finally { await unlink(file).catch(()=>{}); }
}

async function startLocal() {
  process.env.HOST = '127.0.0.1';
  const base = 'http://127.0.0.1:' + Number(process.env.PORT ?? 38951);
  let running = false;
  try {
    const response = await fetch(base+'/api/state',{signal:AbortSignal.timeout(1500),redirect:'error'});
    running = (await response.json()).tool === 'alliantie-hq';
  } catch { }
  if (!running) {
    const {start} = await import('./server.mjs');
    await start();
    console.log('Laat dit venster open. Druk op Ctrl+C om de server te stoppen.');
  }
  if (process.platform === 'win32') {
    execFile('rundll32.exe',['url.dll,FileProtocolHandler',base],{windowsHide:true},err => {
      if (err) console.log('Open zelf '+base);
    });
  }
}
try {
  if (process.argv[2] === 'herstel') await herstel();
  else if (process.argv[2] === 'start') await startLocal();
  else if (process.argv[2] === 'stop') await stopLocal();
  else throw new Error('Kies start, stop of herstel.');
} catch (e) {
  console.error(e.code === 'ENOENT' ? 'Richt eerst de alliantie in.' : e.code === 'EADDRINUSE' ? 'De poort is bezet. Sluit de andere server of kies een eigen PORT.' : e.message);
  process.exitCode = 1;
}
