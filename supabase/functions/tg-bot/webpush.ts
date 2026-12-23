// Web Push без сторонних библиотек: VAPID-подпись (ES256) и шифрование aes128gcm (RFC 8291 / RFC 8188).
// Работает на WebCrypto — в Supabase Edge (Deno) и в Node 20+.

const te = new TextEncoder();
export const b64u = (b: ArrayBuffer | Uint8Array) => {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = ""; for (const x of u) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const ub64u = (s: string) => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
};
const cat = (...a: Uint8Array[]): Uint8Array<ArrayBuffer> => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

export type Vapid = { jwk: JsonWebKey; pub: string; subject: string };
export type Sub = { endpoint: string; p256dh: string; auth: string };

// новые ключи VAPID (один раз; хранятся в app_secrets)
export async function makeVapid(subject: string): Promise<Vapid> {
  const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", k.privateKey);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey));
  return { jwk, pub: b64u(raw), subject };
}

async function vapidHeader(endpoint: string, v: Vapid) {
  const aud = new URL(endpoint).origin, exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const enc = (o: unknown) => b64u(te.encode(JSON.stringify(o)));
  const unsigned = `${enc({ typ: "JWT", alg: "ES256" })}.${enc({ aud, exp, sub: v.subject })}`;
  const key = await crypto.subtle.importKey("jwk", { ...v.jwk, key_ops: ["sign"] }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(unsigned)); // r||s, 64 байта
  return `vapid t=${unsigned}.${b64u(sig)}, k=${v.pub}`;
}

async function hkdf(salt: BufferSource, ikm: BufferSource, info: BufferSource, len: number) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}

// шифрование сообщения для подписчика (aes128gcm, одна запись)
export async function encrypt(sub: Sub, payload: Uint8Array<ArrayBuffer>) {
  const uaPub = ub64u(sub.p256dh), authSecret = ub64u(sub.auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, cat(te.encode("WebPush: info\0"), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(payload, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

// отправка; возвращает HTTP-статус (404/410 — подписка больше не действует)
export async function sendPush(sub: Sub, data: unknown, v: Vapid, opts: { ttl?: number; urgency?: string; topic?: string } = {}) {
  const body = await encrypt(sub, te.encode(JSON.stringify(data)));
  const h: Record<string, string> = {
    Authorization: await vapidHeader(sub.endpoint, v), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream",
    TTL: String(opts.ttl ?? 86400), Urgency: opts.urgency || "normal",
  };
  if (opts.topic) h.Topic = opts.topic.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
  const r = await fetch(sub.endpoint, { method: "POST", headers: h, body });
  return r.status;
}
