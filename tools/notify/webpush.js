// Web Push with nothing but the built-in crypto: RFC 8291 for the message, RFC 8292 for who sends it.
// Only the device can open the message; Apple, Google and Mozilla carry it without being able to read it.
const utf = s => new TextEncoder().encode(s), glue = (...l) => { const o = new Uint8Array(l.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of l) { o.set(a, i); i += a.length; } return o; };
export const to64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const EC = name => ({ name, namedCurve: 'P-256' });
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));

export async function newKeys() {
  const k = await crypto.subtle.generateKey(EC('ECDSA'), true, ['sign', 'verify']);
  return { pub: to64(await crypto.subtle.exportKey('raw', k.publicKey)), priv: await crypto.subtle.exportKey('jwk', k.privateKey) };
}
export async function seal(text, { p256dh, auth }, given = {}) {
  const pair = given.pair || await crypto.subtle.generateKey(EC('ECDH'), true, ['deriveBits']), salt = given.salt || crypto.getRandomValues(new Uint8Array(16));
  const theirs = from64(p256dh), ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), one = new Uint8Array([1]);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, EC('ECDH'), false, []) }, pair.privateKey, 256));
  const ikm = await hmac(await hmac(from64(auth), shared), glue(utf('WebPush: info\0'), theirs, ours, one)), prk = await hmac(salt, ikm);
  const key = (await hmac(prk, glue(utf('Content-Encoding: aes128gcm\0'), one))).slice(0, 16), iv = (await hmac(prk, glue(utf('Content-Encoding: nonce\0'), one))).slice(0, 12);
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']), glue(utf(text), new Uint8Array([2]))));
  return glue(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, box);
}
export async function signedBy(keys, endpoint, contact, ms) {
  const part = o => to64(utf(JSON.stringify(o))), body = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(ms / 1000) + 43200, sub: contact })}`;
  const key = await crypto.subtle.importKey('jwk', keys.priv, EC('ECDSA'), false, ['sign']);
  return `vapid t=${body}.${to64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf(body)))}, k=${keys.pub}`;
}
