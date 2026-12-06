// Panel kimlik katmanı. Üç kapı üst üste:
//  1. Cloudflare Access (izinli e-posta + tek kullanımlık kod). Worker Access'in imzalı jetonunu ayrıca doğrular.
//  2. Kişi listesi: e-posta panelde hiç saklanmaz; PANEL_GIZLI ile HMAC'i alınır, kisiler.json bu özetle tutulur.
//     Listede olmayan biri Access'i geçse bile içeri giremez.
//  3. İki aşamalı doğrulama (TOTP, Google Authenticator / Aegis vb.). Gizli anahtar AES-GCM ile şifreli saklanır.
// Başarılı girişten sonra 12 saatlik imzalı oturum çerezi (ab_ot) verilir; Access kimliğine bağlıdır.

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64url(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); }
export function b64urlYaz(b) { let t = ""; const u = new Uint8Array(b); for (let i = 0; i < u.length; i++) t += String.fromCharCode(u[i]); return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }

// ---------------------------------------------------------------- 1. Access jetonu
let ANAHTARLAR = null, ANAHTAR_ZAMAN = 0;
export async function accessEposta(istek, env, getir = fetch) {
  if (!env.ACCESS_TEAM || !env.ACCESS_AUD) return null;
  let jeton = istek.headers.get("Cf-Access-Jwt-Assertion");
  if (!jeton) { const m = (istek.headers.get("Cookie") || "").match(/(?:^|;\s*)CF_Authorization=([^;]+)/); jeton = m && m[1]; }
  if (!jeton) return null;
  const p = jeton.split(".");
  if (p.length !== 3) return null;
  let bas, yuk;
  try { bas = JSON.parse(dec.decode(b64url(p[0]))); yuk = JSON.parse(dec.decode(b64url(p[1]))); } catch (e) { return null; }
  if (bas.alg !== "RS256") return null;
  const takim = String(env.ACCESS_TEAM).replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (yuk.iss !== "https://" + takim) return null;
  const aud = Array.isArray(yuk.aud) ? yuk.aud : [yuk.aud];
  if (!aud.includes(env.ACCESS_AUD)) return null;
  const simdi = Date.now() / 1000;
  if (!yuk.exp || yuk.exp < simdi || (yuk.nbf && yuk.nbf > simdi + 60)) return null;
  if (!ANAHTARLAR || Date.now() - ANAHTAR_ZAMAN > 3600e3 || !ANAHTARLAR.some((k) => k.kid === bas.kid)) {
    const r = await getir("https://" + takim + "/cdn-cgi/access/certs");
    if (!r.ok) return null;
    ANAHTARLAR = (await r.json()).keys || []; ANAHTAR_ZAMAN = Date.now();
  }
  const jwk = ANAHTARLAR.find((k) => k.kid === bas.kid);
  if (!jwk) return null;
  const anahtar = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const tamam = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", anahtar, b64url(p[2]), enc.encode(p[0] + "." + p[1]));
  return tamam && yuk.email ? String(yuk.email).trim().toLowerCase() : null;
}

// ---------------------------------------------------------------- 2. özet ve anahtarlar
async function hmacAnahtar(gizli, amac) {
  return crypto.subtle.importKey("raw", enc.encode(amac + ":" + gizli), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
export async function hmac(gizli, amac, metin) {
  return new Uint8Array(await crypto.subtle.sign("HMAC", await hmacAnahtar(gizli, amac), enc.encode(metin)));
}
// e-postanın kalıcı özeti: kisiler.json'daki anahtar. Geri çevrilemez; PANEL_GIZLI olmadan hesaplanamaz.
export async function epostaOzeti(env, eposta) {
  return b64urlYaz(await hmac(env.PANEL_GIZLI, "kisi", String(eposta).trim().toLowerCase())).slice(0, 32);
}
async function aesAnahtar(env) {
  const ham = await crypto.subtle.digest("SHA-256", enc.encode("totp:" + env.PANEL_GIZLI));
  return crypto.subtle.importKey("raw", ham, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
export async function sifrele(env, metin) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const s = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesAnahtar(env), enc.encode(metin));
  return b64urlYaz(iv) + "." + b64urlYaz(s);
}
export async function coz(env, kapali) {
  const [iv, s] = String(kapali || "").split(".");
  if (!iv || !s) return null;
  try { return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64url(iv) }, await aesAnahtar(env), b64url(s))); } catch (e) { return null; }
}

// ---------------------------------------------------------------- 3. TOTP (RFC 6238: SHA-1, 30 sn, 6 hane)
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function b32Yaz(b) {
  let bit = 0, deger = 0, t = "";
  for (const x of b) { deger = (deger << 8) | x; bit += 8; while (bit >= 5) { t += B32[(deger >>> (bit - 5)) & 31]; bit -= 5; } }
  if (bit > 0) t += B32[(deger << (5 - bit)) & 31];
  return t;
}
export function b32Oku(s) {
  s = String(s).toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bit = 0, deger = 0; const out = [];
  for (const c of s) { deger = (deger << 5) | B32.indexOf(c); bit += 5; if (bit >= 8) { out.push((deger >>> (bit - 8)) & 255); bit -= 8; } }
  return new Uint8Array(out);
}
export function yeniTotpGizli() { return b32Yaz(crypto.getRandomValues(new Uint8Array(20))); }
export async function totpKod(gizli, adim) {
  const sayac = new Uint8Array(8); let a = adim;
  for (let i = 7; i >= 0; i--) { sayac[i] = a & 255; a = Math.floor(a / 256); }
  const k = await crypto.subtle.importKey("raw", b32Oku(gizli), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", k, sayac));
  const o = h[19] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1e6).padStart(6, "0");
}
// ±1 adım (30 sn) saat kayması kabul. Kullanılan adım döner (aynı kodun ikinci kez kullanılmasını engellemek için).
export async function totpDogrula(gizli, kod, simdi = Date.now()) {
  kod = String(kod || "").replace(/\D/g, "");
  if (kod.length !== 6) return null;
  const adim = Math.floor(simdi / 30000);
  for (const d of [0, -1, 1]) if ((await totpKod(gizli, adim + d)) === kod) return adim + d;
  return null;
}

// ---------------------------------------------------------------- oturum çerezi
const OTURUM_SN = 12 * 3600;
export async function oturumYaz(env, ozet, simdi = Date.now()) {
  const yuk = b64urlYaz(enc.encode(JSON.stringify({ h: ozet, exp: Math.floor(simdi / 1000) + OTURUM_SN })));
  return yuk + "." + b64urlYaz(await hmac(env.PANEL_GIZLI, "oturum", yuk));
}
export async function oturumOku(env, istek, ozet, simdi = Date.now()) {
  const m = (istek.headers.get("Cookie") || "").match(/(?:^|;\s*)ab_ot=([^;]+)/);
  if (!m) return false;
  const [yuk, imza] = m[1].split(".");
  if (!yuk || !imza) return false;
  const k = await hmacAnahtar(env.PANEL_GIZLI, "oturum");
  let gecerli = false;
  try { gecerli = await crypto.subtle.verify("HMAC", k, b64url(imza), enc.encode(yuk)); } catch (e) { return false; }
  if (!gecerli) return false;
  let v; try { v = JSON.parse(dec.decode(b64url(yuk))); } catch (e) { return false; }
  return v.h === ozet && v.exp > simdi / 1000;
}
export function oturumCerezi(deger, sil = false) {
  return "ab_ot=" + (sil ? "" : deger) + "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" + (sil ? 0 : OTURUM_SN);
}

// ---------------------------------------------------------------- deneme sınırı (veri merkezi başına, Cache API ile)
// 15 dakikada 6 hatalı kod: kişi o pencere boyunca kilitlenir.
export async function denemeSay(anahtar, artir) {
  const c = (typeof caches !== "undefined" && caches.default) || null;
  if (!c) return 0;
  const url = "https://panel-sinir.invalid/" + encodeURIComponent(anahtar);
  const r = await c.match(url);
  let n = r ? +(await r.text()) || 0 : 0;
  if (artir) { n += 1; await c.put(url, new Response(String(n), { headers: { "Cache-Control": "max-age=900" } })); }
  return n;
}
