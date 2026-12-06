// GitHub erişimi. Site deposu (GH_REPO) herkese açık: panel ondan yalnız okur (veri, gorsel ve main dalları) ve hızlı yayını
// tetikler. Panelin kendi verisi (taslaklar, kişi listesi, kayıt, kararlar) GİZLİ ayrı depoda durur: PANEL_REPO, main dalı.
// GH_TOKEN: yalnız bu iki depo için; site deposunda içerik okuma + Actions, panel deposunda içerik yazma yetkili ince ayarlı anahtar.

const PANEL_DALI = "panel";   // çağıranlar için takma ad: "panel" = gizli panel deposunun main dalı

function hedef(env, dal) { return dal === PANEL_DALI ? { repo: env.PANEL_REPO, ref: "main" } : { repo: env.GH_REPO, ref: dal }; }

export function gh(env, yol, secenek = {}, getir = fetch, repo = null) {
  return getir("https://api.github.com/repos/" + (repo || env.GH_REPO) + yol, {
    ...secenek,
    headers: {
      Authorization: "Bearer " + env.GH_TOKEN, "User-Agent": "alboroto-panel", "X-GitHub-Api-Version": "2022-11-28",
      Accept: secenek.ham ? "application/vnd.github.raw+json" : "application/vnd.github+json", ...(secenek.headers || {}),
    },
  });
}

function b64(s) {
  const b = new TextEncoder().encode(s); let t = "";
  for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(t);
}
function b64Oku(s) { return new TextDecoder().decode(Uint8Array.from(atob(String(s).replace(/\n/g, "")), (c) => c.charCodeAt(0))); }

// Kısa ömürlü önbellek: aynı isteğin içinde ve birkaç saniye boyunca aynı dosyayı tekrar çekmemek için
const ONBELLEK = new Map();

export async function oku(env, yol, dal = PANEL_DALI, varsayilan = null, sure = 0) {
  const a = dal + ":" + yol, o = ONBELLEK.get(a);
  if (sure && o && Date.now() - o.t < sure) return o.v;
  const h = hedef(env, dal);
  const r = await gh(env, "/contents/" + yol.split("/").map(encodeURIComponent).join("/") + "?ref=" + h.ref, { ham: true }, fetch, h.repo);
  if (r.status === 404) return varsayilan;
  if (!r.ok) throw new Error("GitHub okuma hatası " + r.status + " (" + yol + ")");
  const v = JSON.parse(await r.text());
  if (sure) ONBELLEK.set(a, { t: Date.now(), v });
  return v;
}

// Oku-değiştir-yaz; aynı anda başka bir yazma olursa (409/422) üç kez yeniden dener. degistir(v) yeni değeri döndürür
// ya da undefined döndürerek yazmayı iptal eder.
export async function guncelle(env, yol, varsayilan, degistir, mesaj) {
  for (let deneme = 0; deneme < 4; deneme++) {
    const r = await gh(env, "/contents/" + yol.split("/").map(encodeURIComponent).join("/") + "?ref=main", {}, fetch, env.PANEL_REPO);
    let v = varsayilan, sha;
    if (r.ok) { const j = await r.json(); sha = j.sha; v = JSON.parse(b64Oku(j.content)); }
    else if (r.status !== 404) throw new Error("GitHub okuma hatası " + r.status);
    const yeni = await degistir(structuredClone(v));
    if (yeni === undefined) return v;
    const p = await gh(env, "/contents/" + yol.split("/").map(encodeURIComponent).join("/"), {
      method: "PUT",
      body: JSON.stringify({
        message: "Panel: " + mesaj, content: b64(JSON.stringify(yeni, null, 1) + "\n"), branch: "main", ...(sha ? { sha } : {}),
        committer: { name: "alboroto-panel", email: "panel@users.noreply.github.com" },
      }),
    }, fetch, env.PANEL_REPO);
    if (p.ok) { ONBELLEK.delete(PANEL_DALI + ":" + yol); return yeni; }
    if (p.status !== 409 && p.status !== 422) throw new Error("GitHub yazma hatası " + p.status);
  }
  throw new Error("Aynı anda başka bir değişiklik yazıldı; yeniden deneyin.");
}

export async function listele(env, klasor) {
  const r = await gh(env, "/contents/" + klasor + "?ref=main", {}, fetch, env.PANEL_REPO);
  if (r.status === 404) return [];
  if (!r.ok) throw new Error("GitHub listeleme hatası " + r.status);
  return (await r.json()).filter((x) => x.type === "file" && x.name.endsWith(".json")).map((x) => x.name);
}

// Siteyi toplama turunu beklemeden yeniden yayınlar (hizli-yayin.yml: veri çekmez, 1-2 dakika).
export async function yayinla(env) {
  const r = await gh(env, "/actions/workflows/hizli-yayin.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: "main" }) });
  return r.ok || r.status === 204;
}
