// Webpush zonder extra pakket: versleutelen volgens RFC 8291 (aes128gcm) en ondertekenen volgens RFC 8292 (VAPID).
// De pushdienst van de browser bezorgt de melding, maar kan de inhoud niet lezen.
import { createCipheriv, createECDH, createHash, createPrivateKey, hkdfSync, randomBytes, sign } from 'node:crypto';

const CURVE = 'prime256v1', CONTACT = 'https://www.allytact.com';
const b64 = data => Buffer.from(data).toString('base64url'), raw = text => Buffer.from(String(text), 'base64url');
// Alleen de pushdiensten van bekende browsers. Zo kan niemand de server een ander adres laten bezoeken.
const SERVICES = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/];

export function newKeys() {
  const pair = createECDH(CURVE);
  pair.generateKeys();
  return { pub: b64(pair.getPublicKey()), priv: b64(pair.getPrivateKey()) };
}
export function validSubscription(sub) {
  try {
    const url = new URL(sub.endpoint), point = raw(sub.keys.p256dh);
    return url.protocol === 'https:' && !url.port && !url.username && sub.endpoint.length <= 1000 && SERVICES.some(s => s.test(url.hostname)) &&
      point.length === 65 && point[0] === 4 && raw(sub.keys.auth).length === 16;
  } catch { return false; }
}
export const deviceId = endpoint => createHash('sha256').update(endpoint).digest('hex').slice(0, 12);

export function encrypt(text, { p256dh, auth }, { salt = randomBytes(16), priv } = {}) {
  const local = createECDH(CURVE), browser = raw(p256dh);
  if (priv) local.setPrivateKey(raw(priv)); else local.generateKeys();
  const own = local.getPublicKey(), info = Buffer.concat([Buffer.from('WebPush: info\0'), browser, own]);
  const secret = Buffer.from(hkdfSync('sha256', local.computeSecret(browser), raw(auth), info, 32));
  const derive = (label, size) => Buffer.from(hkdfSync('sha256', secret, salt, Buffer.from(`Content-Encoding: ${label}\0`), size));
  const cipher = createCipheriv('aes-128-gcm', derive('aes128gcm', 16), derive('nonce', 12));
  const head = Buffer.alloc(21);
  salt.copy(head); head.writeUInt32BE(4096, 16); head[20] = own.length;
  return Buffer.concat([head, own, cipher.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
}
export function authorization(endpoint, { pub, priv }, now = Date.now()) {
  const point = raw(pub), key = createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: b64(point.subarray(1, 33)), y: b64(point.subarray(33)), d: priv } });
  const part = o => b64(JSON.stringify(o)), body = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: CONTACT });
  return `vapid t=${body}.${b64(sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }))}, k=${pub}`;
}
// Verstuurt één melding. gone: de browser heeft dit adres ingetrokken. wait: later opnieuw proberen.
export async function sendPush(device, keys, note, { ttl = 3600, urgent = false, fetch = globalThis.fetch, now = Date.now() } = {}) {
  const body = encrypt(JSON.stringify(note), device);
  const r = await fetch(device.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), body, headers: {
    Authorization: authorization(device.endpoint, keys, now), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
    TTL: String(Math.max(0, Math.round(ttl))), Urgency: urgent ? 'high' : 'normal', ...(note.tag ? { Topic: createHash('sha256').update(note.tag).digest('base64url').slice(0, 32) } : {})
  } });
  return { ok: r.ok, gone: r.status === 404 || r.status === 410, wait: r.status === 429 || r.status >= 500, status: r.status };
}
