// Alboroto yazı işleri paneli: panel.alborotonews.com (Cloudflare Worker). Kod açık; güvenlik anahtarların gizliliğine dayanır.
//
// Kapılar: Google ya da GitHub hesabıyla giriş (giris.js) → kişi listesi (e-posta özeti) → iki aşamalı doğrulama (TOTP,
// kimlik.js) → 12 saatlik oturum. Cloudflare Access gerekmez.
// Roller: yazar (kendi taslakları), editor (yayın, fotoğraf onayı, karşılaştırma, dosyalar), yonetici (+ kişiler).
// Yazma: yalnız GİZLİ panel deposuna (PANEL_REPO) JSON. Site deposu herkese açık olduğu için taslaklar oraya yazılmaz; yayın
// sırasında iş akışı gizli depoyu okur, yayındaki yazıları siteye basar (toplayici/panel_uygula.py) ve gerisini atar.
// Panel e-posta saklamaz; kayıtta rumuz durur.
//
// Ortam (gizli): GH_TOKEN, PANEL_GIZLI (en az 32 karakter rastgele), YONETICI_EPOSTA (ilk yönetici),
// GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET ve/veya GITHUB_CLIENT_ID + GITHUB_CLIENT_SECRET.
// İsteğe bağlı: TG_TOKEN + TG_SOHBET (yeni girişte Telegram bildirimi). wrangler.toml: GH_REPO, PANEL_REPO, SITE.

import * as K from "./kimlik.js";
import * as G from "./github.js";
import * as GR from "./giris.js";
import SAYFA from "./ui/sayfa.html.txt";
import ISTEMCI from "./ui/istemci.js.txt";

const ROL_SIRA = { yazar: 1, editor: 2, yonetici: 3 };
const ROL_AD = { yazar: "Yazar", editor: "Editör", yonetici: "Yönetici" };

// ---------------------------------------------------------------- yanıtlar
const GUVENLIK = {
  "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()", "Cross-Origin-Opener-Policy": "same-origin",
  "Strict-Transport-Security": "max-age=31536000",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: https://raw.githubusercontent.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
function yanit(govde, kod, tur, ek = {}) {
  const h = new Headers({ "Content-Type": tur, ...GUVENLIK });
  for (const [a, v] of Object.entries(ek)) (Array.isArray(v) ? v : [v]).forEach((x) => h.append(a, x));
  return new Response(govde, { status: kod, headers: h });
}
const json = (v, kod = 200, ek = {}) => yanit(JSON.stringify(v), kod, "application/json; charset=utf-8", ek);
class Hata extends Error { constructor(m, kod = 400) { super(m); this.kod = kod; } }

// ---------------------------------------------------------------- metin temizliği
const KONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g;
function metin(v, enCok, zorunlu = false, cokSatir = false) {
  if (v == null || v === "") { if (zorunlu) throw new Hata("Eksik alan"); return ""; }
  if (typeof v !== "string") throw new Hata("Geçersiz alan");
  let s = v.replace(KONTROL, "");
  s = cokSatir ? s.replace(/\r\n?/g, "\n") : s.replace(/[\r\n\t]+/g, " ");
  s = s.trim();
  if (s.length > enCok) throw new Hata("Metin çok uzun (en çok " + enCok + " karakter)");
  if (zorunlu && !s) throw new Hata("Eksik alan");
  return s;
}
function guvenliUrl(u) {
  u = metin(u, 600);
  if (!u) return "";
  let x; try { x = new URL(u); } catch (e) { throw new Hata("Geçersiz bağlantı"); }
  if (x.protocol !== "https:" && x.protocol !== "http:") throw new Hata("Bağlantı http(s) olmalı");
  return x.toString();
}
const TR = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
function adres(s) {
  return String(s).toLowerCase().replace(/[çğıİöşüâîû]/g, (c) => TR[c] || c).normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70).replace(/-+$/, "") || "yazi";
}
const kimlikUret = () => crypto.randomUUID().replace(/-/g, "").slice(0, 12);

// ---------------------------------------------------------------- kişiler
async function kisiBul(env, ozet) {
  const liste = await G.oku(env, "kisiler.json", "panel", {}, 5000);
  let kisi = liste[ozet];
  if (!kisi && env.YONETICI_EPOSTA && ozet === (await K.epostaOzeti(env, env.YONETICI_EPOSTA)))
    kisi = { rumuz: "yönetici", rol: "yonetici", durum: "aktif", ilk: true };
  if (!kisi || kisi.durum !== "aktif") return null;
  return { ozet, ...kisi };
}
function yetki(kisi, rol) { if ((ROL_SIRA[kisi.rol] || 0) < ROL_SIRA[rol]) throw new Hata("Bu işlem için yetkin yok", 403); }

async function kaydet(env, kisi, tur, hedef, ayrinti) {
  await G.guncelle(env, "kayit.json", [], (L) => {
    L.push({ zaman: new Date().toISOString(), rumuz: kisi.rumuz, rol: kisi.rol, tur, hedef: hedef || null, ayrinti: ayrinti || null });
    return L.slice(-1500);
  }, tur);
}
async function telegram(env, mesaj) {
  if (!env.TG_TOKEN || !env.TG_SOHBET) return;
  try {
    await fetch("https://api.telegram.org/bot" + env.TG_TOKEN + "/sendMessage", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: env.TG_SOHBET, text: mesaj }),
    });
  } catch (e) { /* bildirim gitmese de giriş sürer */ }
}

// ---------------------------------------------------------------- giriş ve iki aşamalı doğrulama
async function totpKur(env, kisi) {
  if (kisi.totp) throw new Hata("İki aşamalı doğrulama zaten kurulu. Sıfırlamak için yöneticiye başvur.");
  const gizli = K.yeniTotpGizli();
  const kapali = await K.sifrele(env, gizli);
  await G.guncelle(env, "kisiler.json", {}, (L) => {
    const x = L[kisi.ozet] || { rumuz: kisi.rumuz, rol: kisi.rol, durum: "aktif", eklendi: new Date().toISOString().slice(0, 10) };
    if (x.totp) return undefined;
    x.totp_bekleyen = kapali;
    L[kisi.ozet] = x; return L;
  }, "iki aşamalı doğrulama kurulumu başladı");
  const etiket = encodeURIComponent("Alboroto panel:" + kisi.rumuz);
  return { gizli, uri: "otpauth://totp/" + etiket + "?secret=" + gizli + "&issuer=Alboroto&algorithm=SHA1&digits=6&period=30" };
}
async function totpGiris(env, kisi, kod, istek) {
  const sinir = "totp:" + kisi.ozet;
  if ((await K.denemeSay(sinir, false)) >= 6) throw new Hata("Çok fazla hatalı kod. 15 dakika sonra yeniden dene.", 429);
  const kurulum = !kisi.totp;
  const gizli = await K.coz(env, kurulum ? kisi.totp_bekleyen : kisi.totp);
  if (!gizli) throw new Hata(kurulum ? "Önce kurulumu başlat." : "Doğrulama bilgisi okunamadı; yöneticiye başvur.");
  const adim = await K.totpDogrula(gizli, kod);
  if (adim == null || (kisi.totp_adim && adim <= kisi.totp_adim)) { await K.denemeSay(sinir, true); throw new Hata("Kod yanlış ya da kullanılmış.", 401); }
  await G.guncelle(env, "kisiler.json", {}, (L) => {
    const x = L[kisi.ozet] || { rumuz: kisi.rumuz, rol: kisi.rol, durum: "aktif", eklendi: new Date().toISOString().slice(0, 10) };
    if (kurulum) { x.totp = x.totp_bekleyen; delete x.totp_bekleyen; }
    x.totp_adim = adim; x.son_giris = new Date().toISOString().slice(0, 16);
    L[kisi.ozet] = x; return L;
  }, kurulum ? "iki aşamalı doğrulama kuruldu" : "giriş");
  const ulke = (istek.cf && istek.cf.country) || "?";
  await telegram(env, "Alboroto panel: " + kisi.rumuz + " (" + ROL_AD[kisi.rol] + ") giriş yaptı · " + ulke);
  return K.oturumCerezi(await K.oturumYaz(env, kisi.ozet));
}

// ---------------------------------------------------------------- yazılar
const YAZI_TUR = ["haber", "analiz", "gorus", "dosya"];
function yaziTemizle(g) {
  return {
    baslik: metin(g.baslik, 200, true), baslik_en: metin(g.baslik_en, 200), spot: metin(g.spot, 400),
    govde: metin(g.govde, 40000, true, true), tur: YAZI_TUR.includes(g.tur) ? g.tur : "haber",
    kaynaklar: (Array.isArray(g.kaynaklar) ? g.kaynaklar : []).slice(0, 20).map((k) => ({ ad: metin(k && k.ad, 160), url: guvenliUrl(k && k.url) })).filter((k) => k.ad || k.url),
    imza: metin(g.imza, 80),
  };
}
async function yaziOku(env, id) {
  if (!/^[a-f0-9]{12}$/.test(id || "")) throw new Hata("Geçersiz yazı");
  const y = await G.oku(env, "yazilar/" + id + ".json", "panel");
  if (!y) throw new Hata("Yazı bulunamadı", 404);
  return y;
}
function yaziGorebilir(kisi, y) { return ROL_SIRA[kisi.rol] >= 2 || y.sahip === kisi.ozet; }
async function yazilar(env, kisi) {
  const adlar = await G.listele(env, "yazilar");
  const L = await Promise.all(adlar.slice(-300).map((a) => G.oku(env, "yazilar/" + a, "panel", null, 20000).catch(() => null)));
  return L.filter((y) => y && y.durum !== "silindi" && yaziGorebilir(kisi, y)).map((y) => ({
    id: y.id, baslik: y.baslik, tur: y.tur, durum: y.durum, yazar: y.yazar, guncelleme: y.guncelleme, yayin: y.yayin || null, adres: y.adres,
    benim: y.sahip === kisi.ozet,
  })).sort((a, b) => String(b.guncelleme).localeCompare(String(a.guncelleme)));
}
async function yaziIslem(env, kisi, g) {
  const simdi = new Date().toISOString();
  if (g.islem === "olustur") {
    const v = yaziTemizle(g), id = kimlikUret();
    const y = { id, ...v, durum: "taslak", yazar: kisi.rumuz, sahip: kisi.ozet, olusturma: simdi, guncelleme: simdi, notlar: [], surum: 1 };
    await G.guncelle(env, "yazilar/" + id + ".json", null, () => y, "yeni taslak");
    await kaydet(env, kisi, "yazi_olustur", id, v.baslik.slice(0, 80));
    return { yazi: y };
  }
  const y0 = await yaziOku(env, g.id);
  if (!yaziGorebilir(kisi, y0)) throw new Hata("Bu yazıya erişimin yok", 403);
  const editor = ROL_SIRA[kisi.rol] >= 2;
  const izin = {
    kaydet: () => editor || ["taslak", "reddedildi"].includes(y0.durum),
    gonder: () => ["taslak", "reddedildi"].includes(y0.durum),
    geri_cek: () => y0.durum === "incelemede" && (y0.sahip === kisi.ozet || editor),
    yayinla: () => editor && ["incelemede", "taslak", "kaldirildi"].includes(y0.durum),
    reddet: () => editor && y0.durum === "incelemede",
    kaldir: () => editor && y0.durum === "yayinda",
    not: () => true,
    sil: () => (y0.sahip === kisi.ozet || ROL_SIRA[kisi.rol] >= 3) && y0.durum !== "yayinda",
  }[g.islem];
  if (!izin || !izin()) throw new Hata("Bu yazıda bu işlem yapılamaz", 403);
  if (["kaldir", "sil"].includes(g.islem) && g.onay !== y0.baslik.slice(0, 20)) throw new Hata("Onay için başlığın ilk 20 karakterini yaz.");
  if (g.islem === "sil") {
    await G.guncelle(env, "yazilar/" + y0.id + ".json", null, (y) => ({ ...y, durum: "silindi", guncelleme: simdi }), "yazı silindi");
    await kaydet(env, kisi, "yazi_sil", y0.id);
    return { tamam: true };
  }
  const yeni = await G.guncelle(env, "yazilar/" + y0.id + ".json", null, (y) => {
    if (!y) throw new Hata("Yazı bulunamadı", 404);
    if (g.surum && y.surum !== g.surum) throw new Hata("Yazı sen düzenlerken değişti. Sayfayı yenileyip yeniden dene.", 409);
    if (g.islem === "kaydet") Object.assign(y, yaziTemizle(g));
    if (g.islem === "gonder") { if (g.baslik) Object.assign(y, yaziTemizle(g)); y.durum = "incelemede"; }
    if (g.islem === "geri_cek") y.durum = "taslak";
    if (g.islem === "yayinla") {
      if (g.baslik) Object.assign(y, yaziTemizle(g));
      y.durum = "yayinda"; y.yayin = y.yayin || simdi; y.onaylayan = kisi.rumuz;
      y.adres = y.adres || adres(y.baslik) + "-" + y.id.slice(0, 4);
    }
    if (g.islem === "reddet") { y.durum = "reddedildi"; }
    if (g.islem === "kaldir") { y.durum = "kaldirildi"; }
    if (g.islem === "reddet" || g.islem === "not") {
      const n = metin(g.not, 1500, g.islem === "not", true);
      if (n) y.notlar = (y.notlar || []).concat({ rumuz: kisi.rumuz, metin: n, zaman: simdi }).slice(-50);
    }
    y.guncelleme = simdi; y.surum = (y.surum || 1) + 1;
    return y;
  }, "yazı " + g.islem);
  await kaydet(env, kisi, "yazi_" + g.islem, y0.id, yeni.baslik.slice(0, 80));
  if (["yayinla", "kaldir"].includes(g.islem) || (g.islem === "kaydet" && yeni.durum === "yayinda")) await G.yayinla(env);
  return { yazi: yeni };
}

// ---------------------------------------------------------------- fotoğraf onayı (bulanıklaştırılmış insanlı fotoğraflar)
async function fotolar(env) {
  const [b, o] = await Promise.all([G.oku(env, "banka/banka.json", "gorsel", { gorseller: [] }, 60000), G.oku(env, "foto-onay.json", "panel", { onay: [], red: [] })]);
  const karar = new Set([...(o.onay || []), ...(o.red || [])]);
  const ham = "https://raw.githubusercontent.com/" + env.GH_REPO + "/gorsel/";
  return {
    bekleyen: (b.gorseller || []).filter((g) => g.tur === "bulanik" && !karar.has(g.id)).slice(0, 60)
      .map((g) => ({ id: g.id, src: ham + g.yol, ac: g.ac, atif: g.atif, yer: g.yer, sayfa: g.sayfa })),
    onayli: (o.onay || []).length,
  };
}
async function fotoKarar(env, kisi, g) {
  yetki(kisi, "editor");
  const id = metin(g.id, 40, true);
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Hata("Geçersiz fotoğraf");
  const onay = g.karar === "onay";
  await G.guncelle(env, "foto-onay.json", { onay: [], red: [] }, (o) => {
    o.onay = (o.onay || []).filter((x) => x !== id); o.red = (o.red || []).filter((x) => x !== id);
    (onay ? o.onay : o.red).push(id); return o;
  }, "fotoğraf " + (onay ? "onaylandı" : "reddedildi"));
  await kaydet(env, kisi, onay ? "foto_onay" : "foto_red", id);
  if (onay) await G.yayinla(env);
  return { tamam: true };
}

// ---------------------------------------------------------------- haber karşılaştırmaları
async function haberAra(env, q) {
  q = metin(q, 80).toLocaleLowerCase("tr");
  const [akis, kaynaklar] = await Promise.all([G.oku(env, "data/haberler-akis.json", "veri", { haberler: [] }, 600000), G.oku(env, "kaynaklar.json", "main", [], 3600000)]);
  const ad = {}; kaynaklar.forEach((k) => { ad[k.id] = k.ad; });
  const S = (akis.haberler || []).filter((h) => !q || ((h.baslik_tr || "") + " " + (h.baslik_orj || "")).toLocaleLowerCase("tr").includes(q));
  return S.slice(0, 40).map((h) => ({ id: h.id, kaynak: h.kaynak, kaynak_ad: ad[h.kaynak] || "", tr: h.baslik_tr || "", orj: h.baslik_orj || "", url: h.url, tarih: h.tarih }));
}
async function karsilastirmaIslem(env, kisi, g) {
  yetki(kisi, "editor");
  const simdi = new Date();
  if (g.islem === "olustur") {
    const ids = (Array.isArray(g.haberler) ? g.haberler : []).slice(0, 4);
    if (ids.length < 2) throw new Hata("En az iki başlık seç.");
    const akis = await G.oku(env, "data/haberler-akis.json", "veri", { haberler: [] }, 600000);
    const H = {}; (akis.haberler || []).forEach((h) => { H[h.id] = h; });
    const satirlar = ids.map((i) => H[i]).filter(Boolean).map((h) => ({ h: h.id, k: h.kaynak, tr: h.baslik_tr || "", en: h.baslik_en || "", orj: h.baslik_orj || "", url: h.url, t: h.tarih }));
    if (satirlar.length < 2) throw new Hata("Seçilen haberler artık akışta değil.");
    const saat = Math.min(72, Math.max(1, +g.saat || 12));
    const k = { id: kimlikUret(), satirlar, not: metin(g.not, 300), not_en: metin(g.not_en, 300), manset: !!g.manset,
      baslangic: simdi.toISOString(), bitis: new Date(simdi.getTime() + saat * 3600e3).toISOString(), hazirlayan: kisi.rumuz };
    await G.guncelle(env, "karsilastirmalar.json", [], (L) => { L.push(k); return L.slice(-300); }, "karşılaştırma");
    await kaydet(env, kisi, "karsilastirma_olustur", k.id, satirlar.map((s) => s.tr || s.orj).join(" | ").slice(0, 160));
    await G.yayinla(env);
    return { karsilastirma: k };
  }
  if (g.islem === "bitir") {
    const id = metin(g.id, 20, true);
    await G.guncelle(env, "karsilastirmalar.json", [], (L) => { const x = L.find((y) => y.id === id); if (!x) throw new Hata("Bulunamadı", 404); x.bitis = simdi.toISOString(); return L; }, "karşılaştırma bitti");
    await kaydet(env, kisi, "karsilastirma_bitir", id);
    await G.yayinla(env);
    return { tamam: true };
  }
  if (g.islem === "manset_reddet") {
    const cift = metin(g.cift, 40, true);
    if (!/^[a-f0-9]{6,20}\|[a-f0-9]{6,20}$/.test(cift)) throw new Hata("Geçersiz çift");
    await G.guncelle(env, "manset-red.json", [], (L) => (L.includes(cift) ? undefined : L.concat(cift).slice(-500)), "manşet çifti reddedildi");
    await kaydet(env, kisi, "manset_reddet", cift);
    await G.yayinla(env);
    return { tamam: true };
  }
  throw new Hata("İşlem tanınmadı");
}
async function karsilastirmalar(env) {
  const [L, man] = await Promise.all([
    G.oku(env, "karsilastirmalar.json", "panel", []),
    fetch((env.SITE || "https://alborotonews.com") + "/data/manset.json", { cf: { cacheTtl: 120 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);
  const simdi = new Date().toISOString();
  return { etkin: L.filter((k) => k.bitis > simdi).reverse(), gecmis: L.filter((k) => k.bitis <= simdi).slice(-30).reverse(), manset: man };
}

// ---------------------------------------------------------------- kişiler (yönetici)
async function kisiler(env) {
  const L = await G.oku(env, "kisiler.json", "panel", {});
  return Object.entries(L).map(([ozet, k]) => ({ ozet, rumuz: k.rumuz, rol: k.rol, durum: k.durum, iki_asama: !!k.totp, son_giris: k.son_giris || null, eklendi: k.eklendi }));
}
async function kisiIslem(env, kisi, g) {
  yetki(kisi, "yonetici");
  const rol = ROL_SIRA[g.rol] ? g.rol : null;
  if (g.islem === "ekle") {
    const eposta = metin(g.eposta, 200, true).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) throw new Hata("E-posta geçersiz");
    const rumuz = metin(g.rumuz, 40, true);
    if (!rol) throw new Hata("Rol seç");
    const ozet = await K.epostaOzeti(env, eposta);   // e-postanın kendisi hiçbir yere yazılmaz
    await G.guncelle(env, "kisiler.json", {}, (L) => {
      if (L[ozet]) throw new Hata("Bu adres zaten kayıtlı (" + L[ozet].rumuz + ")");
      if (Object.values(L).some((x) => x.rumuz === rumuz)) throw new Hata("Bu rumuz kullanılıyor");
      L[ozet] = { rumuz, rol, durum: "aktif", eklendi: new Date().toISOString().slice(0, 10) }; return L;
    }, "kişi eklendi");
    await kaydet(env, kisi, "kisi_ekle", rumuz, ROL_AD[rol]);
    return { tamam: true };
  }
  const ozet = metin(g.ozet, 40, true);
  if (ozet === kisi.ozet && g.islem !== "rumuz") throw new Hata("Kendi hesabını buradan değiştiremezsin.");
  await G.guncelle(env, "kisiler.json", {}, (L) => {
    const x = L[ozet]; if (!x) throw new Hata("Kişi bulunamadı", 404);
    if (g.islem === "rol") { if (!rol) throw new Hata("Rol seç"); x.rol = rol; }
    else if (g.islem === "pasif") x.durum = "pasif";
    else if (g.islem === "aktif") x.durum = "aktif";
    else if (g.islem === "iki_asama_sifirla") { delete x.totp; delete x.totp_bekleyen; delete x.totp_adim; }
    else if (g.islem === "sil") { if (g.onay !== x.rumuz) throw new Hata("Onay için rumuzu yaz."); delete L[ozet]; return L; }
    else throw new Hata("İşlem tanınmadı");
    return L;
  }, "kişi " + g.islem);
  await kaydet(env, kisi, "kisi_" + g.islem, ozet.slice(0, 8), rol || null);
  return { tamam: true };
}

// ---------------------------------------------------------------- dosyalar (eski panel işlemleri; toplayici/dosyalar.py uygular)
const DOSYA_TUR = {
  oneri_onayla: ["oneri", "ad", "ad_en", "kapsam"], oneri_reddet: ["oneri"], dosya_ekle: ["ad", "ad_en", "kapsam"],
  dosya_duzenle: ["dosya", "ad", "ad_en", "kapsam"], dosya_kapat: ["dosya"], dosya_ac: ["dosya"], dal_duzenle: ["dosya", "dal", "ad", "ad_en"],
  dal_birlestir: ["dosya", "dal", "hedef"], dal_ekle: ["dosya", "ad", "ad_en"], olay_tasi: ["olay", "dosya", "dal", "yeni_dal", "eski_dosya"], olay_cikar: ["olay", "dosya"],
};
const DOSYA_ZORUNLU = { oneri_onayla: ["oneri"], oneri_reddet: ["oneri"], dosya_ekle: ["ad", "kapsam"], dosya_duzenle: ["dosya"], dosya_kapat: ["dosya"],
  dosya_ac: ["dosya"], dal_duzenle: ["dosya", "dal"], dal_birlestir: ["dosya", "dal", "hedef"], dal_ekle: ["dosya", "ad"], olay_tasi: ["olay", "dosya"], olay_cikar: ["olay", "dosya"] };
async function dosyaIslem(env, kisi, g) {
  yetki(kisi, "editor");
  if (!DOSYA_TUR[g.tur]) throw new Hata("İşlem tanınmadı");
  const isl = { tur: g.tur };
  for (const a of DOSYA_TUR[g.tur]) { const v = metin(g[a], a === "kapsam" ? 400 : 120); if (v) isl[a] = v; }
  if (!DOSYA_ZORUNLU[g.tur].every((a) => isl[a])) throw new Hata("Eksik alan");
  isl.id = crypto.randomUUID(); isl.zaman = new Date().toISOString(); isl.rumuz = kisi.rumuz;
  await G.guncelle(env, "islemler.json", [], (L) => L.concat(isl).slice(-500), isl.tur);
  await kaydet(env, kisi, "dosya_" + isl.tur, isl.dosya || isl.oneri || null);
  return { tamam: true, islem: isl };
}
async function dosyalar(env) {
  const [d, isl] = await Promise.all([G.oku(env, "data/dosyalar.json", "veri", null, 60000), G.oku(env, "islemler.json", "panel", [])]);
  if (!d) return { dosyalar: [], oneriler: [], olaylar: {}, bekleyen: [] };
  const islenen = new Set(d.islenen || []);
  const esik = new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10);
  const olaylar = {};
  for (const [k, o] of Object.entries(d.olaylar || {}))
    if (((o.yer && o.yer.length) || o.oneride) && ((o.g || "") >= esik || o.oneride)) olaylar[k] = { b: o.b, g: o.g, k: o.k, yer: o.yer || [], gerekce: o.gerekce, elle: !!o.elle };
  return {
    dosyalar: d.dosyalar.map((x) => ({ id: x.id, ad: x.ad, ad_en: x.ad_en, kapsam: x.kapsam, durum: x.durum, dallar: x.dallar.map((y) => ({ id: y.id, ad: y.ad, ad_en: y.ad_en })) })),
    oneriler: (d.oneriler || []).filter((p) => p.durum === "bekliyor"), olaylar, bekleyen: (isl || []).filter((i) => !islenen.has(i.id)).slice(-50),
  };
}

// ---------------------------------------------------------------- yönlendirici
// Basit hız sınırı (yalıtım başına): kişi başına dakikada 90 istek, 20 yazma. Asıl sınır Cloudflare kuralıyla da konmalı.
const HIZ = new Map();
function hizSiniri(anahtar, yazma) {
  const dk = Math.floor(Date.now() / 60000), a = anahtar + ":" + dk;
  const v = HIZ.get(a) || { o: 0, y: 0 };
  v.o += 1; if (yazma) v.y += 1; HIZ.set(a, v);
  if (HIZ.size > 5000) HIZ.clear();
  return v.o <= 90 && v.y <= 20;
}

export default {
  async fetch(istek, env, ctx) {
    const url = new URL(istek.url);
    const yazma = istek.method !== "GET" && istek.method !== "HEAD";
    try {
      if (!env.PANEL_GIZLI || String(env.PANEL_GIZLI).length < 32 || !env.PANEL_REPO) return yanit("Panel kurulumu eksik.", 503, "text/plain; charset=utf-8");
      // giriş: /giris/google, /giris/github ve dönüşleri (kimlik gerektirmez; IP başına dakikada 20 deneme)
      const gm = url.pathname.match(/^\/giris\/(google|github)(\/donus)?$/);
      if (gm && istek.method === "GET") {
        if (!hizSiniri("ip:" + (istek.headers.get("CF-Connecting-IP") || "?"), true)) return yanit("Çok fazla deneme. Bir dakika bekle.", 429, "text/plain; charset=utf-8");
        if (!gm[2]) return (await GR.baslat(env, gm[1], url.origin)) || yanit("Bu giriş yolu kurulmamış.", 404, "text/plain; charset=utf-8");
        return (await GR.donus(env, gm[1], url, istek)).yanit;
      }
      if (url.pathname === "/" && istek.method === "GET") return yanit(SAYFA, 200, "text/html; charset=utf-8");
      if (url.pathname === "/istemci.js" && istek.method === "GET") return yanit(ISTEMCI, 200, "text/javascript; charset=utf-8");
      if (!url.pathname.startsWith("/api/")) return yanit("Bulunamadı", 404, "text/plain; charset=utf-8");
      const yol0 = url.pathname.slice(5);
      if (yazma && (istek.headers.get("Origin") !== url.origin || !(istek.headers.get("Content-Type") || "").startsWith("application/json")))
        return json({ hata: "Geçersiz istek" }, 400);
      const kimlik = await GR.kimlikOku(env, istek);
      if (!kimlik) {
        if (yol0 === "cikis" && yazma) return json({ tamam: true }, 200, { "Set-Cookie": GR.kimlikSil() });
        return json({ hata: "Giriş gerekli", giris: true, saglayicilar: GR.saglayicilar(env) }, 401);
      }
      const kisi = await kisiBul(env, kimlik);
      if (!kisi) return json({ hata: "Bu hesap panelde kayıtlı değil. Yöneticinden, giriş yaptığın e-posta adresini eklemesini iste.", kayitsiz: true }, 403, { "Set-Cookie": GR.kimlikSil() });
      if (!hizSiniri(kisi.ozet, yazma)) return json({ hata: "Çok hızlı istek. Bir dakika bekle." }, 429);
      const g = yazma ? await istek.json().catch(() => { throw new Hata("Geçersiz istek"); }) : {};
      if (g && typeof g !== "object") throw new Hata("Geçersiz istek");
      const yol = url.pathname.slice(5);
      const oturum = await K.oturumOku(env, istek, kisi.ozet);

      // iki aşamalı doğrulama gerektirmeyen uçlar
      if (yol === "ben") return json({ rumuz: kisi.rumuz, rol: kisi.rol, rol_ad: ROL_AD[kisi.rol], iki_asama: !!kisi.totp, kurulum: !!kisi.totp_bekleyen, oturum });
      if (yol === "totp/kur" && yazma) return json(await totpKur(env, kisi));
      if (yol === "totp/giris" && yazma) return json({ tamam: true }, 200, { "Set-Cookie": await totpGiris(env, kisi, g.kod, istek) });
      if (yol === "cikis" && yazma) return json({ tamam: true }, 200, { "Set-Cookie": GR.kimlikSil() });
      if (!oturum) return json({ hata: "İki aşamalı doğrulama gerekli", iki_asama: true }, 401);

      if (yol === "yazilar" && !yazma) return json({ yazilar: await yazilar(env, kisi) });
      if (yol === "yazi" && !yazma) { const y = await yaziOku(env, url.searchParams.get("id")); if (!yaziGorebilir(kisi, y)) throw new Hata("Erişim yok", 403); const { sahip, ...acik } = y; return json({ yazi: { ...acik, benim: sahip === kisi.ozet } }); }
      if (yol === "yazi" && yazma) return json(await yaziIslem(env, kisi, g));
      if (yol === "fotolar" && !yazma) { yetki(kisi, "editor"); return json(await fotolar(env)); }
      if (yol === "foto" && yazma) return json(await fotoKarar(env, kisi, g));
      if (yol === "haber-ara" && !yazma) { yetki(kisi, "editor"); return json({ haberler: await haberAra(env, url.searchParams.get("q")) }); }
      if (yol === "karsilastirmalar" && !yazma) { yetki(kisi, "editor"); return json(await karsilastirmalar(env)); }
      if (yol === "karsilastirma" && yazma) return json(await karsilastirmaIslem(env, kisi, g));
      if (yol === "kisiler" && !yazma) { yetki(kisi, "yonetici"); return json({ kisiler: await kisiler(env), ben: kisi.ozet }); }
      if (yol === "kisi" && yazma) return json(await kisiIslem(env, kisi, g));
      if (yol === "dosyalar" && !yazma) { yetki(kisi, "editor"); return json(await dosyalar(env)); }
      if (yol === "dosya" && yazma) return json(await dosyaIslem(env, kisi, g));
      if (yol === "kayit" && !yazma) { yetki(kisi, "editor"); return json({ kayit: (await G.oku(env, "kayit.json", "panel", [])).slice(-200).reverse() }); }
      return json({ hata: "Bulunamadı" }, 404);
    } catch (e) {
      if (e instanceof Hata) return json({ hata: e.message }, e.kod);
      return json({ hata: "Sunucu hatası: " + String((e && e.message) || e).slice(0, 200) }, 500);
    }
  },
};
