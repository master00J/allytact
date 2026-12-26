// Ook niet-Latijnse namen blijven intact in de downloads.
import { serverNow } from './clock.js';
export function csv(rows) {
  return '\uFEFF' + rows.map(row => row.map(value => {
    let v = String(value ?? '');
    if (typeof value !== 'number' && /^\s*[=+\-@\t\r]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"','""') + '"';
  }).join(';')).join('\r\n') + '\r\n';
}

const stamp = t => new Date(t).toISOString().replaceAll(/[-:]/g,'').slice(0,15) + 'Z';
const safe = v => String(v ?? '').replaceAll('\\','\\\\').replaceAll(/\r\n?|\n/g,'\\n').replaceAll(/[,;]/g,'\\$&');
function fold(line) {
  let n = 0, out = '';
  for (const ch of line) {
    const size = new TextEncoder().encode(ch).length;
    if (n + size > 75) { out += '\r\n '; n = 1; }
    out += ch;
    n += size;
  }
  return out;
}

export function calendar(items, now = serverNow()) {
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Alliantie HQ//Agenda//NL','CALSCALE:GREGORIAN'];
  for (const item of items) {
    lines.push('BEGIN:VEVENT','UID:' + safe(item.key) + '@alliantie.local','DTSTAMP:' + stamp(now),
      'DTSTART:' + stamp(item.time),'DTEND:' + stamp(item.end || item.time + 600000),
      'SUMMARY:' + safe(item.title),'DESCRIPTION:' + safe(item.detail),'END:VEVENT');
  }
  return [...lines,'END:VCALENDAR',''].map(fold).join('\r\n');
}

export function download(name, data, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: type + ';charset=utf-8' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
