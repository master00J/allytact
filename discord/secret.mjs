// Discord-geheimen gaan niet in db.json, logboek, webantwoorden of back-ups.
// Op Windows kan alleen dezelfde Windows-gebruiker de lokale kopie openen.
import { readFileSync,writeFileSync,renameSync,unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const protect=String.raw`Add-Type -AssemblyName System.Security
$ErrorActionPreference="Stop"
$bytes=[Text.Encoding]::UTF8.GetBytes([Console]::In.ReadToEnd())
[Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($bytes,$null,"CurrentUser")))`;
const unprotect=String.raw`Add-Type -AssemblyName System.Security
$ErrorActionPreference="Stop"
$bytes=[Convert]::FromBase64String([Console]::In.ReadToEnd())
[Console]::Write([Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect($bytes,$null,"CurrentUser")))`;
const dpapi=(script,input)=>execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{
  input,encoding:'utf8',windowsHide:true,stdio:['pipe','pipe','pipe'],timeout:10000
});
export function secretStore(dir,env=process.env.DISCORD_TOKEN) {
  const file=join(dir,'discord.token'),win=process.platform==='win32';
  return {
    env:!!env,
    read(){
      if (env) return env.trim();
      let raw;
      try { raw=readFileSync(file,'utf8'); } catch(e) { if(e.code==='ENOENT') return ''; throw e; }
      return win?dpapi(unprotect,raw):raw;
    },
    save(token) {
      if (env) throw new Error('Gebruik de omgevingsvariabele.');
      writeFileSync(file+'.tmp',win?dpapi(protect,token):token,{mode:0o600});
      renameSync(file+'.tmp',file);
    },
    forget() {
      for (const p of [file,file+'.tmp']) {
        try { unlinkSync(p); } catch(e) { if (e.code!=='ENOENT') throw e; }
      }
    }
  };
}
