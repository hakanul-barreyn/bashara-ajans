// Panelin kendi girişi: Google ya da GitHub hesabıyla (OAuth). Cloudflare Access gerektirmez.
// Akış: /giris/google → sağlayıcının onay sayfası → /giris/google/donus → doğrulanmış e-posta → e-posta özeti imzalı çereze
// (ab_kim, 12 saat). E-postanın kendisi çereze de yazılmaz. Ardından iki aşamalı doğrulama (TOTP) gelir.
// Ortam: GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET ve/veya GITHUB_CLIENT_ID + GITHUB_CLIENT_SECRET.

import { b64url, b64urlYaz, hmac, epostaOzeti } from "./kimlik.js";

const enc = new TextEncoder();
const dec = new TextDecoder();
const KIM_SN = 12 * 3600;

export function saglayicilar(env) {
  const L = [];
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) L.push("google");
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) L.push("github");
  return L;
}

async function imzala(env, amac, nesne) {
  const yuk = b64urlYaz(enc.encode(JSON.stringify(nesne)));
  return yuk + "." + b64urlYaz(await hmac(env.PANEL_GIZLI, amac, yuk));
}
async function imzaOku(env, amac, deger) {
  const [yuk, imza] = String(deger || "").split(".");
  if (!yuk || !imza) return null;
  const beklenen = b64urlYaz(await hmac(env.PANEL_GIZLI, amac, yuk));
  if (beklenen.length !== imza.length) return null;
  let fark = 0; for (let i = 0; i < imza.length; i++) fark |= beklenen.charCodeAt(i) ^ imza.charCodeAt(i);
  if (fark) return null;
  try { const v = JSON.parse(dec.decode(b64url(yuk))); return v.exp > Date.now() / 1000 ? v : null; } catch (e) { return null; }
}
function cerez(istek, ad) { const m = (istek.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + ad + "=([^;]+)")); return m && m[1]; }
const cerezYaz = (ad, deger, sn) => ad + "=" + deger + "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" + sn;

// Kimlik çerezi: { h: e-posta özeti, exp }
export async function kimlikOku(env, istek) {
  const v = await imzaOku(env, "kimlik", cerez(istek, "ab_kim"));
  return v && v.h ? v.h : null;
}
export const kimlikSil = () => [cerezYaz("ab_kim", "", 0), cerezYaz("ab_ot", "", 0)];

function yonlendir(konum, cerezler = []) {
  const h = new Headers({ Location: konum, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
  cerezler.forEach((c) => h.append("Set-Cookie", c));
  return new Response(null, { status: 302, headers: h });
}

// /giris/<saglayici>: durum (state) değeri imzalı, 10 dakikalık bir çerezde; dönüşte karşılaştırılır (CSRF'ye karşı)
export async function baslat(env, saglayici, kok) {
  if (!saglayicilar(env).includes(saglayici)) return null;
  const durum = b64urlYaz(crypto.getRandomValues(new Uint8Array(24)));
  const dogrulayici = b64urlYaz(crypto.getRandomValues(new Uint8Array(32)));   // PKCE
  const meydan = b64urlYaz(await crypto.subtle.digest("SHA-256", enc.encode(dogrulayici)));
  const c = await imzala(env, "durum", { s: durum, v: dogrulayici, p: saglayici, exp: Math.floor(Date.now() / 1000) + 600 });
  const donus = kok + "/giris/" + saglayici + "/donus";
  let url;
  if (saglayici === "google") {
    url = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, redirect_uri: donus, response_type: "code", scope: "openid email", state: durum,
      code_challenge: meydan, code_challenge_method: "S256", prompt: "select_account",
    });
  } else {
    url = "https://github.com/login/oauth/authorize?" + new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID, redirect_uri: donus, scope: "user:email", state: durum, allow_signup: "false",
      code_challenge: meydan, code_challenge_method: "S256",
    });
  }
  return yonlendir(url, [cerezYaz("ab_durum", c, 600)]);
}

async function googleEposta(env, kod, donus, dogrulayici, getir) {
  const r = await getir("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: kod, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: donus, grant_type: "authorization_code", code_verifier: dogrulayici }),
  });
  if (!r.ok) return null;
  const j = await r.json();
  // id_token doğrudan Google'dan, gizli anahtarla açılan TLS bağlantısında geldi; içeriği yine de denetlenir
  const p = String(j.id_token || "").split(".");
  if (p.length !== 3) return null;
  let y; try { y = JSON.parse(dec.decode(b64url(p[1]))); } catch (e) { return null; }
  if (y.aud !== env.GOOGLE_CLIENT_ID || !["https://accounts.google.com", "accounts.google.com"].includes(y.iss) || y.exp < Date.now() / 1000) return null;
  return y.email && y.email_verified === true ? String(y.email).toLowerCase() : null;
}
async function githubEposta(env, kod, donus, dogrulayici, getir) {
  const r = await getir("https://github.com/login/oauth/access_token", {
    method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code: kod, redirect_uri: donus, code_verifier: dogrulayici }),
  });
  if (!r.ok) return null;
  const j = await r.json();
  if (!j.access_token) return null;
  const e = await getir("https://api.github.com/user/emails", { headers: { Authorization: "Bearer " + j.access_token, "User-Agent": "alboroto-panel", Accept: "application/vnd.github+json" } });
  if (!e.ok) return null;
  const L = await e.json();
  const x = (Array.isArray(L) ? L : []).find((m) => m.primary && m.verified);
  return x ? String(x.email).toLowerCase() : null;
}

// /giris/<saglayici>/donus → doğrulanmış e-postanın özeti çereze. Döner: { yanit, eposta } (eposta yalnız bildirim için, saklanmaz)
export async function donus(env, saglayici, url, istek, getir = fetch) {
  const d = await imzaOku(env, "durum", cerez(istek, "ab_durum"));
  const temizle = cerezYaz("ab_durum", "", 0);
  if (!d || d.p !== saglayici || !url.searchParams.get("state") || d.s !== url.searchParams.get("state") || !url.searchParams.get("code"))
    return { yanit: yonlendir("/?hata=durum", [temizle]) };
  const donusUrl = url.origin + "/giris/" + saglayici + "/donus";
  const eposta = saglayici === "google"
    ? await googleEposta(env, url.searchParams.get("code"), donusUrl, d.v, getir)
    : await githubEposta(env, url.searchParams.get("code"), donusUrl, d.v, getir);
  if (!eposta) return { yanit: yonlendir("/?hata=saglayici", [temizle]) };
  const ozet = await epostaOzeti(env, eposta);
  const kim = await imzala(env, "kimlik", { h: ozet, exp: Math.floor(Date.now() / 1000) + KIM_SN });
  return { yanit: yonlendir("/", [temizle, cerezYaz("ab_kim", kim, KIM_SN)]), ozet };
}
