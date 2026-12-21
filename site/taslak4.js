/* taslak4.html: Haaretz düzen kuralları (bkz. taslak4.css başı), Alboroto verisi ve kuralları.
   Görsel: yalnızca denetimli olay görseli (gorsel_atif), gorsel_ok işaretli haber görseli ya da künyeli Commons dosya fotoğrafı.
   Silahlı grup kanalları ve öne çıkarılmayan (ajans kopyası) yayınlar listelere girmez. */
(function () {
  "use strict";
  var EN = window.DIL === "en";
  // sayfa türü: ana sayfa kısa listeler, bölüm sayfası (gundem, dosyalar, gorus, bolgeler, bm, insan, kultur) uzun liste
  var SAYFA = document.body.dataset.sayfa || "ana";
  function N(ana, bolum) { return SAYFA === "ana" ? ana : bolum; }
  // eski ana sayfanın adresleri (#h-<haber>, #o-<olay>) Akış sayfasında açılır
  if (SAYFA === "ana" && /^#[ho]-/.test(location.hash)) { location.replace("akis.html" + location.hash); return; }
  var t = function (tr, en) { return EN ? en : tr; };
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function al(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function dis(a) { a.target = "_blank"; a.rel = "noopener"; return a; }
  var H = window.ZBSHesap || { kampAd: function () { return "Diğer"; }, KAMP_RENK: {} };

  // ---- metin ve zaman
  var EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{203C}\u{2049}\u{200D}]/gu;
  function temiz(s) { return String(s || "").replace(EMOJI, "").replace(/https?:\/\/\S+/g, "").replace(/\s{2,}/g, " ").trim().replace(/^\s*(son dakika|breaking|urgent|acil|عاجل)\s*[|:\-–]\s*/i, ""); }
  var AY = EN ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] : ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
  function tsi(s) { var d = new Date(s); return isNaN(d) ? null : new Date(d.getTime() + 3 * 36e5); }
  function saat(s) { var x = tsi(s); if (!x) return ""; var h = ("0" + x.getUTCHours()).slice(-2), m = ("0" + x.getUTCMinutes()).slice(-2); return EN ? h + ":" + m : h + "." + m; }
  function gunAd(s) { var x = tsi(s); return x ? x.getUTCDate() + " " + AY[x.getUTCMonth()] : ""; }
  function once(s) {
    var dk = Math.round((Date.now() - new Date(s)) / 6e4); if (isNaN(dk)) return "";
    if (dk < 60) return Math.max(dk, 1) + t(" dk önce", "m ago");
    if (dk < 1440) return Math.round(dk / 60) + t(" sa önce", "h ago");
    var g = Math.round(dk / 1440); return g === 1 ? t("dün", "yesterday") : g + t(" gün önce", " days ago");
  }
  function vekil(u, w) { return "https://wsrv.nl/?url=" + encodeURIComponent(u) + "&w=" + w + "&we&output=webp&q=78"; }
  function yerel(im, yol, w, hata) {
    var ozgun = new URL(yol, location.href).href;
    im.src = location.protocol === "https:" ? vekil(ozgun, w) : ozgun;
    im.onerror = function () { if (im.src !== ozgun) im.src = ozgun; else hata(); };
  }

  // ---- yayınlar
  var K = {}, LOGO = {};
  // KUŞAK AYARI: ana sayfada hangi bölüm hangi fonda. "beyaz": kenardan kenara beyaz kuşak (Kaçırdıysanız gibi),
  // "koyu": koyu kuşak, yazılmayan bölüm sayfanın gri zemininde kalır. Anahtar, bölümün id'si.
  var KUSAK = { videolar: "beyaz", soylem: "beyaz", bolgeler: "beyaz" };
  Object.keys(KUSAK).forEach(function (id) { var s = document.getElementById(id); if (s) s.classList.add("fon-" + KUSAK[id]); });
  // sayilir: ölçümlere ve karşılaştırmalara giren yayın; onde: ana sayfada kart olarak gösterilen yayın.
  // kaynaklar.json "katman": "veri" olan yayınlar (Türk ve Batı ana akımı, ajanslar) yalnızca ölçümde kullanılır.
  function sayilir(id) { var k = K[id]; return !!k && !k.geri && !k.silahli && !k.dusunce; }
  function onde(id) { return sayilir(id) && K[id].katman !== "veri"; }
  function kampSay(ids) {
    var s = {}, n = 0, gor = {};
    (ids || []).forEach(function (id) { if (gor[id] || !K[id] || K[id].silahli || K[id].geri || K[id].dusunce) return; gor[id] = 1; n++; var a = H.kampAd(K[id]); s[a] = (s[a] || 0) + 1; });
    return { s: s, n: n, sira: Object.keys(s).sort(function (a, b) { return s[b] - s[a]; }) };
  }
  var KAMP_EN = { "Filistin": "Palestine", "Arap dünyası": "Arab world", "İran": "Iran", "Yemen": "Yemen", "Türkiye": "Türkiye", "İsrail": "Israel", "Batı": "West", "Diğer": "Other" };
  function metaSatir(ids) {
    var k = kampSay(ids); if (!k.n) return "";
    return [k.n + t(" yayın", " outlets")].concat(k.sira.slice(0, 3).map(function (a) { return (EN ? KAMP_EN[a] || a : a) + " " + k.s[a]; })).join(" · ");
  }
  function serit(ids) {
    var k = kampSay(ids), s = el("div", "t4-serit-k"); s.setAttribute("aria-hidden", "true");
    k.sira.forEach(function (a) { var i = el("i"); i.style.flex = k.s[a]; i.style.background = H.KAMP_RENK[a] || "#6b746f"; s.appendChild(i); });
    return s;
  }
  // haber kartları sitenin haber sayfasına gider (sayfa kaynağa bağlanır); sayfası henüz yoksa 404 Akış'a yönlendirir
  function hAdres(h) { return "h/" + h.id + ".html"; }
  // olay: kendi sayfası (h/...); olay verisi eski arşiv adresini taşıyorsa ilk haberinin sayfası (h/<kimlik>.html her zaman var)
  function olayAdres(o) { var s = o && o.sayfa; if (s && /^h\//.test(s)) return s; return o && o.haberler && o.haberler[0] ? "h/" + o.haberler[0] + ".html" : "gundem.html"; }
  // süren dosyalar ve canlı takip dosyaları kendi sayfasında (takip dosyalarının sayfası bolum_sayfalari.py'de üretilir)
  function dosyaAdres(x) { return "d/" + x.id + ".html"; }
  function harf(ad) { var p = String(ad || "?").replace(/^(the|al|el)[\s-]+/i, "").split(/[\s-]+/).filter(Boolean); return ((p[0] || "?")[0] + (p[1] ? p[1][0] : "")).toLocaleUpperCase("tr"); }
  function logoSira(k, lg, AK, w) {   // önce büyük (>=96 px) kendi logosu, sonra Google'ın 128 px simgesi, sonra küçük logo ve DuckDuckGo
    var host = ""; try { host = new URL(k.url).hostname; } catch (e) { /* adres yok */ }
    var g = host && "https://www.google.com/s2/favicons?domain=" + host + "&sz=128", ddg = host && "https://icons.duckduckgo.com/ip3/" + host + ".ico";
    var u = lg && lg.url, buyuk = u && ((lg.boy || 0) >= 96 || /\.svg(\?|$)/i.test(u));
    return [k.logo && AK(k.logo, w), k.logo, buyuk && AK(u, w), g && AK(g, w), u && !buyuk && AK(u, w), ddg && AK(ddg, w), k.bolge !== "İsrail" && ddg].filter(Boolean);
  }
  function logoYukle(img, L, tamam) {   // 40 pikselden küçük gelen simge yedekte tutulur, daha iyisi aranır
    var i = 0, yedek = ""; img.src = L[0];
    img.onerror = function () { i++; if (i < L.length) img.src = L[i]; else if (yedek && img.src !== yedek) { L = []; img.src = yedek; } else img.remove(); };
    img.onload = function () {
      if (img.naturalWidth < 8) return img.onerror();
      if (img.naturalWidth < 40 && i < L.length - 1) { if (!yedek) yedek = img.src; i++; img.src = L[i]; return; }
      tamam();
    };
  }
  function logo(id, px, yuvarlak) {
    var k = K[id] || {}, s = el("span", "lg" + (yuvarlak ? " yuvarlak" : "") + (k.logo_genis ? " genis" : "")); s.style.setProperty("--lg", (px || 18) + "px");
    s.style.setProperty("--renk", H.KAMP_RENK[H.kampAd(k)] || "#7b847e"); s.setAttribute("aria-hidden", "true"); s.appendChild(el("i", null, harf(k.ad)));
    var L = logoSira(k, LOGO[id], vekil, px > 40 ? 192 : 96);
    if (L.length) {
      var im = el("img"); im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer";
      logoYukle(im, L, function () { s.classList.add("dolu"); });
      s.appendChild(im);
    }
    return s;
  }
  function kaynakSatir(id, z) {
    var d = el("span", "t4-alt-satir"), k = el("span", "t4-kaynak"); k.append(logo(id, 16), document.createTextNode((K[id] || {}).ad || ""));
    d.appendChild(k); if (z) d.appendChild(el("span", "t4-meta", saat(z) + " · " + gunAd(z))); return d;
  }

  // ---- bölgeler
  var BOLGE = [
    ["Gazze", "Gaza", /Gazze|Han Yunus|Refah|Cebaliye|Deyr el-Belah|Nuseyrat|Beyt Lahiya|Mevasi|Gaza|Khan Yunis|Rafah|Jabalia/i, "gazze"],
    ["Kudüs", "Jerusalem", /Kudüs|Aksa|Jerusalem/i, "kudus"],
    ["Batı Şeria", "West Bank", /Batı Şeria|Cenin|Nablus|Ramallah|El-Halil|Tulkerim|Tubas|Kalkilya|yerleşimci|West Bank|Jenin|Hebron|settler/i, "bati-seria"],
    ["Lübnan", "Lebanon", /Lübnan|Hizbullah|Beyrut|Lebanon|Hezbollah|Beirut/i, "lubnan"],
    ["Yemen", "Yemen", /Yemen|Husi|Ensarullah|Hudeyde|Houthi|Hodeidah|Saada|Marib/i, "yemen"],
    ["İran", "Iran", /(?<![a-zçğıöşü])[İI]ran(?![a-zçğıöşü])|Tahran|Hürmüz|Devrim Muhafızları|Tehran|Hormuz/i, "iran"],
    ["Suriye", "Syria", /Suriye|Şam|Halep|Syria|Damascus|Aleppo/i, "suriye"],
    ["Irak", "Iraq", /Irak|Bağdat|Iraq|Baghdad|Kürdistan/i, "irak"],
    ["İsrail", "Israel", /Netanyahu|Eisenkot|Knesset|Tel Aviv|İsrail|Israel/i, "israil"]];
  function bolgeOf(s) { for (var i = 0; i < BOLGE.length; i++) if (BOLGE[i][2].test(s || "")) return BOLGE[i]; return null; }
  function bolgeO(o) { return bolgeOf(o.baslik) || bolgeOf(o.yer_ad); }
  // gösterim grupları: Gazze, Kudüs ve Batı Şeria tek "Filistin" (eşleştirme ince, gösterim tek parça)
  var GRUP = [["Filistin", "Palestine", "filistin", ["Gazze", "Kudüs", "Batı Şeria"], ["Filistin"]], ["Lübnan", "Lebanon", "lubnan", ["Lübnan"], ["Lübnan"]],
    ["Yemen", "Yemen", "yemen", ["Yemen"], ["Yemen"]], ["İran", "Iran", "iran", ["İran"], ["İran"]], ["Şam/Suriye", "Damascus/Syria", "suriye", ["Suriye"], ["Suriye"]],
    ["El-Cezire/Irak", "Al-Jazira/Iraq", "irak", ["Irak"], ["Irak"]], ["İsrail", "Israel", "israil", ["İsrail"], ["İsrail"]]];
  function grupB(b) { if (!b) return null; var k = typeof b === "string" ? b : b[0]; for (var i = 0; i < GRUP.length; i++) if (GRUP[i][3].indexOf(k) >= 0) return GRUP[i]; return null; }
  function bolgeAd(b) { var g = grupB(b); return g ? (EN ? g[1] : g[0]) : ""; }

  // JS'nin \b'si Türkçe harfleri tanımıyor ("yazar\b" "yazarı"nı da yakalar): bu iki sınırla kur
  var SOL = "(?<![A-Za-zÇĞİÖŞÜçğıöşüâîû])", SAG = "(?![A-Za-zÇĞİÖŞÜçğıöşüâîû])";
  function rx(kaynak, bayrak) { return new RegExp(kaynak.replace(/\\b</g, SOL).replace(/\\b>/g, SAG), bayrak); }

  // ---- başlık süzgeci (bozuk çeviri, başka alfabe)
  var YABANCI = /[Ѐ-ӿ֐-׿؀-ۿ぀-ヿ㄰-㆏一-鿿가-힯]/;
  // bazı sitelerde başlık yerine fotoğraf altyazısı geliyor: "(AFP)", "(arşiv)", "… – Wikimedia Commons)."
  var FOTO_ALTI = /\((?:AFP|Reuters|AP|Getty[^)]*|Anadolu[^)]*|arşiv|archive|[^)]*Wikimedia Commons)\)\.?\s*$/i;
  var LATIN = { tr: 1, en: 1, fr: 1, es: 1, de: 1, it: 1, pt: 1, nl: 1 };
  function baslikH(h) {
    var b = temiz(EN ? h.baslik_en : h.baslik_tr);
    if (!b && h.baslik_orj && (EN ? h.dil === "en" : h.dil === "tr")) b = temiz(h.baslik_orj);
    if (!b && h.baslik_orj && LATIN[h.dil] && !(EN && h.dil === "tr")) b = temiz(h.baslik_orj);
    if (!b || b.length < 14 || YABANCI.test(b) || FOTO_ALTI.test(b)) return "";
    return b;
  }
  function uygun(h) { return baslikH(h) && onde(h.kaynak) && h.ilgili !== false && h.nitelik !== "analiz"; }
  function cevrili(h) { return EN ? !!(h.baslik_en || h.dil === "en") : !!(h.baslik_tr || h.dil === "tr"); }
  function cevriliOnce(L) { return L.filter(cevrili).concat(L.filter(function (h) { return !cevrili(h); })); }

  // ---- görseller
  var FOTO = {}, DOS_L = [], DOS_GUN = "";
  function kutu(src, atif, w, alt, odak) {
    var f = el("figure", "t4-gorsel"), im = el("img"); im.alt = alt || ""; im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer";
    im.src = vekil(src, w); im.onerror = function () { f.remove(); }; if (odak) im.style.objectPosition = odak;
    f.appendChild(im); if (atif) f.appendChild(el("figcaption", null, atif)); return f;
  }
  // dosyanın elle seçilmiş fotoğrafı (toplayici/dosya_foto.json)
  // aynı adla değişen fotoğraf: wsrv.nl ve tarayıcı önbelleği eskisini göstermesin diye Commons sayfasından kısa özet
  function surumK(x) { var h = 0; x = String(x || ""); for (var i = 0; i < x.length; i++) h = (h * 31 + x.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function dosyaFoto(id, w, bolum) {
    var k = FOTO[id]; if (!k) return null; if (bolum) BKUL["d-" + id] = bolum;
    var f = el("figure", "t4-gorsel"), im = el("img"); im.alt = EN ? k.en : k.tr; im.loading = "lazy"; im.decoding = "async";
    yerel(im, "data/gorsel/dosya-foto/" + k.dosya + "?k=" + surumK(k.sayfa || k.dosya), w || 900, function () { f.remove(); });
    f.append(im, el("figcaption", null, t("Dosya fotoğrafı · ", "File photo · ") + String(k.yazar || "").replace(/^(.+?)\s*\1$/, "$1").trim() + (k.lisans ? " · " + k.lisans : "") + " · Wikimedia Commons"));
    return f;
  }

  // ---- görsel bankası (data/gorsel/banka/site.json; toplayici/gorsel_banka.py, sözlük site/gorsel-yerler.json)
  // Yer ve konu etiketli, tekrar kullanılan görseller: Commons fotoğrafı (insansız, Gemini denetimli), uydu kesiti, konum haritası.
  // Haberin kendi denetimli görseli yoksa başlıktaki yere (yoksa üst yerine) ve konuya en yakın banka görseli seçilir.
  // Aynı sayfada bir görsel bir kez çıkar; seçim haberin kimliğine bağlıdır (her yüklemede aynı haber aynı görseli alır).
  var BANKA = [], YER = {}, YRX = [], KRX = [], BKUL = {};
  var HARF = "a-z0-9çğöşüâîûéèêàáíóú؀-ۿ";
  function norm(s) { return String(s || "").normalize("NFC").replace(/İ/g, "i").replace(/I/g, "i").toLowerCase().replace(/ı/g, "i").replace(/̇/g, "").replace(/[’`]/g, "'"); }
  function kac(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function esRx(es) {   // gorsel_banka.py _rx ile aynı: "*" ek alabilir, "'" kesmeli biçim, ötekiler tam sözcük
    return new RegExp("(?<![" + HARF + "])(?:" + es.map(norm).sort(function (a, b) { return b.length - a.length; }).map(function (e) {
      return /\*$/.test(e) ? kac(e.slice(0, -1)) : /'$/.test(e) ? kac(e) : kac(e) + "(?![" + HARF + "])";
    }).join("|") + ")", "g");
  }
  function bankaKur(S, B) {
    try {
      ((S && S.yerler) || []).forEach(function (y) { YER[y.k] = y; YRX.push({ k: y.k, rx: esRx(y.es), haric: (y.haric || []).map(norm) }); });
      ((S && S.konular) || []).forEach(function (k) { KRX.push({ k: k.k, rx: esRx(k.es) }); });
      BANKA = ((B && B.gorseller) || []).filter(function (g) { return g.yer && g.yer.length; });
    } catch (e) { BANKA = []; }   // eski tarayıcı (geriye bakış desteği yok): banka kapalı, kartlar kendi görselleriyle
  }
  function yerBul(metin) {
    var m = norm(metin), B = [];
    YRX.forEach(function (y) {
      var hs = []; y.haric.forEach(function (h) { var i = m.indexOf(h); while (i >= 0) { hs.push([i, i + h.length]); i = m.indexOf(h, i + 1); } });
      y.rx.lastIndex = 0; var x;
      while ((x = y.rx.exec(m))) { var b0 = x.index; if (!hs.some(function (z) { return z[0] <= b0 && b0 < z[1]; })) B.push([b0, b0 + x[0].length, y.k]); if (!x[0].length) y.rx.lastIndex++; }
    });
    B = B.filter(function (b) { return !B.some(function (o) { return o[0] <= b[0] && b[1] <= o[1] && o[1] - o[0] > b[1] - b[0]; }); }).sort(function (p, q) { return p[0] - q[0]; });
    // başlığın başındaki konuşan ülke ya da kent olayın yeri değildir ("Mısır, ... kınadı", "İran: ...", "Egypt condemns ..."): sayılmaz
    B = B.filter(function (b) { var bas = b[0] === 0 || / · $/.test(m.slice(Math.max(0, b[0] - 3), b[0])); return !(bas && (YER[b[2]] || {}).lat != null && KONUSAN.test(m.slice(b[1], b[1] + 24))); });
    var s = []; B.forEach(function (b) { if (s.indexOf(b[2]) < 0) s.push(b[2]); }); return s;
  }
  var KONUSAN = /^(?:'[a-zçğöşü]+)?\s*[,:]|^\s+(?:condemn|say|said|warn|urge|call|den(?:y|ies)|reject|accuse|welcome|slam|demand|vow|threaten|announce|tell|told|ask)/;
  function ata(k) { var z = [], y = (YER[k] || {}).ust; while (y && z.indexOf(y) < 0) { z.push(y); y = (YER[y] || {}).ust; } return z; }
  function konuBul(metin) { var m = norm(metin); return KRX.filter(function (k) { k.rx.lastIndex = 0; return k.rx.test(m); }).map(function (k) { return k.k; }); }
  function hsh(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function gazzede(g) { return g.yer.some(function (k) { return k === "gazze" || ata(k).indexOf("gazze") >= 0; }); }
  // puan: haberdeki yer 10 (ikinci yer 9), üst yeri 6, onun üstü 4; fotoğraf +1 ve kalite, konu eşleşmesi +2,
  // uydu +0,5, harita -1,5; Gazze'de savaş öncesi fotoğraf -4. En az 3,5 puan yoksa görsel konmaz.
  function bankaPlan(metin, kimlik) {
    if (!BANKA.length) return null;
    var yer = yerBul(metin); if (!yer.length) return null;
    var P = {}; yer.forEach(function (k, i) { P[k] = Math.max(P[k] || 0, 10 - Math.min(i, 2)); ata(k).forEach(function (u, j) { P[u] = Math.max(P[u] || 0, 6 - 2 * j); }); });
    var konu = konuBul(metin), en = null, enP = 3.5;
    BANKA.forEach(function (g) {
      if (BKUL[g.id]) return;
      if (g.insani && !konu.some(function (k) { return ["yardim", "hastane", "kamp", "okul"].indexOf(k) >= 0; })) return;   // bulanık insanlı fotoğraf yalnız insani durum haberinde
      var p = 0; g.yer.forEach(function (k) { p = Math.max(p, P[k] || 0); }); if (!p) return;
      if (g.tur === "foto" || g.tur === "dosya" || g.tur === "bulanik") {
        p += 1 + Math.max(-1, Math.min(2, (g.kalite || 3) - 3));
        (g.konu || []).forEach(function (k) { if (konu.indexOf(k) >= 0) p += 2; });
        if (g.yil && g.yil < 2023 && gazzede(g)) p -= 4;
      } else if (g.tur === "uydu") p += 0.5; else if (g.tur === "harita") p -= 1.5;
      p += (hsh(kimlik + "|" + g.id) % 1000) / 1000 * 1.5;
      if (p > enP) { enP = p; en = g; }
    });
    return en;
  }
  function bankaBirak(bolum) { Object.keys(BKUL).forEach(function (k) { if (BKUL[k] === bolum) delete BKUL[k]; }); }
  function bankaKutu(g, w, bolum) {
    BKUL[g.id] = bolum || "?";
    var y = YER[g.yer[0]] || {}, ad = (EN ? y.en : y.ad) || "";
    if (g.tur === "harita") {
      var f = el("figure", "t4-gorsel t4-harita"), im = el("img"); im.alt = t("Konum: ", "Location: ") + ad; im.loading = "lazy"; im.decoding = "async";
      im.src = "data/gorsel/" + g.yol; im.onerror = function () { f.remove(); };
      f.append(im, el("span", "t4-harita-ad", ad)); return f;
    }
    if (g.tur === "uydu" || g.tur === "dosya" || g.tur === "bulanik") {
      var f2 = el("figure", "t4-gorsel"), im2 = el("img"); im2.loading = "lazy"; im2.decoding = "async";
      yerel(im2, "data/gorsel/" + g.yol, w, function () { f2.remove(); });
      var atif = EN ? String(g.atif || "").replace("işleme:", "processed by") : g.atif;
      im2.alt = g.tur === "uydu" ? t("Uydu görüntüsü: ", "Satellite image: ") + ad : (EN ? g.ac_en : g.ac) || ad;
      f2.append(im2, el("figcaption", null, g.tur === "uydu" ? t("Uydu: ", "Satellite: ") + ad + (g.tarih ? ", " + gunAd(g.tarih + "T12:00:00Z") : "") + " · " + atif
        : t("Arşiv: ", "File photo: ") + ((EN ? g.ac_en : g.ac) || ad) + " · " + atif));
      return f2;
    }
    return kutu(g.url, t("Arşiv: ", "File photo: ") + ad + (g.yil ? ", " + g.yil : "") + " · " + g.atif, w, (EN ? g.ac_en : g.ac) || ad, g.odak);
  }
  function olayMetin(o) { return [o.baslik, o.baslik_en, o.yer_ad].join(" · "); }
  function haberMetin(h) { return [h.baslik_tr, h.baslik_en, h.baslik_orj].join(" · "); }
  // kendi görseli yüklenemezse bankadan yedek
  function yedekle(f, metin, kimlik, w, bolum) {
    f.querySelector("img").onerror = function () { var g = bankaPlan(metin, kimlik); if (g) f.replaceWith(bankaKutu(g, w, bolum)); else f.remove(); };
    return f;
  }
  function olayFoto(o, w, bolum) {
    if (o.gorsel && o.gorsel_atif) return yedekle(kutu(o.gorsel, t("Fotoğraf: ", "Photo: ") + o.gorsel_atif, w, "", o.odak), olayMetin(o), o.id, w, bolum);
    var g = bankaPlan(olayMetin(o), o.id); return g ? bankaKutu(g, w, bolum) : null;
  }
  function haberFoto(h, w) { return h.gorsel && h.gorsel_ok === true ? kutu(h.gorsel, t("Görsel: ", "Image: ") + ((K[h.kaynak] || {}).ad || ""), w) : null; }
  function haberGorsel(h, w, bolum) {
    var f = haberFoto(h, w); if (f) return yedekle(f, haberMetin(h), h.id, w, bolum);
    var g = bankaPlan(haberMetin(h), h.id); return g ? bankaKutu(g, w, bolum) : null;
  }
  // planlar: kartı kurmadan önce görseli olup olmadığını ve kendi görseli mi olduğunu söyler (dizici için)
  function olayPlan(o, bolum) {
    if (o.gorsel && o.gorsel_atif) return { kendi: true, yap: function (w) { return olayFoto(o, w, bolum); } };
    var g = bankaPlan(olayMetin(o), o.id); return g && { kendi: false, g: g, yap: function (w) { return bankaKutu(g, w, bolum); } };
  }
  function haberPlan(h, bolum) {
    if (h.gorsel && h.gorsel_ok === true) return { kendi: true, yap: function (w) { return haberGorsel(h, w, bolum); } };
    var g = bankaPlan(haberMetin(h), h.id); return g && { kendi: false, g: g, yap: function (w) { return bankaKutu(g, w, bolum); } };
  }

  // ---- kart boyları: b büyük (iki sütun, geniş ekranda iki satır, büyük görsel ve özet), o orta (görsel üstte), k küçük (yalnız başlık).
  // Desen bölüm boyunca tekrar eder. Büyük ve orta yuva görsel ister: sıradaki birkaç adaydan görseli olan öne alınır (büyükte
  // önce kendi fotoğrafı olan), hiçbirinde yoksa kart küçük çizilir. Sütun sayısı ekrana göre CSS'te (.t4-mozaik).
  var DESEN = { dort: "bookk", uc: "bokooo", ucUzun: "bokoookkk" };
  function diz(kok, L, desen, sayi, planla, yap) {
    var kalan = L.slice(), i = 0, b = 0;
    while (kalan.length && i < sayi) {
      var boy = desen[i % desen.length], j, p = null, bak = Math.min(boy === "b" ? 4 : 3, kalan.length);
      if (boy !== "k") {
        if (boy === "b") for (j = 0; j < bak; j++) { p = planla(kalan[j]); if (p && p.kendi) break; p = null; }
        if (!p) for (j = 0; j < bak; j++) { p = planla(kalan[j]); if (p) break; }
        if (!p) { j = 0; boy = "k"; }
      } else j = 0;
      var x = kalan.splice(j, 1)[0], f = p ? p.yap(boy === "b" ? 1100 : 640) : null;
      var kart = yap(x, f ? boy : "k", f);
      kart.classList.add({ b: "buyuk", o: "orta", k: "kucuk" }[f ? boy : "k"]);
      if (f) { kart.classList.add("gorselli"); if (boy === "b" && b++ % 2) kart.classList.add("sag"); }
      kok.appendChild(kart); i++;
    }
    return i;
  }

  // ---- amblem: tek renk şekil (site/amblem.svg#a); renkli katmanda bölgeler kırpma yollarıyla boyanır, oyuklar
  // (çekirdek, yarık, dünya gözleri) arkadaki zeminden görünür. Renkli hal: yeşil halka ve dünya, üzerinde beyaz çizgiler
  // (kırmızıyı ve kafesi çevreleyen tam çember, orta çubuk, meridyen, paraleller), kırmızı et, koyu çekirdekler.
  // Künyede sabit renkli, alt kuşakta üzerine gelince.
  (function () {
    var Y = "site/amblem.svg#a", YESIL = "#149954", BEYAZ = "#ffffff";
    var ET = "M47.5 7.574A42.5 42.5 0 0 0 47.5 92.426Z";                                   // sol yarı, halkanın içi
    var CEKIRDEK = "M47.5 12.082A38 38 0 0 0 47.5 87.918Z";                                // sol yarı, beyaz bandın içi (et)
    var ICSAG = "M47.5 7.574A42.5 42.5 0 0 1 47.5 92.426Z";                                 // orta çubuk ve dünya kafesi
    // kabukla et arasındaki beyaz bant renkli halde yarıktan kalın (4,5 birim) ve orta çubuğa kadar kesintisiz: küçük boyda da görünsün
    var defs = '<defs><clipPath id="t4aEt"><path d="' + CEKIRDEK + '"/></clipPath><clipPath id="t4aIcsag"><path d="' + ICSAG + '"/></clipPath></defs>';
    // tabanda tek yeşil disk (halka ve dünya gözleri; ek izi kalmasın), üstünde 360 derecelik beyaz yarık zemini,
    // solda koyu çekirdek zemini; orta çubuk ve kafes beyaz olduğundan çember kesintisiz görünür
    var CEMBER = "M7.5 50a42.5 42.5 0 1 0 85 0a42.5 42.5 0 1 0-85 0ZM12 50a38 38 0 1 0 76 0a38 38 0 1 0-76 0Z";   // 38-42,5: sol bantla aynı kalınlık
    var renkli = '<g class="renkli"><circle cx="50" cy="50" r="48" fill="' + YESIL + '"/>' +
      '<path d="' + CEMBER + '" fill="' + BEYAZ + '" fill-rule="evenodd"/><path d="' + CEKIRDEK + '" fill="#1a1a1a"/>' +
      '<use href="' + Y + '" clip-path="url(#t4aEt)" style="color:#e4312b"/>' +
      '<use href="' + Y + '" clip-path="url(#t4aIcsag)" style="color:' + BEYAZ + '"/></g>';
    document.querySelectorAll(".t4-amblem").forEach(function (sv, i) {
      sv.innerHTML = (i === 0 ? defs : "") + '<g class="tek"><use href="' + Y + '"/></g>' + renkli;
    });
  })();

  // ---- künye: tarih (miladi ve hicri) ve saat
  (function () {
    var d = new Date(), tz = { timeZone: "Europe/Istanbul" };
    var mil = d.toLocaleDateString(EN ? "en-GB" : "tr-TR", Object.assign({ weekday: "long", day: "numeric", month: "long", year: "numeric" }, tz));
    // hicri tarih Arap harfleri ve rakamlarıyla ("هـ" hicri demek); takvim önceki gibi "islamic"
    var hic = ""; try { hic = new Intl.DateTimeFormat("ar-u-ca-islamic-nu-arab", Object.assign({ day: "numeric", month: "long", year: "numeric" }, tz)).format(d); } catch (e) { /* takvim yok */ }
    var p = $("t4Tarih"); p.textContent = "";
    p.append(el("b", null, mil));
    if (hic) { var hs = el("span", "t4-hicri", hic); hs.lang = "ar"; hs.dir = "rtl"; p.append(document.createTextNode(" · "), hs); }
    p.append(document.createTextNode(" · " + saat(d.toISOString()) + " " + t("TSİ", "UTC+3")));
    document.querySelectorAll("[data-tr]").forEach(function (e) { e.textContent = EN ? e.dataset.en : e.dataset.tr; });
    document.documentElement.lang = EN ? "en" : "tr";
    var dl = $("t4Dil"); dl.textContent = EN ? "TR" : "EN"; dl.href = "?lang=" + (EN ? "tr" : "en");
    var m = $("t4Menu"), mp = $("t4MenuPanel");
    mp.innerHTML = ""; document.querySelectorAll(".t4-serit-menu a").forEach(function (a) { mp.appendChild(a.cloneNode(true)); });
    var dk = dl.cloneNode(true); dk.removeAttribute("id"); dk.className = ""; dk.textContent = EN ? "Türkçe" : "English"; mp.appendChild(dk);
    // künye: Arapça ve Latin ad aynı genişlikte olsun; yazı tipi geç yüklenir ya da yedeğe düşerse ölçüp Arapçanın boyunu ayarla
    function genis(e) { var r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; }
    function markaEsitle() {
      document.querySelectorAll(".t4-marka").forEach(function (m) {
        var l = m.querySelector(".t4-marka-l"), a = m.querySelector(".t4-marka-a"); if (!l || !a) return;
        a.style.fontSize = ""; var k = genis(l) / genis(a);
        if (k > 0.7 && k < 1.4) a.style.fontSize = (parseFloat(getComputedStyle(a).fontSize) * k).toFixed(2) + "px";
      });
    }
    markaEsitle();
    if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(markaEsitle); if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", markaEsitle); }
    var mz; addEventListener("resize", function () { clearTimeout(mz); mz = setTimeout(markaEsitle, 150); });
    m.onclick = function () { mp.hidden = !mp.hidden; m.setAttribute("aria-expanded", String(!mp.hidden)); };
  })();

  // ---- manşet ve dörtlü
  var OL = [], SPOT = {}, NOT_ONAY = {}, KUL = {};
  function obas(o) { return temiz(EN ? o.baslik_en || o.baslik : o.baslik); }
  function puan(o) {
    var b = bolgeO(o), k = kampSay(o.kaynaklar), yas = (Date.now() - new Date(o.son)) / 36e5;
    return k.sira.length * 4 + Math.min(k.n, 10) + Math.min(k.s["Filistin"] || 0, 3) * 2 + (b && ["Gazze", "Batı Şeria", "Kudüs"].indexOf(b[0]) >= 0 ? 5 : 0) + (o.gorsel ? 2 : 0) - Math.min(yas / 4, 10);
  }
  // manşet: Al Jazeera ve Jerusalem Post'un aynı konudaki en yeni başlık çifti (data/manset.json, toplayici/manset.py);
  // çift bir Gündem olayına denk gelirse üstte olayın başlığı. Çift yoksa eskisi gibi Gündem'in ilk olayı.
  var MANSET = null;
  function ikiliCiz(kok, M) {
    bankaBirak("manset");
    var o = M.olay && OL.filter(function (x) { return x.id === M.olay; })[0];
    if (o) KUL[o.id] = 1;
    MANSET_K = { olay: M.olay || null, haber: [M.aj, M.jp].concat(M.satirlar || []).map(function (h) { return h && h.id; }).filter(Boolean) };
    function bas(h) { return temiz((EN ? h.en || h.tr : h.tr || h.en) || ""); }
    var metin = bas(M.aj) + " · " + bas(M.jp) + " · " + (M.aj.en || "") + " " + (M.jp.en || "");
    var f = null;
    if (M.aj.gorsel || M.jp.gorsel) { var g0 = M.aj.gorsel ? M.aj : M.jp; f = kutu(g0.gorsel, t("Görsel: ", "Image: ") + g0.ad, 1400); yedekle(f, metin, M.aj.id, 1400, "manset"); }
    else if (o) f = olayFoto(o, 1400, "manset");
    else { var g = bankaPlan(metin, M.aj.id); if (g) f = bankaKutu(g, 1400, "manset"); }
    if (f) kok.appendChild(f);
    kok.classList.toggle("gorselsiz", !f);   // görsel yoksa iki başlık yan yana: solda manşet, sağda öteki yayın
    var m = el("div", "t4-manset-m");
    var b = (o && bolgeO(o)) || bolgeOf(metin), ust = el("div", "t4-ust-et");
    if (b) ust.appendChild(el("span", "t4-yer", bolgeAd(b)));
    if (!o) ust.appendChild(el("span", "t4-iki-k", M.aj.ad + " · " + saat(M.aj.tarih)));   // manşetteki başlık ilk yayının
    m.appendChild(ust);
    var a = el("a"); a.href = o ? olayAdres(o) : "h/" + M.aj.id + ".html";
    a.appendChild(el("h1", null, o ? obas(o) : bas(M.aj))); m.appendChild(a);
    var iki = el("div", "t4-iki");
    var S = M.elle && M.satirlar ? M.satirlar : [M.aj, M.jp];   // elle karşılaştırma (panel): iki-dört yayın
    S.forEach(function (h, i) {
      if (!o && i === 0) return;   // olay yoksa ilk başlık zaten manşette
      var r = el("a", "t4-iki-s"); r.href = "h/" + h.id + ".html";
      r.append(el("span", "t4-iki-k", h.ad), el("span", "t4-iki-b", bas(h)), el("span", "t4-iki-z", saat(h.tarih)));
      iki.appendChild(r);
    });
    m.appendChild(iki);
    var alt = el("p", "t4-meta");
    if (M.elle) alt.textContent = (EN ? (M.not_en || M.not) : M.not) || t(S.length + " yayın, aynı konu", S.length + " outlets, one story");
    else alt.textContent = t("İki yayın, aynı konu · ", "Two outlets, one story · ") + "Al Jazeera " + saat(M.aj.tarih) + " · Jerusalem Post " + saat(M.jp.tarih);
    if (o) { var kn = el("a", "t4-kim", t("Kim nasıl yazdı →", "Who wrote what →")); kn.href = olayAdres(o); alt.append(" · ", kn); }
    m.appendChild(alt);
    kok.appendChild(m);
    var d = $("t4Dortlu"); d.textContent = "";
    OL.filter(function (x) { return !o || x.id !== o.id; }).slice(0, 4).forEach(function (x) {
      KUL[x.id] = 1; var k = el("a"); k.href = olayAdres(x); var bx = bolgeO(x);
      if (bx) k.appendChild(el("span", "t4-yer", bolgeAd(bx)));
      k.append(el("span", "t4-baslik", obas(x)), el("span", "t4-meta", metaSatir(x.kaynaklar) + " · " + once(x.son)));
      d.appendChild(k);
    });
  }
  // elle manşet (site/manset-sabit.json): süresi dolana kadar otomatik manşetin yerine; başlık dosyaya, satırlar kaynaklara gider
  var SABIT = null;
  function sabitGecerli(S) { return S && S.baslik && Date.parse(S.bitis) > Date.now(); }
  function sabitCiz(kok, S) {
    bankaBirak("manset"); kok.classList.remove("gorselsiz");
    MANSET_K = { olay: null, haber: [] };
    var f = S.gorsel ? kutu(S.gorsel, EN ? S.gorsel_atif_en || S.gorsel_atif : S.gorsel_atif, 1400, "", S.odak) : null;
    if (f) kok.appendChild(f); else kok.classList.add("gorselsiz");
    var m = el("div", "t4-manset-m"), ust = el("div", "t4-ust-et");
    if (S.yer) ust.appendChild(el("span", "t4-yer", EN ? S.yer_en || S.yer : S.yer));
    m.appendChild(ust);
    var a = el("a"); a.href = S.adres || "#"; a.appendChild(el("h1", null, EN ? S.baslik_en || S.baslik : S.baslik)); m.appendChild(a);
    var sp = EN ? S.spot_en || S.spot : S.spot; if (sp) m.appendChild(el("p", "t4-spot", sp));
    var iki = el("div", "t4-iki");
    (S.satirlar || []).forEach(function (h) {
      var r = el("a", "t4-iki-s"); r.href = h.u; r.target = "_blank"; r.rel = "noopener";
      r.append(el("span", "t4-iki-k", h.ad), el("span", "t4-iki-b", EN ? h.be || h.b : h.b), el("span", "t4-iki-z", saat(h.z)));
      iki.appendChild(r);
    });
    if (iki.childNodes.length) m.appendChild(iki);
    var alt = el("p", "t4-meta"); alt.textContent = "Alboroto · " + (S.satirlar || []).length + t(" kaynak", " sources");
    if (S.adres) { var kn = el("a", "t4-kim", EN ? S.adres_ad_en || "Full file →" : S.adres_ad || "Dosya →"); kn.href = S.adres; alt.append(" · ", kn); }
    m.appendChild(alt);
    kok.appendChild(m);
    var d = $("t4Dortlu"); d.textContent = "";
    OL.slice(0, 4).forEach(function (x) {
      KUL[x.id] = 1; var k = el("a"); k.href = olayAdres(x); var bx = bolgeO(x);
      if (bx) k.appendChild(el("span", "t4-yer", bolgeAd(bx)));
      k.append(el("span", "t4-baslik", obas(x)), el("span", "t4-meta", metaSatir(x.kaynaklar) + " · " + once(x.son)));
      d.appendChild(k);
    });
  }
  function mansetCiz() {
    var kok = $("t4Manset"); if (!kok) return; kok.textContent = "";
    if (sabitGecerli(SABIT)) return sabitCiz(kok, SABIT);
    if (MANSET && MANSET.aj && MANSET.jp) return ikiliCiz(kok, MANSET);
    kok.classList.remove("gorselsiz");
    var o = OL[0]; if (!o) { kok.appendChild(el("p", "t4-bos", t("Veri şu an okunamadı.", "Data could not be loaded."))); return; }
    KUL[o.id] = 1; bankaBirak("manset");
    MANSET_K = { olay: o.id, haber: [] };
    var f = olayFoto(o, 1400, "manset"); if (f) kok.appendChild(f);
    var m = el("div", "t4-manset-m"), a = el("a"); a.href = olayAdres(o);
    var b = bolgeO(o); if (b) m.appendChild(el("span", "t4-yer", bolgeAd(b)));
    a.appendChild(el("h1", null, obas(o))); m.appendChild(a);
    var sp = SPOT[o.id] && temiz(EN ? SPOT[o.id].en : SPOT[o.id].tr); if (sp) m.appendChild(el("p", "t4-spot", sp));
    m.appendChild(el("p", "t4-meta", "Alboroto · " + metaSatir(o.kaynaklar) + " · " + once(o.son)));
    var karar = (NOT_ONAY[o.id] || {}).durum;
    if (o.not && karar !== "reddedildi") {
      var hh = el("a", "t4-hh"); hh.href = olayAdres(o);
      var bb = el("b", null, t("Haberin haberi", "The news about the news")); if (karar !== "onaylandi") bb.appendChild(el("span", "t4-onay", t("masa onayı bekliyor", "awaiting desk review")));
      hh.append(bb, serit(o.kaynaklar), el("p", null, temiz(EN ? o.not_en || o.not : o.not))); m.appendChild(hh);
    }
    kok.appendChild(m);
    var d = $("t4Dortlu"); d.textContent = "";
    OL.slice(1, 5).forEach(function (x) {
      KUL[x.id] = 1; var k = el("a"); k.href = olayAdres(x); var bx = bolgeO(x);
      if (bx) k.appendChild(el("span", "t4-yer", bolgeAd(bx)));
      k.append(el("span", "t4-baslik", obas(x)), el("span", "t4-meta", metaSatir(x.kaynaklar) + " · " + once(x.son)));
      d.appendChild(k);
    });
  }

  // ---- son haberler: bir büyük, iki orta, iki küçük kart (DESEN.dort)
  var HABER = {}, GOR_H = {};
  function sonCiz(L) {
    var kok = $("t4Son"); if (!kok) return; kok.textContent = ""; bankaBirak("son"); var gor = {};
    var A = cevriliOnce(L).filter(function (h) { if (!uygun(h) || gor[h.kaynak] || !bolgeOf(baslikH(h))) return false; gor[h.kaynak] = 1; return true; });
    if (!A.length) A = L.filter(function (h) { if (!uygun(h) || gor[h.kaynak]) return false; gor[h.kaynak] = 1; return true; });
    basCanli("t4SonBas", A.map(function (h) { return h.tarih; }).sort().pop());
    diz(kok, A.slice(0, 16), DESEN.dort, 5, function (h) { return haberPlan(h, "son"); }, function (h, boy, f) {
      GOR_H[h.id] = 1; return haberKart(h, boy, f);
    });
    sonDosya();
  }
  // Gelişmeler kuşağı kalktı: son haberlerdeki haber süren bir dosyaya bağlıysa kartın üstünde dosyanın adı ve canlılığı
  var HDOS = null;
  function sonDosya() {
    if (!HDOS) return;
    document.querySelectorAll("#t4Son .t4-kart[data-hid]").forEach(function (a) {
      var x = HDOS[a.getAttribute("data-hid")]; if (!x || a.querySelector(".t4-son-dos")) return;
      var canli = (x.sicak || 0) >= 2 && x.son && (Date.now() - new Date(x.son + "T12:00:00Z")) / 36e5 < 48;
      var e = el("span", "t4-son-dos" + (canli ? " canli" : ""), (canli ? t("Canlı · ", "Live · ") : t("Dosya · ", "Story · ")) + kisaAd(EN ? x.ad_en || x.ad : x.ad));
      var ic = a.querySelector("div"); if (ic) ic.insertBefore(e, ic.firstChild);
    });
  }
  function dosyaHaritasi(olaylar, dosyalar) {
    var OM = {}; (olaylar || []).forEach(function (o) { OM[o.id] = o; }); HDOS = {};
    (dosyalar || []).forEach(function (x) {
      (x.dallar || []).forEach(function (d) { (d.olaylar || []).forEach(function (e) {
        var o = OM[e.a]; (o && o.haberler || []).forEach(function (hid) { if (!HDOS[hid]) HDOS[hid] = x; });
      }); });
    });
    sonDosya();
  }
  function haberKart(h, boy, f) {
    var a = el("a", "t4-kart"), ic = el("div"); a.href = hAdres(h); a.setAttribute("data-hid", h.id);
    var b = boy !== "k" && bolgeOf(baslikH(h)); if (b) ic.appendChild(el("span", "t4-yer", bolgeAd(b)));
    ic.append(el("span", "t4-baslik", baslikH(h)), kaynakSatir(h.kaynak, h.tarih));
    if (f) { a.classList.add("gorselli"); a.appendChild(f); } a.appendChild(ic); return a;
  }

  // ---- gündem şeridi (panelin üstünde): süren dosyaların kısa adları, sonda sabit bölümler
  function kisaAd(ad) { return String(ad || "").split(/ ve | and |: /)[0].trim(); }
  function gundemSerit(TAKIP) {
    var kok = $("t4Gundem"); if (!kok) return;
    while (kok.children.length > 1) kok.removeChild(kok.lastChild);
    TAKIP.concat(DOS_L).forEach(function (x) { var a = el("a", null, kisaAd(EN ? x.ad_en || x.ad : x.ad)); a.href = dosyaAdres(x); kok.appendChild(a); });
    [["bm.html", "BM'de bu hafta", "UN this week"], ["ebu-safiye.html", "Tutuklu hekim", "Detained doctor"], ["tarihce.html", "Tarihçe", "History"]].forEach(function (x) {
      var a = el("a", "sabit", EN ? x[2] : x[1]); a.href = x[0]; kok.appendChild(a);
    });
  }

  // ---- süren dosyalar
  function takipSon(x) { return x.gelismeler.map(function (g) { return g.t.length <= 10 ? g.t + "T12:00:00Z" : g.t; }).sort().pop(); }
  // Gelişmeler: ana sayfada yana kayan dosya şeridi, dosyalar sayfasında ızgara. Her kartta görsel, canlılık,
  // son iki gelişme ve son 14 günün olay sayısı (nabız).
  function dosyaGorsel(x, w) {
    if (FOTO[x.id]) return dosyaFoto(x.id, w, "dosya");
    var u = BANKA.filter(function (g) { return g.id === "u-d-" + x.id && !BKUL[g.id]; })[0] || bankaPlan([x.ad, x.ad_en].join(" · "), x.id);
    return u ? bankaKutu(u, w, "dosya") : null;
  }
  function nabizCiz(n) {
    var m = Math.max.apply(null, n.concat([1])), d = el("span", "t4-nabiz"); d.setAttribute("aria-hidden", "true");
    n.forEach(function (v, i) { var b = el("i"); b.style.height = Math.max(2, Math.round(v / m * 18)) + "px"; if (i >= n.length - 2 && v) b.className = "son"; d.appendChild(b); });
    return d;
  }
  function dosyalarCiz(TAKIP) {
    var kok = $("t4Dosyalar"); if (!kok) return; kok.textContent = ""; bankaBirak("dosya");
    kok.className = "t4-dos-serit izgara" + (SAYFA === "ana" ? " uc3" : "");
    function sonT0(x) { return x.takip ? takipSon(x) : (x.son ? x.son + "T12:00:00Z" : ""); }
    var L = TAKIP.concat(DOS_L).sort(function (p, q) { return sonT0(q).localeCompare(sonT0(p)); }).slice(0, N(6, 99)), enSon = "";   // en son güncellenen önde
    L.forEach(function (x, sira) {
      var a = el("a", "t4-kart t4-dos-kart"), ic = el("div", "t4-dos-ic"); a.href = dosyaAdres(x);
      var f = dosyaGorsel(x, 560); if (f) a.appendChild(f); a.appendChild(ic);
      var oid = []; (x.dallar || []).forEach(function (d) { (d.olaylar || []).forEach(function (e) { if (e.a) oid.push(e.a); }); });
      if (oid.length) a.setAttribute("data-olaylar", oid.join(" "));
      var sonT = x.takip ? takipSon(x) : (x.son ? x.son + "T12:00:00Z" : "");
      if (sonT > enSon) enSon = sonT;
      var saatOnce = sonT ? (Date.now() - new Date(sonT)) / 36e5 : 999;
      var canli = x.takip ? saatOnce < 12 : (x.sicak || 0) >= 2 && saatOnce < 48;
      var ust = el("div", "t4-dos-ust");
      ust.appendChild(el("span", canli ? "t4-canli" : "t4-suruyor", canli ? t("Canlı", "Live") : t("Sürüyor", "Ongoing")));
      if (sonT) ust.appendChild(el("span", "t4-meta", x.takip ? once(sonT) : gunAd(sonT)));
      ic.append(ust, el("span", "t4-baslik", EN ? x.ad_en || x.ad : x.ad));
      var son = [];
      if (x.takip) son = x.gelismeler.slice().sort(function (p, q) { return q.t.localeCompare(p.t); }).slice(0, 4).map(function (g) { return [g.t, EN ? g.be : g.b]; });
      else x.dallar.forEach(function (d) { (d.olaylar || []).forEach(function (e) { son.push([e.g, temiz(EN ? e.be || e.b : e.b)]); }); });
      var gor = {}; son = son.sort(function (p, q) { return String(q[0]).localeCompare(String(p[0])); }).filter(function (z) { if (!z[1] || gor[z[1]]) return false; gor[z[1]] = 1; return true; }).slice(0, 2);
      var ul = el("ul", "t4-dos-son");
      son.forEach(function (z) { var li = el("li"); li.append(el("time", null, z[0].length > 10 ? saat(z[0]) + " · " + gunAd(z[0]) : gunAd(z[0] + "T12:00:00Z")), el("span", null, z[1])); ul.appendChild(li); });
      ic.appendChild(ul);
      if (x.nabiz && x.nabiz.length) {
        var alt = el("div", "t4-dos-alt"), top = x.nabiz.reduce(function (p, q) { return p + q; }, 0);
        alt.append(nabizCiz(x.nabiz), el("span", "t4-meta", top + t(" olay · 14 gün", " events · 14 days")));
        ic.appendChild(alt);
      }
      kok.appendChild(a); void sira;
    });
    gelismeVideo();
    basCanli("t4DosBas", DOS_GUN || enSon);
    if (false && SAYFA === "ana" && !kok.parentNode.querySelector(".t4-kaydir")) {   // 3+3 ızgarada kaydırma düğmesi gerekmiyor
      var k = el("div", "t4-kaydir");
      [["‹", -1, t("Geri", "Back")], ["›", 1, t("İleri", "Forward")]].forEach(function (z) {
        var b = el("button", null, z[0]); b.type = "button"; b.setAttribute("aria-label", z[2]);
        b.onclick = function () { kok.scrollBy({ left: z[1] * Math.max(280, kok.clientWidth * 0.8), behavior: "smooth" }); };
        k.appendChild(b);
      });
      var nav = kok.parentNode.querySelector(".t4-bas nav"); if (nav) nav.appendChild(k);
    }
  }
  // bölüm başlığında canlılık: son güncellemeden bu yana geçen süre
  function basCanli(baslikId, tarih) {
    var h = $(baslikId); if (!h || !tarih) return; var bas = h.parentNode, eski = bas.querySelector(".t4-bas-canli"); if (eski) eski.remove();
    var yeni = (Date.now() - new Date(tarih)) / 36e5 < 6, s = el("span", "t4-bas-canli" + (yeni ? " yeni" : ""), (yeni ? t("canlı · ", "live · ") : t("güncellendi · ", "updated · ")) + once(tarih));
    var ar = bas.querySelector(".t4-ar"); (ar && ar.previousElementSibling === h ? ar : h).insertAdjacentElement("afterend", s);
  }

  // ---- görüş ve analiz
  // Bölge ile Amerika yan yana: her iki sütunda sabit kaynaklar (her kaynağın son yazısı), iki sütun hep eşit sayıda kart.
  // Sıra elle verilir; bölge sütununda Al-Zaytouna gibi Arap ve Türk düşünce kuruluşları başta.
  var PAR_BOLGE = [253, 254, 255, 251, 252, 256, 244, 245, 249, 250, 280, 1, 26, 32, 30],
      PAR_ABD = [282, 266, 261, 178, 283, 262, 278, 276, 78, 17, 290, 288],
      BOLGE_ULKE = /^(Filistin|Lübnan|Katar|Türkiye|Mısır|Ürdün|Suriye|Irak|İran|Suudi Arabistan|BAE|Kuveyt|Bahreyn|Umman|Yemen|Cezayir|Fas|Tunus|Libya|Sudan)$/,
      GERI_PLAN = { 246: 1 },   // İRAM: öngörüleri tutmadı; ana sayfada yok, görüş sayfasında en sonda
      BOLGE_DIS = { 252: 1, 256: 1, 280: 1, 29: 1, 30: 1, 145: 1, 32: 1, 16: 1, 28: 1, 128: 1 };   // bölgenin sesi olup bölge dışında yayımlananlar
  function yakaBolge(id) { var k = K[id] || {}; return BOLGE_DIS[id] ? "bolge" : BOLGE_ULKE.test(k.ulke || "") ? "bolge" : k.ulke === "ABD" ? "abd" : "diger"; }
  function gorusKart(x, cls) {
    var a = dis(el("a", "t4-kart t4-par-kart" + (cls ? " " + cls : ""))); a.href = x.url;
    var ust = el("span", "t4-alt-satir"); ust.append(logo(x.kaynak, 40, true), el("span", "t4-kunye-yazi", x.kurum)); a.appendChild(ust);
    a.append(el("span", "t4-baslik", temiz(EN ? x.baslik_en : x.baslik_tr)), el("span", "t4-meta", (x.dusunce && x.dusunce !== "None" ? t("Düşünce kuruluşu · ", "Think tank · ") : "") + once(x.tarih)));
    return a;
  }
  function gorusParalel(T, kok, adet) {
    var son = {};
    T.forEach(function (a) { if (!son[a.kaynak]) son[a.kaynak] = a; });   // T tarihe göre yeniden eskiye sıralı
    var B = PAR_BOLGE.map(function (i) { return son[i]; }).filter(Boolean), A = PAR_ABD.map(function (i) { return son[i]; }).filter(Boolean);
    var n = Math.min(B.length, A.length, adet); if (n < 1) return [];
    // ayrım görünmez: kartlar bölge, Amerika, bölge, Amerika… diye dizilir, başlık yok
    var sar = el("div", "t4-par" + (SAYFA === "ana" ? " ana" : ""));
    for (var i = 0; i < n; i++) { sar.appendChild(gorusKart(B[i])); sar.appendChild(gorusKart(A[i])); }
    kok.parentNode.insertBefore(sar, kok.nextSibling);
    return B.slice(0, n).concat(A.slice(0, n)).map(function (x) { return x.id; });
  }
  // ---- manşet videosu: manşet olayına editörün eklediği video sessiz, döngüde, GIF gibi oynar (yalnızca video kapağı izni varsa;
  // hareket azaltma tercihinde ve veri tasarrufu açıkken oynamaz). Verilen saniyeden 20 saniyelik parça; her 20 saniyede başa sarılır.
  // İzin yoksa manşet fotoğrafının üstünde "Video" düğmesi habere gider.
  var MANSET_K = null;
  function izinVar() { try { return localStorage.getItem("alb-video-onay") === "evet"; } catch (e) { return false; } }
  function mansetBul(L) {
    if (!MANSET_K) return null;
    return (L || []).filter(function (x) {
      return (MANSET_K.olay && (x.olay === MANSET_K.olay || (x.olaylar || []).indexOf(MANSET_K.olay) >= 0)) || (x.haberler || []).some(function (i) { return MANSET_K.haber.indexOf(i) >= 0; });
    })[0] || null;
  }
  function mansetVideo(L) {
    var kok = $("t4Manset"); if (!kok || !MANSET_K || kok.querySelector(".t4-mvid,.t4-mvid-dugme")) return;
    var v = mansetBul(L);
    if (!v || !/^[A-Za-z0-9_-]{11}$/.test(v.yt || "")) return;
    var f = kok.querySelector("figure");
    if (!f) { f = el("figure", "t4-gorsel t4-mvid-bos"); kok.insertBefore(f, kok.firstChild); kok.classList.remove("gorselsiz"); }
    var git = el("a", "t4-mvid-dugme", "▶ " + t("Videoyu sesli izle", "Watch with sound")); git.href = v.sayfa; f.appendChild(git);
    if (!izinVar() || !hareketOlur()) return;
    var kap = el("div", "t4-mvid"); f.insertBefore(kap, git);
    kok.classList.add(v.dikey ? "dikey-video" : "yatay-video");   // kutu videonun kendi oranını alır (9:16 ya da 16:9); başlık ona göre yerleşir
    sessizDongu(kap, v);
    var ad = f.querySelector("figcaption"); if (ad) ad.textContent = t("Video: ", "Video: ") + (v.kanal || "YouTube") + " · YouTube";
    else f.appendChild(el("figcaption", null, t("Video: ", "Video: ") + (v.kanal || "YouTube") + " · YouTube"));
  }
  // YouTube videosunu kutuyu kaplayacak boyda, sessiz ve döngüde oynatır (verilen saniyeden 20 saniyelik parça)
  var DONGU = {};
  // Sayfayı yavaşlatmasın diye: oynatıcı sayfa yüklendikten sonra ve kutu ekrana gelince kurulur; ekrandan çıkınca durur.
  // Dikey (Shorts) video büyütülmez: ortada tam boyunda oynar, iki yanı kapağın bulanık hâliyle dolar.
  function sessizDongu(kap, v) {
    var bas = v.bas || 0, fr = null, sahne = kap, gorunur = false, zaman = null; DONGU[v.yt] = 1;
    if (v.dikey) {
      kap.classList.add("dikey");
      var ark = el("span", "t4-mvid-ark"); ark.style.backgroundImage = "url(https://i.ytimg.com/vi/" + v.yt + "/hqdefault.jpg)"; kap.appendChild(ark);
      sahne = el("span", "t4-mvid-sahne"); kap.appendChild(sahne);
    }
    function sigdir() {
      if (!fr) return;
      var W, H, w, h;
      if (v.dikey) {   // görüntü 9:16, oynatıcı 16:9: orta alan görüntünün eninde
        h = kap.clientHeight; if (!h) return;
        sahne.style.width = Math.min(kap.clientWidth, h * 9 / 16) + "px"; H = h; W = h * 16 / 9;
      } else {
        w = sahne.clientWidth; h = sahne.clientHeight; if (!w || !h) return; W = Math.max(w, h * 16 / 9); H = W * 9 / 16; if (H < h) { H = h; W = H * 16 / 9; } }
      fr.style.width = W + "px"; fr.style.height = H + "px";
    }
    function komut(fn, args) { try { fr && fr.contentWindow.postMessage(JSON.stringify({ event: "command", func: fn, args: args || [] }), "*"); } catch (e) {} }
    function kur() {
      if (fr) return;
      fr = el("iframe");
      fr.src = "https://www.youtube-nocookie.com/embed/" + v.yt + "?autoplay=1&mute=1&controls=0&playsinline=1&rel=0&modestbranding=1&disablekb=1&iv_load_policy=3&enablejsapi=1" + (bas ? "&start=" + bas : "");
      fr.title = t("Sessiz video: ", "Muted video: ") + (v.video || ""); fr.tabIndex = -1; fr.setAttribute("aria-hidden", "true");
      fr.allow = "autoplay; encrypted-media; picture-in-picture";
      sahne.appendChild(fr); sigdir();
      if (window.ResizeObserver) new ResizeObserver(sigdir).observe(kap); else addEventListener("resize", sigdir);
      zaman = setInterval(function () { if (gorunur && !document.hidden) { komut("seekTo", [bas, true]); komut("playVideo"); } }, 20000);
    }
    function bekle(f) { if (document.readyState === "complete") setTimeout(f, 1200); else addEventListener("load", function () { setTimeout(f, 1200); }, { once: true }); }
    bekle(function () {
      if (!window.IntersectionObserver) { gorunur = true; return kur(); }
      new IntersectionObserver(function (E) {
        gorunur = E[0].isIntersecting;
        if (gorunur) { if (!fr) kur(); else komut("playVideo"); } else komut("pauseVideo");
      }, { rootMargin: "200px 0px" }).observe(kap);
    });
  }
  function hareketOlur() { return !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) && !(navigator.connection && navigator.connection.saveData); }
  // ---- videolar: data/video-kart.json (haber sayfaları üretilirken yazılır); kapak yalnızca izinle (site/onay.js)
  function videolarCiz(d) {
    var kok = $("t4Videolar"); if (!kok) return; kok.textContent = "";
    var mv = mansetBul((d && d.videolar) || []);   // manşette oynayan video bantta tekrar etmez
    var L = ((d && d.videolar) || []).filter(function (v) { return v !== mv && /^[A-Za-z0-9_-]{11}$/.test(v.yt || "") && v.sayfa && (!EN || v.baslik_en); }).slice(0, 5);
    var bol = kok.closest("section"); if (bol) bol.hidden = !L.length;
    VKART = (d && d.videolar) || [];
    function sure(v) { return v.bas > 0 ? Math.floor(v.bas / 60) + ":" + ("0" + v.bas % 60).slice(-2) : ""; }
    // büyük video: başlık görüntünün üstünde; izin varsa sessiz döngüde oynar
    var v0 = L[0]; if (!v0) { mansetVideo(VKART); return; }
    var A = el("a", "t4-vid buyuk"); A.href = v0.sayfa;
    var K0 = vidKapak(v0, !(izinVar() && hareketOlur()));
    var ust = el("span", "t4-vid-ust");
    ust.append(el("span", "t4-vid-etiket", "▶ " + t("Video", "Video") + (sure(v0) ? " · " + sure(v0) + t("’den", "") : "")),
      el("span", "t4-vid-bas", EN ? v0.baslik_en : v0.baslik), el("span", "t4-vid-kanal", (v0.kanal || "YouTube") + " · " + once(v0.tarih)));
    K0.appendChild(ust); A.appendChild(K0); kok.appendChild(A);
    if (izinVar() && hareketOlur()) { var dk = el("span", "t4-mvid"); K0.insertBefore(dk, ust); sessizDongu(dk, v0); }
    // yandaki liste
    var Y = el("div", "t4-vid-liste");
    L.slice(1).forEach(function (v) {
      var a = el("a", "t4-vid kucuk"); a.href = v.sayfa;
      var k = vidKapak(v, true); k.appendChild(el("span", "t4-vid-ok", "▶"));
      if (sure(v)) k.appendChild(el("span", "t4-vid-sure", sure(v)));
      var m = el("span", "t4-vid-m"); m.append(el("span", "t4-vid-bas", EN ? v.baslik_en : v.baslik), el("span", "t4-vid-kanal", (v.kanal || "YouTube") + " · " + once(v.tarih)));
      a.append(k, m); Y.appendChild(a);
    });
    if (Y.children.length) kok.appendChild(Y);
    if (window.albVideoOnay) window.albVideoOnay();
    VKART = (d && d.videolar) || [];
    mansetVideo(VKART); kacirmaVideo(); gelismeVideo();
  }
  var VKART = [];
  // ortak video kapağı. anim: YouTube'un videodan aldığı karelerle hareketli kapak (oynatıcı yok; site/onay.js)
  function vidKapak(v, anim) {
    var k = el("span", "t4-vid-kapak" + (v.dikey ? " dikey" : "")); k.setAttribute("data-yt-kapak", v.yt);
    if (anim) k.setAttribute("data-yt-anim", "");
    return k;
  }
  // gelişmeler: dosyanın olaylarından birine bağlı video varsa kart görseli hareketli video kapağına döner
  function gelismeVideo() {
    if (!VKART.length) return;
    var kul = {}, mv = mansetBul(VKART); if (mv) kul[mv.yt] = 1;
    document.querySelectorAll(".t4-dos-kart[data-olaylar]").forEach(function (a) {
      if (a.querySelector(".t4-dos-vid")) return;
      var oid = a.getAttribute("data-olaylar").split(" ");
      var v = VKART.filter(function (x) { return !kul[x.yt] && (!EN || x.baslik_en) && (x.olaylar || [x.olay]).some(function (o) { return oid.indexOf(o) >= 0; }); })[0];
      if (!v) return; kul[v.yt] = 1;
      var k = vidKapak(v, true); k.classList.add("t4-dos-vid");
      k.append(el("span", "t4-vid-etk", "▶ " + t("Video", "Video")), el("span", "t4-vid-kanal-chip", v.kanal || "YouTube"));
      var f = a.querySelector(".t4-gorsel"); if (f) f.replaceWith(k); else a.insertBefore(k, a.firstChild);
    });
    if (window.albVideoOnay) window.albVideoOnay();
  }
  window.addEventListener("alb-onay", function () {   // izin sayfa açıkken verildi: manşet videosu başlasın
    var kok = $("t4Manset");
    if (kok && !kok.querySelector(".t4-mvid")) kok.querySelectorAll(".t4-mvid-dugme").forEach(function (x) { x.remove(); });
    if (VKART.length) videolarCiz({ videolar: VKART });
  });
  function gorusCiz(d) {
    var kok = $("t4Gorus"); if (!kok) return; kok.textContent = "";
    var eski = kok.parentNode.querySelector(".t4-par"); if (eski) eski.remove();
    var sinir = Date.now() - N(5, 14) * 864e5, gor = {};
    var T = ((d && d.analizler) || []).filter(function (a) { var b = temiz(EN ? a.baslik_en : a.baslik_tr); return b && !YABANCI.test(b) && !FOTO_ALTI.test(b) && !(K[a.kaynak] || {}).geri && (K[a.kaynak] || {}).katman !== "veri" && !(SAYFA === "ana" && GERI_PLAN[a.kaynak]); })
      .sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
    var kullanildi = {};
    gorusParalel(T, kok, SAYFA === "ana" ? 0 : 8).forEach(function (id) { kullanildi[id] = 1; });   // ana sayfada ek satır yok
    var L = T.filter(function (a) { return new Date(a.tarih) > sinir && !kullanildi[a.id]; })
      .filter(function (a) { gor[a.kaynak] = (gor[a.kaynak] || 0) + 1; return gor[a.kaynak] <= N(1, 3); });
    // önce düşünce kuruluşları ve uluslararası ilişkiler yayınları, sonra bölge basını, en son izlenen yayınlar;
    // Amerikan yayınları ana bölümün üçte birini geçmez (sütunlardaki eşitlik ayrıca korunuyor)
    function sinif(a) { var k = K[a.kaynak] || {}; return ((k.dusunce || a.dusunce) ? 0 : k.oncelik ? 2 : k.tur === "izle" ? 6 : 4) + (yakaBolge(a.kaynak) === "bolge" ? 0 : 1) + (GERI_PLAN[a.kaynak] ? 20 : 0); }
    L = L.map(function (a, i) { return [sinif(a), i, a]; }).sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; })
      .map(function (x) { return x[2]; });
    var hedef = N(7, 300), abdSinir = Math.floor(hedef / 3), abd = 0;
    L = L.filter(function (a) { if (yakaBolge(a.kaynak) !== "abd") return true; abd += 1; return abd <= abdSinir; }).slice(0, hedef);
    L.forEach(function (x, i) {
      var tur = x.dusunce && x.dusunce !== "None" ? t("Düşünce kuruluşu", "Think tank") : t("Analiz", "Analysis");
      var a = dis(el("a", "t4-kart " + (i === 0 ? "bas" : "yazar"))); a.href = x.url;
      if (i === 0) { var ust = el("span", "t4-alt-satir"); ust.append(logo(x.kaynak, 56, true), el("span", "t4-kunye-yazi", x.kurum)); a.appendChild(ust); }
      else a.appendChild(logo(x.kaynak, 84, true));
      if (i !== 0) a.appendChild(el("span", "t4-kunye-yazi", x.kurum));
      a.append( el("span", "t4-baslik", temiz(EN ? x.baslik_en : x.baslik_tr)), el("span", "t4-tur", tur), el("span", "t4-meta", (x.ulke ? x.ulke + " · " : "") + once(x.tarih)));
      kok.appendChild(a);
    });
    kok.closest("section").hidden = !L.length && !kok.parentNode.querySelector(".t4-par");
    sayfala(kok, 42, 24);
    if (SAYFA === "gorus") eskiGorus(d, 14);
  }

  // ---- gündem sayfası: bütün olaylar, puan sırasıyla
  function gundemListeCiz() {
    var kok = $("t4GundemListe"); if (!kok) return; kok.textContent = ""; bankaBirak("gundem");
    if (!OL.length) { kok.appendChild(el("p", "t4-bos", t("Veri şu an okunamadı.", "Data could not be loaded."))); return; }
    diz(kok, OL.slice(0, 40), DESEN.ucUzun, 40, function (o) { return olayPlan(o, "gundem"); }, function (o, boy, f) {
      var a = el("a", "t4-kart"), ic = el("div"); a.href = olayAdres(o); if (f) a.appendChild(f); a.appendChild(ic);
      var b = bolgeO(o); if (b) ic.appendChild(el("span", "t4-yer", bolgeAd(b)));
      ic.appendChild(el("span", "t4-baslik", obas(o)));
      var sp = SPOT[o.id] && temiz(EN ? SPOT[o.id].en : SPOT[o.id].tr); if (sp) ic.appendChild(el("span", "t4-ozet", sp));
      ic.append(serit(o.kaynaklar), el("span", "t4-meta", metaSatir(o.kaynaklar) + " · " + once(o.son)));
      return a;
    });
  }

  // ---- en çok yazılanlar
  function enCokCiz() {
    var ol = $("t4EnCok"); if (!ol) return; ol.textContent = "";
    var L = OL.slice().sort(function (a, b) { return kampSay(b.kaynaklar).n - kampSay(a.kaynaklar).n; }).slice(0, 6);
    L.forEach(function (o) {
      var li = el("li"), a = el("a"); a.href = olayAdres(o); var m = el("span");
      m.append(el("span", "t4-baslik", obas(o)), el("br"), el("span", "t4-meta", metaSatir(o.kaynaklar)));
      a.appendChild(m); li.appendChild(a); ol.appendChild(li);
    });
    var y = $("t4HaberinHaberi"); y.textContent = "";
    var o = OL.slice(1).filter(function (x) { return x.not && (NOT_ONAY[x.id] || {}).durum !== "reddedildi"; })[0];
    if (!o) { y.hidden = true; return; }
    var bb = el("span", "t4-yer", t("Haberin haberi", "The news about the news"));
    if ((NOT_ONAY[o.id] || {}).durum !== "onaylandi") bb.appendChild(el("span", "t4-onay", t("masa onayı bekliyor", "awaiting desk review")));
    y.append(bb, el("span", "t4-baslik", obas(o)), serit(o.kaynaklar),
      el("p", "t4-meta", temiz(EN ? o.not_en || o.not : o.not)));
    var k = el("a", "t4-kaynak", t("Kim nasıl yazdı →", "Who wrote what →")); k.href = olayAdres(o); y.appendChild(k);
  }

  // ---- bölgeler: ana sayfada sıkı ızgara (7 bölge ve ülkelerin basını), bölgeler sayfasında her bölge için derin panel
  var TAKIP_L = [];
  function bolgeDosyalari(g) { return TAKIP_L.concat(DOS_L).filter(function (x) { return grupB(x.bolge) === g; }); }
  function dosyaSon(x) {
    if (x.takip) { var G = x.gelismeler.slice().sort(function (p, q) { return q.t.localeCompare(p.t); })[0]; return G ? [G.t, EN ? G.be : G.b] : null; }
    return x.son_b ? [x.son || "", temiz(EN ? x.son_be || x.son_b : x.son_b)] : null;
  }
  function baslikSatiri(h) {
    var li = el("li"), a = el("a"); a.href = hAdres(h);
    var ust = el("span", "t4-alt-satir"), k = el("span", "t4-kaynak"); k.append(logo(h.kaynak, 14), document.createTextNode((K[h.kaynak] || {}).ad || ""));
    ust.append(k, el("span", "t4-meta", saat(h.tarih) + " · " + gunAd(h.tarih)));
    a.append(ust, el("span", "t4-baslik", baslikH(h))); li.appendChild(a); return li;
  }
  function bolgeDerin(g, ev, hs) {
    var s = el("section", "t4-bd"); s.id = g[2];
    var yayin = {}; ev.forEach(function (o) { (o.kaynaklar || []).forEach(function (i) { if (sayilir(i)) yayin[i] = 1; }); });
    var bas = el("header", "t4-bd-bas"); bas.append(el("h2", null, EN ? g[1] : g[0]),
      el("span", "t4-meta", [ev.length + t(" olay", " events"), Object.keys(yayin).length + t(" yayın", " outlets"), t("son iki günde ", "") + hs.length + t(" başlık", " headlines in two days")].join(" · ")));
    s.appendChild(bas);
    var izg = el("div", "t4-bd-izgara");
    // 1. ana olay
    var ana = el("div", "t4-bd-ana");
    if (ev.length) {
      var o = ev[0], a = el("a"); a.href = olayAdres(o);
      var f = olayFoto(o, 900, "bolge"); if (f) a.appendChild(f);
      var ic = el("div", "t4-bd-ana-m"); ic.appendChild(el("span", "t4-baslik buyuk", obas(o)));
      var sp = SPOT[o.id] && temiz(EN ? SPOT[o.id].en : SPOT[o.id].tr); if (sp) ic.appendChild(el("span", "t4-ozet", sp));
      ic.append(serit(o.kaynaklar), el("span", "t4-meta", metaSatir(o.kaynaklar) + " · " + once(o.son)), el("span", "t4-kaynak", t("Kim nasıl yazdı →", "Who wrote what →")));
      a.appendChild(ic); ana.appendChild(a);
    } else if (hs.length) {
      var h0 = hs[0], a0 = el("a"); a0.href = hAdres(h0); var f0 = haberGorsel(h0, 900, "bolge"); if (f0) a0.appendChild(f0);
      var i0 = el("div", "t4-bd-ana-m"); i0.append(el("span", "t4-baslik buyuk", baslikH(h0)), kaynakSatir(h0.kaynak, h0.tarih)); a0.appendChild(i0); ana.appendChild(a0);
    }
    izg.appendChild(ana);
    // 2. öteki olaylar ve süren dosya
    var orta = el("div", "t4-bd-orta");
    if (ev.length > 1) {
      orta.appendChild(el("h3", null, t("Öteki olaylar", "Other events")));
      var ul = el("ul", "t4-bd-liste");
      ev.slice(1, 7).forEach(function (o) { var li = el("li"), a = el("a"); a.href = olayAdres(o); a.append(el("span", "t4-baslik", obas(o)), el("span", "t4-meta", metaSatir(o.kaynaklar) + " · " + once(o.son))); li.appendChild(a); ul.appendChild(li); });
      orta.appendChild(ul);
    }
    bolgeDosyalari(g).slice(0, 2).forEach(function (x) {
      var d = el("a", "t4-bd-dosya"); d.href = dosyaAdres(x); var z = dosyaSon(x);
      d.append(el("span", "t4-suruyor", t("Süren dosya", "Ongoing story")), el("span", "t4-baslik", EN ? x.ad_en || x.ad : x.ad));
      if (z) d.append(el("span", "t4-meta", (z[0] ? (z[0].length > 10 ? saat(z[0]) + " · " + gunAd(z[0]) : gunAd(z[0] + "T12:00:00Z")) + " · " : "") + z[1]));
      orta.appendChild(d);
    });
    izg.appendChild(orta);
    // 3. son başlıklar ve bölgenin kendi basını
    var sag = el("div", "t4-bd-sag"), kis = {}, gor = {};
    sag.appendChild(el("h3", null, t("Son başlıklar", "Latest headlines")));
    var ul2 = el("ul", "t4-bd-baslik");
    hs.slice(ev.length ? 0 : 1).filter(function (h) { kis[h.kaynak] = (kis[h.kaynak] || 0) + 1; return kis[h.kaynak] <= 2; }).slice(0, 8).forEach(function (h) { gor[h.id] = 1; ul2.appendChild(baslikSatiri(h)); });
    sag.appendChild(ul2);
    var yerel = Object.keys(HABER).map(function (i) { return HABER[i]; }).filter(function (h) { return !gor[h.id] && uygun(h) && g[4].indexOf((K[h.kaynak] || {}).ulke) >= 0; })
      .sort(function (p, q) { return String(q.tarih).localeCompare(String(p.tarih)); });
    if (yerel.length) {
      // bölgenin kendi basını ana olayın altında: sütunlar dengelensin
      var kis2 = {}, yb = el("div", "t4-bd-yerel"); yb.appendChild(el("h3", null, t(g[0] + " basını ne yazıyor", "What the " + g[1] + " press is writing")));
      var ul3 = el("ul", "t4-bd-baslik");
      cevriliOnce(yerel).filter(function (h) { kis2[h.kaynak] = (kis2[h.kaynak] || 0) + 1; return kis2[h.kaynak] <= 1; }).slice(0, 5).forEach(function (h) { ul3.appendChild(baslikSatiri(h)); });
      yb.appendChild(ul3); ana.appendChild(yb);
    }
    izg.appendChild(sag);
    s.appendChild(izg);
    return s;
  }
  // Dünya basını: sekiz ülke/bölge grubundan son Türkçe başlıklar; her yayından önce birer haber
  var DUNYA = [["ABD", "United States", "abd", ["ABD"]], ["İngiltere", "Britain", "ingiltere", ["İngiltere"]], ["Fransa", "France", "fransa", ["Fransa"]],
    ["Almanya", "Germany", "almanya", ["Almanya"]], ["İtalya", "Italy", "italya", ["İtalya"]], ["İspanya", "Spain", "ispanya", ["İspanya"]],
    ["Rusya", "Russia", "rusya", ["Rusya"], 2], ["Çin", "China", "cin", ["Çin"], 1], ["Hindistan ve Pakistan", "India and Pakistan", "hindistan-pakistan", ["Hindistan", "Pakistan"], 1],
    ["Malezya ve Endonezya", "Malaysia and Indonesia", "malezya-endonezya", ["Malezya", "Endonezya"]], ["Afrika", "Africa", "afrika", null],
    ["Latin Amerika", "Latin America", "latin-amerika", ["Meksika", "Venezuela", "Brezilya", "Arjantin"], 1]];   // 5. öge: 1 = bölge şartı yok, yalnız dil süzgeci; 2 = dil süzgeci de yok (RT Arabic de Rus basınıdır)
  // Dünya basını, iki parça: (1) "Aynı gün, N ülke": günün olayının her ülke basınındaki başlığı, alt alta;
  // (2) ülke şeridi: son 24 saatte o ülkenin basınında Gazze-Filistin haberlerinin payı ve en yeni Gazze başlığı.
  // Ülkeler sayfasında (derin) bunların altına ülke panoları gelir. Pay çubuğu haber oranıdır, kayıp sayısı değil.
  var GAZZE_RE = /Gazze|Gaza|Filistin|Palestin|Batı Şeria|West Bank|Refah|Rafah|Han Yunus|Khan Yunis|Kudüs|Jerusalem|UNRWA|Hamas|Cenin|Jenin|Nablus|Ramallah/i;
  function dunyaUye(g, k) {
    if (!k) return false;
    var dilOk = ["ar", "fa", "he", "tr"].indexOf(k.dil) < 0;
    if (!g[3]) return k.bolge === "Afrika";
    if (g[3].indexOf(k.ulke) < 0) return false;
    return g[4] === 2 ? true : g[4] ? dilOk : g[3].length > 1 || (k.bolge === g[3][0] && dilOk);
  }
  function dunyaGrup(kId) { var k = K[kId]; for (var i = 0; i < DUNYA.length; i++) if (dunyaUye(DUNYA[i], k)) return DUNYA[i]; return null; }
  function dKok(x) { return String(x || "").toLocaleLowerCase("tr").replace(/[’'`"“”.,:;!?()«»\-]/g, " ").split(/\s+/).filter(function (w) { return w.length >= 4; }).map(function (w) { return w.slice(0, 5); }); }
  function dOrtak(a, b) { var n = 0, S = {}; a.forEach(function (w) { S[w] = 1; }); b.forEach(function (w) { if (S[w]) { n++; S[w] = 0; } }); return n; }
  function gAd(g) { return EN ? g[1] : g[0]; }
  function dSatirLink(h) {
    var li = el("li"), a = el("a"); a.href = hAdres(h);
    a.append(el("span", "t4-baslik", baslikH(h)), el("span", "t4-db-y", " · " + ((K[h.kaynak] || {}).ad || "") + " · " + saat(h.tarih)));
    li.appendChild(a); return li;
  }

  function dunyaCiz() {
    var kok = $("t4Dunya"); if (!kok) return; kok.textContent = "";
    var derin = SAYFA === "dunya";
    var tum = Object.keys(HABER).map(function (i) { return HABER[i]; }).filter(function (h) { return cevrili(h) && onde(h.kaynak) && h.ilgili !== false; })
      .sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
    if (!tum.length) return;
    var sahne = el("div", "t4-db"); kok.appendChild(sahne);

    // (1) günün olayı: ilk sekiz olaydan en çok ülkenin basınına girmiş olanı (en az dört ülke). Olayın kendi başlık
    // listesi kısa olduğu için akıştaki bütün başlıklar da taranır: olay başlığıyla en az üç kök (kısa başlıkta yarısı) ortak olmalı.
    var enIyi = null;
    (OL || []).slice(0, 8).forEach(function (o) {
      var T = dKok(o.baslik), esikK = Math.max(2, Math.min(3, Math.ceil(T.length / 2))), en = {};
      var alt = o.son ? new Date(new Date(o.son).getTime() - 1728e5).toISOString() : "";
      function aday(kId, b, be, u, hid, n) {
        if (!onde(kId)) return; var g = dunyaGrup(kId); if (!g) return;
        if (!en[g[2]] || n > en[g[2]].n) en[g[2]] = { g: g, k: kId, b: b, be: be, u: u, hid: hid, n: n };
      }
      (o.basliklar || []).forEach(function (b) { var n = dOrtak(dKok(b.b), T); if (n >= 2) aday(b.k, b.b, b.be, b.u, null, n); });
      tum.forEach(function (h) { if (alt && String(h.tarih) < alt) return; var b = baslikH(h), n = dOrtak(dKok(EN ? h.baslik_tr || b : b), T); if (n >= esikK) aday(h.kaynak, h.baslik_tr || b, h.baslik_en, null, h.id, n); });
      var satir = Object.keys(en).map(function (x) { return [en[x].g, en[x]]; });
      if (satir.length >= 4 && (!enIyi || satir.length > enIyi[1].length)) enIyi = [o, satir];
    });
    if (enIyi) {
      var o = enIyi[0], S = enIyi[1].sort(function (a, b) { return DUNYA.indexOf(a[0]) - DUNYA.indexOf(b[0]); });
      var olay = el("div", "t4-db-olay");
      var ub = el("div", "t4-db-etiket"); ub.append(t("Aynı gün, " + S.length + " ülke · ", "Same day, " + S.length + " countries · "));
      var oa = el("a", null, EN ? o.baslik_en || o.baslik : o.baslik); oa.href = olayAdres(o); ub.appendChild(oa); olay.appendChild(ub);
      var ol = el("ol", "t4-db-satirlar"), ilkN = derin ? 99 : 6;
      S.forEach(function (x, i) {
        var g = x[0], b = x[1], k = K[b.k] || {}, li = el("li"); if (i >= ilkN) li.hidden = true;
        var a = el("a"); if (b.hid) a.href = "h/" + b.hid + ".html"; else if (b.u) { a.href = b.u; a.target = "_blank"; a.rel = "noopener nofollow"; }
        var by = el("span", "t4-db-b", (EN ? b.be : b.b) || b.b || b.be || ""); by.appendChild(el("span", "t4-db-y", " · " + (k.ad || "")));
        a.append(el("span", "t4-db-ulke", gAd(g)), by); li.appendChild(a); ol.appendChild(li);
      });
      olay.appendChild(ol);
      if (S.length > ilkN) {
        var dg = el("button", "t4-db-daha", t("+ " + (S.length - ilkN) + " ülke daha", "+ " + (S.length - ilkN) + " more countries")); dg.type = "button";
        dg.onclick = function () { Array.prototype.forEach.call(ol.children, function (li) { li.hidden = false; }); dg.remove(); };
        olay.appendChild(dg);
      }
      sahne.appendChild(olay);
    }

    // (2) ülke şeridi: son iki günde takip ettiğimiz yayınların bölge haberleri içinde Gazze-Filistin başlıkları.
    // Payda ülkenin bütün basını değil, yalnız bölgeye dair topladığımız haberler; bu yüzden yüzde değil "4 / 9" gösterilir.
    // Ölçüme yalnız ana sayfada kart olan yayınlar değil, ölçüm katmanındakiler de (AP, Reuters, BBC, CNN…) girer.
    // 8 haberden ya da 2 yayından azı "yetersiz veri" sayılır, sıralamaya girmez.
    var esik = new Date(Date.now() - 2 * 864e5).toISOString(), satirlar = [];
    var olc = Object.keys(HABER).map(function (i) { return HABER[i]; }).filter(function (h) { return cevrili(h) && sayilir(h.kaynak) && h.ilgili !== false; })
      .sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
    DUNYA.forEach(function (g) {
      var hs = olc.filter(function (h) { return dunyaUye(g, K[h.kaynak]); });
      if (!hs.length) return;
      var gun = hs.filter(function (h) { return String(h.tarih) >= esik; }), gz = gun.filter(function (h) { return GAZZE_RE.test(baslikH(h)); });
      var yayin = {}; gun.forEach(function (h) { yayin[h.kaynak] = 1; });
      var ny = Object.keys(yayin).length;
      satirlar.push({ g: g, hs: hs, gun: gun, gz: gz, yeter: gun.length >= 8 && ny >= 2, pay: gun.length ? gz.length / gun.length : 0, yayin: ny,
        son: gz[0] || hs.filter(function (h) { return GAZZE_RE.test(baslikH(h)); })[0] || null });
    });
    satirlar.sort(function (a, b) { return (b.yeter - a.yeter) || b.pay - a.pay || b.gun.length - a.gun.length; });
    if (satirlar.length) {
      var ser = el("div", "t4-db-serit");
      ser.appendChild(el("div", "t4-db-etiket", t("Son 48 saat · Dünya basınının bölge haberlerinde Gazze-Filistin", "Last 48 hours · Gaza-Palestine in world press coverage of the region")));
      var bs = el("div", "t4-db-sutun");
      bs.append(el("span", null, ""), el("span", null, t("Gazze / bölge haberi", "Gaza / regional")), el("span", null, t("Son Gazze başlığı", "Latest Gaza headline")));
      ser.appendChild(bs);
      satirlar.forEach(function (x) {
        var sat = el("details", "t4-db-sat" + (x.yeter ? "" : " az")), ozt = el("summary");
        var say = el("span", "t4-db-say");
        if (x.yeter) { say.append(el("b", null, String(x.gz.length)), document.createTextNode(" / " + x.gun.length)); }
        else say.appendChild(el("span", "t4-db-not", t("yetersiz veri", "too few")));
        var met = el("span", "t4-db-m", x.son ? baslikH(x.son) : t("son 48 saatte Gazze başlığı yok", "no Gaza headline in 48 hours"));
        ozt.append(el("span", "t4-db-ulke", gAd(x.g)), say, met); sat.appendChild(ozt);
        var ul = el("ul");
        ul.appendChild(el("li", "t4-db-kim", t(x.yayin + " yayından " + x.gun.length + " bölge haberi: ", x.gun.length + " regional stories from " + x.yayin + " outlets: ")
          + Object.keys(x.gun.reduce(function (o, h) { o[(K[h.kaynak] || {}).ad || h.kaynak] = 1; return o; }, {})).join(", ")));
        (x.gz.length ? x.gz : x.hs).slice(0, 5).forEach(function (h) { ul.appendChild(dSatirLink(h)); });
        if (derin) { var git = el("li", "t4-db-git"), ga = el("a", null, t("Ülkenin bütün başlıkları ↓", "All headlines ↓")); ga.href = "#" + x.g[2]; git.appendChild(ga); ul.appendChild(git); }
        sat.appendChild(ul); ser.appendChild(sat);
      });
      ser.appendChild(el("p", "t4-db-dip", t("Sayılar ülke basınının tamamını değil, o ülkeden takip ettiğimiz yayınların bölgeye dair haberlerini kapsar. "
        + "“4 / 9”: bu yayınların son iki günde bölge üzerine yayımladığı 9 haberin 4’ünün başlığında Gazze ya da Filistin geçiyor. "
        + "8 haberden ya da 2 yayından azı sıralamaya girmez. Satıra dokununca yayınlar ve başlıklar açılır.",
        "Counts cover only the regional stories of the outlets we track in each country, not its whole press. “4 / 9”: 4 of the 9 regional stories these outlets ran in two days mention Gaza or Palestine in the headline. "
        + "Fewer than 8 stories or 2 outlets are not ranked. Tap a row for outlets and headlines.")));
      sahne.appendChild(ser);
    }

    // (3) yalnız ülkeler sayfasında: ülke panoları
    if (!derin) return;
    var paneller = el("div", "t4-db-paneller"); sahne.appendChild(paneller);
    satirlar.slice().sort(function (a, b) { return DUNYA.indexOf(a.g) - DUNYA.indexOf(b.g); }).forEach(function (x) {
      var p = el("article", "t4-db-pano"); p.id = x.g[2];
      var ust = el("div", "t4-db-pano-ust"); ust.append(el("h3", null, gAd(x.g)), el("span", "t4-meta", x.yayin + t(" yayın · 24 saat", " outlets · 24h")));
      p.appendChild(ust);
      function obek(ad, L) { if (!L.length) return; p.appendChild(el("span", "t4-db-obek", ad)); var ul = el("ul"); L.forEach(function (h) { ul.appendChild(dSatirLink(h)); }); p.appendChild(ul); }
      obek(t("Gazze ve Filistin", "Gaza and Palestine"), x.hs.filter(function (h) { return GAZZE_RE.test(baslikH(h)); }).slice(0, 6));
      obek(t("Bölgeye dair", "On the region"), x.hs.filter(function (h) { return !GAZZE_RE.test(baslikH(h)); }).slice(0, 6));
      paneller.appendChild(p);
    });
  }

  // Karşılaştırmalar sayfası: aynı olay, farklı kamplardan başlıklar. Önce editörün sabitlediği karşılaştırmalar
  // (panel → data/karsilastirmalar.json), sonra gündemdeki olaylar: her kamptan bir başlık, en çok dört. Başlıklar kaynağın kendi kelimeleriyle.
  function karsSayfaCiz(elle, kokId, ana) {   // ana: ana sayfada en çok iki kart, ara başlıksız
    var kok = $(kokId || "t4Kars"); if (!kok) return; kok.textContent = "";
    var KAMP_EN = { "Filistin": "Palestine", "Arap dünyası": "Arab world", "İran": "Iran", "Türkiye": "Türkiye", "İsrail": "Israel", "Batı": "West", "Yemen": "Yemen", "Diğer": "Other", "İsrail’de muhalif basın": "Israeli dissident press" };
    function satir(kId, b, be, url, hid) {
      var k = K[kId] || {}, kamp = H.kampAd(k), li = el("li");
      li.style.setProperty("--kamp", H.KAMP_RENK[kamp] || "#6b746f");
      var a = el("a"); if (hid) a.href = "h/" + hid + ".html"; else if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener nofollow"; }
      var ust = el("span", "t4-kars-ust"); ust.append(el("b", null, EN ? (KAMP_EN[kamp] || kamp) : kamp), " · " + (k.ad || ""));
      a.append(ust, el("span", "t4-kars-b", (EN ? be : b) || b || be || "")); li.appendChild(a); return li;
    }
    function kart(baslik, href, satirlar, not) {
      var d = el("article", "t4-kars-k"), h = el("h3");
      if (href) { var a = el("a", null, baslik); a.href = href; h.appendChild(a); } else h.textContent = baslik;
      d.appendChild(h); if (not) d.appendChild(el("p", "t4-kars-not", not));
      var ol = el("ol"); satirlar.forEach(function (x) { ol.appendChild(x); }); d.appendChild(ol); return d;
    }
    var simdi = new Date().toISOString();
    var E = ((elle && elle.karsilastirmalar) || []).filter(function (x) { return x.satirlar && x.satirlar.length >= 2; });
    if (ana) E = E.slice(0, 3);
    if (E.length) {
      if (!ana) kok.appendChild(el("h2", "t4-kars-bas", t("Masanın seçtikleri", "Editors’ picks")));
      var g1 = el("div", "t4-kars");
      E.slice(0, 12).forEach(function (x) {
        g1.appendChild(kart((EN ? x.not_en || x.not : x.not) || t("Aynı olay, farklı başlıklar", "One story, different headlines"), null,
          x.satirlar.map(function (s) { return satir(s.k, s.tr, s.en, s.url, s.id); }), (x.etkin ? t("Şu an manşette · ", "On the front page · ") : "") + saat(x.baslangic)));
      });
      kok.appendChild(g1);
    }
    // olay kümesine yanlışlıkla girmiş başlıkları ayıkla: başlık, olayın başlığıyla ya da kümedeki başka bir başlıkla en az iki kök paylaşmalı
    function kok5(x) { return String(x || "").toLocaleLowerCase("tr").replace(/[’'`"“”.,:;!?()«»\-]/g, " ").split(/\s+/).filter(function (w) { return w.length >= 4; }).map(function (w) { return w.slice(0, 5); }); }
    function ortak(a, b) { var n = 0, S = {}; a.forEach(function (w) { S[w] = 1; }); b.forEach(function (w) { if (S[w]) { n++; S[w] = 0; } }); return n; }
    var otomatik = [];
    (OL || []).forEach(function (o) {
      var gor = {}, sec = [], kalan = [], yayin = {};
      var T = [kok5(o.baslik)].concat((o.basliklar || []).map(function (b) { return kok5(b.b); }));
      (o.basliklar || []).forEach(function (b, i) {
        var kb = T[i + 1]; if (ana ? ortak(kb, T[0]) < 2 : !T.some(function (x, j) { return j !== i + 1 && ortak(kb, x) >= 2; })) return;   // ana sayfada olayın başlığıyla eşleşme şart
        var k = K[b.k]; if (!k || !sayilir(b.k) || yayin[b.k]) return; yayin[b.k] = 1;
        var kamp = H.kampAd(k); if (gor[kamp]) { kalan.push(b); return; } gor[kamp] = 1; sec.push(b);
      });
      // en az iki kamp; dörde tamamlamak için aynı kamptan başka yayınlar
      if (sec.length >= 2) otomatik.push([o, sec.concat(kalan).slice(0, 4), sec.length]);
    });
    if (ana) {
      if (E.length >= 3 || (!E.length && !otomatik.length)) { if (E.length) { karsSayfala(kok); anlatiGoster(); } return; }
      otomatik = otomatik.sort(function (x, y) { return y[2] - x[2]; }).slice(0, 3 - E.length);
    } else kok.appendChild(el("h2", "t4-kars-bas", t("Gündemde kim nasıl yazdı", "How the agenda was reported")));
    if (!otomatik.length) { if (ana) { if (E.length) { karsSayfala(kok); anlatiGoster(); } return; } kok.appendChild(el("p", "t4-meta", t("Şu an iki ayrı kamptan haberi olan olay yok.", "No story currently has coverage from two different camps."))); return; }
    var g2 = el("div", "t4-kars");
    otomatik.sort(function (x, y) { return y[2] - x[2]; });   // çok kamplı olaylar önce
    otomatik.slice(0, 18).forEach(function (x) {
      var o = x[0];
      g2.appendChild(kart(EN ? o.baslik_en || o.baslik : o.baslik, olayAdres(o), x[1].map(function (b) { return satir(b.k, b.b, b.be, b.u, null); }),
        t(kampSay(o.kaynaklar).n + " yayın · ", kampSay(o.kaynaklar).n + " outlets · ") + saat(o.son)));
    });
    kok.appendChild(g2);
    if (ana) { karsSayfala(kok); anlatiGoster(); }
  }
  // Söylem analizi (Karşılaştırmalar sayfasının başı): haftalık söylem notu, editör onaylı (toplayici/soylem.py)
  function soylemCiz(liste) {
    var kok = $("t4Soylem"); if (!kok || EN) return;
    var L = (liste && liste.notlar) || []; if (!L.length) return;
    function yuzde(v) { return v == null ? "–" : "%" + v; }
    function cubuk(v, renk) { var d = el("span", "t4-sy-cubuk"), i = el("i"); i.style.width = (v || 0) + "%"; if (renk) i.style.background = renk; d.appendChild(i); return d; }
    function ciz(n) {
      kok.textContent = ""; kok.hidden = false;
      var ust = el("div", "t4-sy-ust"); ust.appendChild(el("h2", null, "Söylem analizi"));
      if (L.length > 1) {
        var sec = el("select"); sec.setAttribute("aria-label", "Hafta");
        L.forEach(function (x) { var o = el("option", null, x.ad); o.value = x.hafta; if (x.hafta === n.hafta) o.selected = true; sec.appendChild(o); });
        sec.onchange = function () { al("data/soylem/" + sec.value + ".json").then(function (y) { if (y) ciz(y); }); };
        ust.appendChild(sec);
      }
      kok.appendChild(ust);
      kok.appendChild(el("p", "t4-sy-meta", "Haftalık not · " + n.ad + " · " + n.olay + " olay, " + n.baslik_sayisi + " başlık · Yapay zekâ sayılara dayanarak yazdı, editör onayladı"));
      kok.appendChild(el("h3", "t4-sy-baslik", n.baslik));
      (n.giris || []).forEach(function (p) { kok.appendChild(el("p", "t4-sy-p", p)); });
      if ((n.bulgular || []).length) { var ul = el("ul", "t4-sy-bulgu"); n.bulgular.forEach(function (x) { ul.appendChild(el("li", null, x)); }); kok.appendChild(ul); }
      // kamp kamp sayılar
      var tw = el("div", "t4-sy-tablo"), tb = el("table");
      var th = el("tr"); ["Kamp", "Başlık", "Faili yazmayan", "Bağlam veren", "Bakış: Filistin · aktarım · İsrail/ABD", "En çok dayandığı"].forEach(function (x) { th.appendChild(el("th", null, x)); });
      var thead = el("thead"); thead.appendChild(th); tb.appendChild(thead);
      var tbody = el("tbody");
      (n.kamplar || []).forEach(function (k) {
        var tr = el("tr"), renk = H.KAMP_RENK[k.kamp] || "#6b746f";
        var c0 = el("td", "t4-sy-kamp"); c0.style.setProperty("--kamp", renk); c0.textContent = k.kamp; tr.appendChild(c0);
        tr.appendChild(el("td", "t4-sy-n", String(k.n)));
        var c2 = el("td"); c2.append(el("span", "t4-sy-sayi", yuzde(k.edilgen)), cubuk(k.edilgen, "#b3261e")); if (k.fail_n < 10) c2.appendChild(el("small", null, " (" + k.fail_n + " başlık)")); tr.appendChild(c2);
        var c3 = el("td"); c3.append(el("span", "t4-sy-sayi", yuzde(k.baglam)), cubuk(k.baglam, "#1f6e4b")); tr.appendChild(c3);
        var c4 = el("td");
        if (k.bakis) {
          var yb = el("span", "t4-sy-yigin");
          [["filistin", "#2b8a5e"], ["aktarim", "#b9c0bb"], ["israil", "#4a72c4"]].forEach(function (z) { var i = el("i"); i.style.width = (k.bakis[z[0]] || 0) + "%"; i.style.background = z[1]; i.title = z[0] + " %" + (k.bakis[z[0]] || 0); yb.appendChild(i); });
          c4.append(yb, el("small", null, (k.bakis.filistin || 0) + " · " + (k.bakis.aktarim || 0) + " · " + (k.bakis.israil || 0)));
        } else c4.textContent = "–";
        tr.appendChild(c4);
        tr.appendChild(el("td", "t4-sy-day", (k.dayanak || []).map(function (d) { return d.ad + " (" + d.n + ")"; }).join(", ")));
        tbody.appendChild(tr);
      });
      tb.appendChild(tbody); tw.appendChild(tb); kok.appendChild(tw);
      kok.appendChild(el("p", "t4-sy-not", "Oranlar yalnızca bu haftanın karşılaştırmalarına giren başlıkları sayar, yayınların bütününü değil. “Faili yazmayan”: ölüm ya da yıkım haberinde failin adının geçmediği başlıklar (“öldü”, “hayatını kaybetti”). Kamp en az 8 başlıkla gösterilir."));
      // örnek olaylar
      if ((n.ornekler || []).length) {
        kok.appendChild(el("h3", "t4-sy-ara", "Aynı olay, farklı kelimeler"));
        var g = el("div", "t4-kars");
        n.ornekler.forEach(function (o) {
          var d = el("article", "t4-kars-k"); d.appendChild(el("h3", null, o.baslik));
          if (o.yorum) d.appendChild(el("p", "t4-sy-yorum", o.yorum));
          var ol = el("ol");
          o.satirlar.forEach(function (x) {
            var li = el("li"); li.style.setProperty("--kamp", H.KAMP_RENK[x.kamp] || "#6b746f");
            var a = el("div", "t4-sy-sat"), u = el("span", "t4-kars-ust"); u.append(el("b", null, x.kamp), " · " + x.yayin);
            a.append(u, el("span", "t4-kars-b", x.baslik));
            var et = el("span", "t4-sy-etiket");
            if (x.kelime) et.appendChild(el("span", "t4-sy-kelime", "“" + x.kelime + "”"));
            if (x.fail === "edilgen") et.appendChild(el("span", "t4-sy-failsiz", "fail yazılmamış"));
            if (x.dayanak && !/^(belirsiz|gözlem)$/i.test(x.dayanak)) et.appendChild(el("span", null, "dayanak: " + x.dayanak));
            if (et.childNodes.length) a.appendChild(et);
            li.appendChild(a); ol.appendChild(li);
          });
          d.appendChild(ol); g.appendChild(d);
        });
        kok.appendChild(g);
      }
    }
    al("data/soylem/" + L[0].hafta + ".json").then(function (n) { if (n) ciz(n); });
  }
  // Söylem analizi (ana sayfa): haftanın notunun özeti; tamamı Karşılaştırmalar sayfasında. Not yoksa bölüm gizli kalır.
  function soylemAna(liste) {
    var kok = $("t4SyAna"), L = (liste && liste.notlar) || []; if (!kok || EN || !L.length) return;
    al("data/soylem/" + L[0].hafta + ".json").then(function (n) {
      if (!n || !n.baslik) return; kok.textContent = "";
      var sol = el("div", "t4-sy-ana-metin"), sag = el("div", "t4-sy-ana-kamp");
      sol.appendChild(el("p", "t4-sy-meta", n.ad + " · " + n.olay + " olay, " + n.baslik_sayisi + " başlık"));
      var h = el("a", "t4-sy-ana-bas", n.baslik); h.href = "karsilastirmalar.html"; sol.appendChild(h);
      if ((n.giris || [])[0]) sol.appendChild(el("p", "t4-sy-p", n.giris[0]));
      if ((n.bulgular || []).length) { var ul = el("ul", "t4-sy-bulgu"); n.bulgular.slice(0, 3).forEach(function (x) { ul.appendChild(el("li", null, x)); }); sol.appendChild(ul); }
      sag.appendChild(el("p", "t4-sy-kamp-bas", "Ölüm ve yıkım başlıklarında faili yazmayanlar"));
      (n.kamplar || []).filter(function (k) { return k.edilgen != null && k.fail_n >= 10; }).sort(function (p, q) { return q.edilgen - p.edilgen; }).slice(0, 6).forEach(function (k) {
        var sat = el("div", "t4-sy-kamp-sat"), i = el("i"); i.style.width = k.edilgen + "%";
        var c = el("span", "t4-sy-cubuk"); c.appendChild(i);
        var ad = el("span", "t4-sy-kamp-ad", k.kamp); ad.style.setProperty("--kamp", H.KAMP_RENK[k.kamp] || "#6b746f");
        sat.append(ad, c, el("b", null, "%" + k.edilgen)); sag.appendChild(sat);
      });
      sag.appendChild(el("p", "t4-sy-not", "Yapay zekâ sayılara dayanarak yazdı, editör onayladı."));
      kok.append(sol, sag); $("soylem").hidden = false;
    });
  }
  // Anlatılar bandı (ana sayfa): Kim nasıl yazdı ile tarafların açıklamaları tek bölümde
  function anlatiGoster() { var s = $("anlatilar"); if (s) s.hidden = false; }
  // karşılaştırmalar tek tek: üstte "Kim nasıl yazdı · 1/3" ve oklar
  function karsSayfala(kok) {
    var K3 = Array.prototype.slice.call(kok.querySelectorAll(".t4-kars-k")); if (!K3.length) return;
    var i = 0, ust = el("div", "t4-anl-ust"), say = el("span", "t4-anl-say"), geri = el("button", null, "‹"), ileri = el("button", null, "›");
    geri.type = ileri.type = "button"; geri.setAttribute("aria-label", t("Önceki", "Previous")); ileri.setAttribute("aria-label", t("Sonraki", "Next"));
    function goster() { K3.forEach(function (x, j) { x.hidden = j !== i; }); say.textContent = t("Kim nasıl yazdı", "Who wrote what") + " · " + (i + 1) + "/" + K3.length; geri.disabled = i === 0; ileri.disabled = i === K3.length - 1; }
    geri.onclick = function () { if (i > 0) { i--; goster(); } }; ileri.onclick = function () { if (i < K3.length - 1) { i++; goster(); } };
    ust.append(say); if (K3.length > 1) { var ok = el("span", "t4-anl-ok"); ok.append(geri, ileri); ust.appendChild(ok); }
    kok.insertBefore(ust, kok.firstChild); goster();
  }
  // Ana sayfa: tarafların son açıklamaları. Siyasi ve insani açıklamalar; askerî iddialar yalnızca açıklamalar sayfasında.
  function aciklamaAnaCiz(d, E) {
    var kok = $("t4AcAna"); if (!kok) return; kok.textContent = ""; E = E || {};
    var L = ((d && d.aciklamalar) || []).map(function (a) { return E[a.id] ? Object.assign({}, a, E[a.id], { id: a.id }) : a; })
      .filter(function (a) { return a.tur !== "askeri" && (Date.now() - new Date(a.tarih)) / 864e5 < 7; })
      .sort(function (p, q) { return String(q.tarih).localeCompare(String(p.tarih)); });
    var gor = {}, sec = [];
    L.forEach(function (a) { if (sec.length < 4 && (gor[a.taraf] || 0) < 2) { gor[a.taraf] = (gor[a.taraf] || 0) + 1; sec.push(a); } });
    if (!sec.length) return;
    kok.appendChild(el("div", "t4-anl-ust", t("Tarafların açıklamaları", "Statements by the parties")));
    var ol = el("ol", "t4-anl-akis");
    sec.forEach(function (a) {
      var li = el("li"), k = el("a"); k.href = "aciklamalar.html#a-" + a.id;
      k.append(el("span", "t4-anl-taraf", (EN ? a.taraf_en || a.taraf : a.taraf) + " · " + once(a.tarih) + (a.metin ? " · " + t("Haber", "Story") : "")),
        el("span", "t4-anl-b", EN && a.baslik_en ? a.baslik_en : a.baslik));
      li.appendChild(k); ol.appendChild(li);
    });
    var alt = el("p", "t4-anl-not"), tum = el("a", null, t("Tümü ›", "All ›")); tum.href = "aciklamalar.html";
    alt.append(t("İddialar açıklama sahibine aittir · ", "Claims are the issuers’ own · "), tum);
    kok.append(ol, alt); anlatiGoster();
  }
  function bolgelerCiz() {
    var kok = $("t4Bolgeler"); if (!kok) return; kok.textContent = ""; bankaBirak("bolge");
    var derin = SAYFA === "bolgeler";
    var tum = cevriliOnce(Object.keys(HABER).map(function (i) { return HABER[i]; }).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); }));
    if (derin) {
      var nav = el("nav", "t4-bd-nav"); nav.setAttribute("aria-label", t("Bölgeler", "Regions"));
      GRUP.forEach(function (g) { var a = el("a", null, EN ? g[1] : g[0]); a.href = "#" + g[2]; nav.appendChild(a); });
      kok.appendChild(nav);
    }
    GRUP.forEach(function (g) {
      var ev = OL.filter(function (o) { return (derin || !KUL[o.id]) && grupB(bolgeO(o)) === g; });
      var hs = tum.filter(function (h) { return uygun(h) && (derin || !GOR_H[h.id]) && grupB(bolgeOf(baslikH(h))) === g; });
      if (!ev.length && hs.length < 2) return;
      if (derin) { kok.appendChild(bolgeDerin(g, ev, hs)); return; }
      var s = el("div", "t4-bolge"), h3 = el("h3"), ha = el("a", null, EN ? g[1] : g[0]); s.setAttribute("data-bolge", g[2]); ha.href = "bolgeler.html#" + g[2]; h3.appendChild(ha); s.appendChild(h3);
      var k = el("div", "t4-kart"), ana = el("a");
      var gor = {};
      if (ev.length) { ana.href = olayAdres(ev[0]); var f = olayFoto(ev[0], 600, "bolge"); if (f) ana.appendChild(f); var d = el("div", "t4-bolge-ana"); d.appendChild(el("span", "t4-baslik", obas(ev[0]))); ana.appendChild(d); }
      else { var h0 = hs.shift(); ana.href = hAdres(h0); var f2 = haberGorsel(h0, 600, "bolge"); if (f2) ana.appendChild(f2); var d2 = el("div", "t4-bolge-ana"); d2.appendChild(el("span", "t4-baslik", baslikH(h0))); ana.appendChild(d2); }
      k.appendChild(ana);
      var ul = el("ul");
      ev.slice(1, 3).forEach(function (o) { var li = el("li"), a = el("a"); a.href = olayAdres(o); a.appendChild(el("span", "t4-baslik", obas(o))); li.appendChild(a); ul.appendChild(li); });
      hs.filter(function (h) { if (gor[h.kaynak]) return false; gor[h.kaynak] = 1; return true; }).slice(0, Math.max(0, 2 - Math.max(0, ev.length - 1))).forEach(function (h) {
        var li = el("li"), a = el("a"); a.href = hAdres(h); a.appendChild(el("span", "t4-baslik", baslikH(h))); li.appendChild(a); ul.appendChild(li);
      });
      // bölgenin süren dosyaları: en fazla iki, en son güncellenen önde (Filistin'de Gazze ve Batı Şeria yan yana)
      bolgeDosyalari(g).map(function (x, i) { return [x, (dosyaSon(x) || [""])[0] || "", i]; }).sort(function (p, q) { return q[1].localeCompare(p[1]) || p[2] - q[2]; }).slice(0, 2).forEach(function (z) {
        var dz = z[0], li2 = el("li", "t4-bolge-dos"), a2 = el("a"); a2.href = dosyaAdres(dz); a2.append(el("span", "t4-suruyor", t("Süren dosya", "Ongoing story")), el("br"), el("span", "t4-baslik", EN ? dz.ad_en || dz.ad : dz.ad)); li2.appendChild(a2); ul.appendChild(li2);
      });
      k.appendChild(ul); s.appendChild(k); kok.appendChild(s);
    });
    if (derin) return;
    var son = el("div", "t4-bolge"), sh = el("h3"), sa = el("a", null, t("Yayınlar", "Outlets")); sa.href = "kaynaklar.html"; sh.appendChild(sa); son.appendChild(sh);
    var sk = el("a", "t4-kart t4-bolge-bag"); sk.href = "kaynaklar.html";
    sk.append(el("span", "t4-baslik", t("Hangi ülkeden hangi yayını izliyoruz?", "Which outlets do we follow, and from where?")),
      el("span", "t4-meta", t("Taradığımız yayınlar ülke ve kampa göre, her biri kendi dilinde.", "The outlets we track, by country and camp, each in its own language.")), el("span", "t4-kaynak", t("Bütün yayınlar →", "All outlets →")));
    son.appendChild(sk); kok.appendChild(son);
  }

  // ---- akıştan bölümler: BM, insan hikâyeleri, kültür, kaçırdıysanız
  // özel adlar: büyük-küçük harfe duyarlı (/i "un an", "Nuakşot'un" gibi yerleri yakalıyordu)
  var BM = rx("\\b<BM\\b>|Birleşmiş Milletler|BM Genel Kurul|Genel Kurulu?\\b>(?! [Tt]oplantı)|Güvenlik Konseyi|UNRWA|Guterres|UNESCO|UNICEF|\\b<DSÖ\\b>|\\b<OCHA\\b>|İnsan Hakları Konseyi|\\b<UN\\b>|United Nations|General Assembly|Security Council");
  var BM_HARIC = /TBMM|Meclis|Avrupa Yayın|Eurovision|partisi|Kongre/i;
  var KURUM = [[/Genel Kurul|General Assembly/i, "Genel Kurul", "General Assembly"], [/Güvenlik Konseyi|Security Council/i, "Güvenlik Konseyi", "Security Council"], [/UNRWA/i, "UNRWA", "UNRWA"],
    [/UNESCO/i, "UNESCO", "UNESCO"], [/UNICEF/i, "UNICEF", "UNICEF"], [/\bDSÖ\b|WHO|Dünya Sağlık/i, "DSÖ", "WHO"], [/OCHA/i, "OCHA", "OCHA"], [/İnsan Hakları|Human Rights/i, "İnsan Hakları", "Human Rights"], [/Guterres|Genel Sekreter/i, "Genel Sekreter", "Secretary-General"]];
  // insan hikâyeleri ve kültür: önce site/secki.json (editör seçkisi), eksik kalırsa sıkı anahtar süzgeci
  var INSAN = rx("hikâye|hikaye|portre|anlatıyor|anlattı|tanıklık|hayatta kalma|geçim|balıkçı|çiftçi|\\b<düğün\\b>|yaşam mücadelesi|\\b<annesi\\b>|kız kardeş|nişanlı|yetim|otizm|öğretmen", "i");
  var INSAN_HARIC = /İHA|füze|operasyon|bakan|ordu|hava saldırı|savaş uçağı|kınadı|tehdit|Hizbullah|Husi|Netanyahu|Trump|Eisenkot|açıklama|açıkladı|IDF|komutan|Son dakika|Acil/i;
  var KULTUR = rx("kültür|\\b<sanat\\b>|sanatı|sanatçı|sanatsal|festival|\\b<film|sinema|şiir|\\b<şair|müze|\\b<sergi|\\b<kitab|\\b<roman\\b>|romanı|müzik|şarkı|nakış|UNESCO|miras|\\b<simit|tiyatro|ressam|edebiyat|belgesel|tatreez|dabke|kaligrafi", "i");
  var KULTUR_HARIC = /savaş|saldırı|ordu|bakan|idam|seçim|mitingde|Eurovision Şarkı Yarışması'nda|doyur|bağış|yardım|kampanya|çağrı|sesini|ünlü|yıldız|oyuncu|aktör|aktris|Hollywood/i;
  var SECKI = { insan: [], kultur: [] };
  function seckiKart(x, w) { return seckiKartF(x, x.g && kutu(x.g, t("Görsel: ", "Image: ") + ((K[x.k] || {}).ad || ""), w)); }
  function seckiKartF(x, f) {
    var a = el("a", "t4-kart"); a.href = "h/" + x.id + ".html";
    if (f) { a.className += " gorselli"; a.appendChild(f); }
    var ic = el("div"); if (x.bolge) ic.appendChild(el("span", "t4-yer", bolgeAd(x.bolge) || x.bolge));
    ic.append(el("span", "t4-baslik", temiz(EN ? x.be || x.b : x.b)), kaynakSatir(x.k, x.t)); a.appendChild(ic); return a;
  }
  function kurumAd(b) { for (var i = 0; i < KURUM.length; i++) if (KURUM[i][0].test(b)) return EN ? KURUM[i][2] : KURUM[i][1]; return t("BM", "UN"); }
  function oyBul(b) {   // "151-8", "8'e karşı 151", "17 çekimser"
    var m = b.match(/(\d{2,3})\s*[-–]\s*(\d{1,3})\b/) || null, e, h;
    if (m) { e = +m[1]; h = +m[2]; } else { m = b.match(/(\d{1,3})'?[ae]? karşı (\d{2,3})/); if (m) { e = +m[2]; h = +m[1]; } }
    if (!e || e < h || e > 193) return null;
    var c = (b.match(/(\d{1,3}) çekimser|(\d{1,3}) abstention/i) || []); return { e: e, h: h, c: +(c[1] || c[2] || 0) };
  }
  function bmCiz(L) {
    var kok = $("t4Bm"); if (!kok) return; kok.textContent = ""; var gor = {}, oyl = null, n = 0, kis = {};
    var A = L.filter(function (h) { var b = baslikH(h); if (!b || !onde(h.kaynak) || !BM.test(b) || BM_HARIC.test(b)) return false; var a = b.toLocaleLowerCase("tr").replace(/[^a-zçğıöşü0-9 ]/g, "").slice(0, 50); if (gor[a]) return false; gor[a] = 1; return true; });
    A.some(function (h) { if (!oyl && oyBul(baslikH(h))) { oyl = h; return true; } return false; });
    var sira = (oyl ? [oyl] : []).concat(cevriliOnce(A.filter(function (h) { return h !== oyl; })));
    sira.some(function (h) {
      var b = baslikH(h); if ((kis[h.kaynak] || 0) >= N(2, 4)) return false; kis[h.kaynak] = (kis[h.kaynak] || 0) + 1;
      var a = el("a", "t4-kart" + (h === oyl ? " oylama" : "")); a.href = hAdres(h);
      a.appendChild(el("span", "t4-kurum", kurumAd(b)));
      if (h === oyl) {
        var o = oyBul(b), tp = o.e + o.h + o.c, d = el("div", "t4-oy"), c = el("div", "t4-oy-cubuk");
        [[o.e, "#3fa36b"], [o.h, "#d0453b"], [o.c, "#8d948f"]].forEach(function (x) { if (x[0]) { var i = el("i"); i.style.flex = x[0]; i.style.background = x[1]; c.appendChild(i); } });
        var s = el("div", "t4-oy-say");
        [[o.e, t("evet", "yes")], [o.h, t("hayır", "no")], [o.c, t("çekimser", "abstain")]].forEach(function (x) { if (x[0] || x[1] !== t("çekimser", "abstain")) { var sp = el("span"); sp.append(el("b", null, String(x[0])), document.createTextNode(" " + x[1])); s.appendChild(sp); } });
        d.append(c, s); a.append(el("span", "t4-baslik", b), d, kaynakSatir(h.kaynak, h.tarih));
        void tp;
      } else a.append(el("span", "t4-baslik", b), kaynakSatir(h.kaynak, h.tarih));
      kok.appendChild(a); return ++n >= N(7, 150);
    });
    if (!n) kok.appendChild(el("p", "t4-bos", t("Bu hafta BM'den haber yok.", "No UN news this week.")));
    sayfala(kok, 30, 15);
  }
  // desen verilirse kartlar boy desenine göre dizilir (insan hikâyeleri); verilmezse ilk kart büyük (kültürün kendi ızgarası)
  function seciliKartlar(kok, L, rx, haric, sayi, bolgeSart, secki, bolum, desen) {
    if (!kok) return -1; kok.textContent = ""; bankaBirak(bolum); var gor = {}, kis = {}, A = [], sinir = Date.now() - 30 * 864e5;
    (secki || []).filter(function (x) { return new Date(x.t) > sinir; }).sort(function (p, q) { return (q.g ? 1 : 0) - (p.g ? 1 : 0); }).slice(0, sayi).forEach(function (x) {
      gor[temiz(x.b).toLocaleLowerCase("tr").slice(0, 50)] = 1; kis[x.k] = 1; A.push({ s: x });
    });
    if (A.length < sayi) {
      var B = L.filter(function (h) {
        var b = baslikH(h); if (!b || !onde(h.kaynak) || !rx.test(b) || (haric && haric.test(b))) return false;
        if (bolgeSart && !bolgeSart(b)) return false;
        var a = b.toLocaleLowerCase("tr").slice(0, 50); if (gor[a]) return false; gor[a] = 1; return true;
      });
      cevriliOnce(B.sort(function (a, b) { return (b.gorsel_ok === true ? 1 : 0) - (a.gorsel_ok === true ? 1 : 0) || String(b.tarih).localeCompare(String(a.tarih)); }))
        .forEach(function (h) { if (kis[h.kaynak] || A.length >= sayi + 4) return; kis[h.kaynak] = 1; A.push({ h: h }); });
    }
    if (!desen) {
      A.slice(0, sayi).forEach(function (x, n) {
        var w = n === 0 ? 1000 : 600;
        kok.appendChild(x.s ? seckiKart(x.s, w) : haberKart(x.h, "o", haberFoto(x.h, w)));
      });
      return Math.min(A.length, sayi);
    }
    return diz(kok, A, desen, sayi, function (x) {
      if (x.h) return haberPlan(x.h, bolum);
      if (x.s.g) return { kendi: true, yap: function (w) { return kutu(x.s.g, t("Görsel: ", "Image: ") + ((K[x.s.k] || {}).ad || ""), w); } };
      var g = bankaPlan(x.s.b + " · " + (x.s.be || ""), x.s.id); return g && { kendi: false, yap: function (w) { return bankaKutu(g, w, bolum); } };
    }, function (x, boy, f) { return x.s ? seckiKartF(x.s, f) : haberKart(x.h, boy, f); });
  }
  function kacirmaCiz(L) {
    var kok = $("t4Kacirma"); if (!kok) return; kok.textContent = ""; var gor = {}, n = 0, simdi = Date.now();
    cevriliOnce(L.filter(function (h) { var y = (simdi - new Date(h.tarih)) / 36e5; return y > 10 && y < 72 && h.gorsel_ok === true && uygun(h) && bolgeOf(baslikH(h)) && !GOR_H[h.id]; }))
      .sort(function (a, b) { var fa = ["Gazze", "Batı Şeria", "Kudüs"].indexOf((bolgeOf(baslikH(a)) || [])[0]) >= 0 ? 1 : 0, fb = ["Gazze", "Batı Şeria", "Kudüs"].indexOf((bolgeOf(baslikH(b)) || [])[0]) >= 0 ? 1 : 0; return fb - fa; })
      .some(function (h) {
        if (gor[h.kaynak]) return false; gor[h.kaynak] = 1;
        var a = el("a"); a.href = hAdres(h); a.setAttribute("data-hid", h.id); var f = haberFoto(h, 500); if (!f) return false;
        a.append(f, el("span", "t4-baslik", baslikH(h)), kaynakSatir(h.kaynak, h.tarih)); kok.appendChild(a); return ++n >= 8;
      });
    kok.closest("section").hidden = !n;
    kacirmaVideo();
  }
  // Kaçırdıysanız: haberin olayına video eklenmişse haber sitesinin görseli yerine video kapağı durur (oynamaz; kart habere gider)
  function kacirmaVideo() {
    var kok = $("t4Kacirma"); if (!kok || !VKART.length) return;
    kok.querySelectorAll("a[data-hid]").forEach(function (a) {
      if (a.querySelector(".t4-vid-kapak")) return;
      var hid = a.getAttribute("data-hid"), v = VKART.filter(function (x) { return (x.haberler || []).indexOf(hid) >= 0; })[0];
      if (!v) return;
      var k = vidKapak(v, false); k.classList.add("t4-kac-vid"); k.appendChild(el("span", "t4-vid-ok", "▶"));
      k.appendChild(el("span", "t4-vid-sure", t("Video · ", "Video · ") + (v.kanal || "YouTube")));
      var eski = a.querySelector("figure, .t4-gorsel"); if (eski) a.replaceChild(k, eski); else a.insertBefore(k, a.firstChild);
    });
    if (window.albVideoOnay) window.albVideoOnay();
  }
  function akisBolumleri(L) {
    bmCiz(L);
    var nI = seciliKartlar($("t4Insan"), L, INSAN, INSAN_HARIC, N(6, 60), insanYer, SECKI.insan, "insan", N(DESEN.uc, DESEN.ucUzun));
    if (!nI) $("t4Insan").appendChild(el("p", "t4-bos", t("Bugün seçilecek bir insan hikâyesi yok.", "No human stories today.")));
    var nK = seciliKartlar($("t4Kultur"), L, KULTUR, KULTUR_HARIC, N(5, 60), kulturYer, SECKI.kultur, "kultur");
    if (!nK) $("t4Kultur").appendChild(el("p", "t4-bos", t("Bugün kültür haberi yok.", "No culture news today.")));
    sayfala($("t4Insan"), 18, 12); sayfala($("t4Kultur"), 18, 12);
    kacirmaCiz(L);
    if (SAYFA === "bm") eskiArsiv($("t4Bm"), function (b) { return BM.test(b) && !BM_HARIC.test(b); });
    if (SAYFA === "insan") eskiArsiv($("t4Insan"), function (b) { return INSAN.test(b) && !INSAN_HARIC.test(b) && insanYer(b); });
    if (SAYFA === "kultur") eskiArsiv($("t4Kultur"), function (b) { return KULTUR.test(b) && !KULTUR_HARIC.test(b) && kulturYer(b); });
  }
  function insanYer(b) { var k = (bolgeOf(b) || [])[0]; return ["Gazze", "Batı Şeria", "Kudüs", "Lübnan"].indexOf(k) >= 0; }
  function kulturYer(b) { var r = bolgeOf(b); return /Filistin|Palestin/i.test(b) || (!!r && /^(Gazze|Kudüs|Batı Şeria)$/.test(r[0])); }

  // ---- bölüm sayfalarında "Bu bölümün eski haberleri": güncel listenin altında, gün gün geriye
  function eskiKutu(kok, alt) {
    var sec = kok && kok.closest("section"); if (!sec || SAYFA === "ana") return null;
    var eski = document.getElementById("t4Eski"); if (eski) return null;   // bir kez
    var e = el("section", "t4-bolum t4-eski"); e.id = "t4Eski";
    e.appendChild(el("h2", null, t("Bu bölümün eski haberleri", "Older stories in this section")));
    if (alt) e.appendChild(el("p", "t4-eski-not", alt));
    var liste = el("div", "t4-eski-liste"), daha = el("button", "t4-dahafazla", t("Daha eski günleri yükle", "Load earlier days")); daha.type = "button";
    e.append(liste, daha); sec.insertAdjacentElement("afterend", e);
    return { liste: liste, daha: daha, kutu: e };
  }
  function eskiSatir(baslik, url, kaynak, tarih, ic) {
    var a = el("a", "t4-eski-s"); a.href = url; if (!ic) { a.target = "_blank"; a.rel = "noopener nofollow"; }
    a.append(logo(kaynak, 20), el("span", "t4-eski-b", baslik), el("span", "t4-meta", ((K[kaynak] || {}).ad || "") + " · " + saat(tarih)));
    return a;
  }
  function eskiGun(liste, g, satirlar) {
    var d = el("div", "t4-eski-gun"); d.appendChild(el("h3", null, gunAd(g + "T12:00:00Z")));
    satirlar.forEach(function (x) { d.appendChild(x); }); liste.appendChild(d);
  }
  // günlük arşivden (data/arsiv/<gün>.json): sayfadaki son iki günün öncesi, her basışta üç gün
  function eskiArsiv(kok, uyar) {
    var k = eskiKutu(kok, t("Arşivdeki günlük kayıtlardan; bağlantılar haberin kaynağına gider.", "From the daily archive; links go to the original source.")); if (!k) return;
    var gunler = null, i = 0, gor = {};
    function yukle() {
      k.daha.disabled = true; k.daha.textContent = t("Yükleniyor…", "Loading…");
      var parti = gunler.slice(i, i + 3); i += 3;
      Promise.all(parti.map(function (g) { return al("data/arsiv/" + g + ".json").then(function (L) { return [g, L || []]; }); })).then(function (R) {
        R.forEach(function (x) {
          var S = x[1].filter(function (h) {
            var b = temiz(EN ? h.baslik_en : h.baslik_tr); if (!b || YABANCI.test(b) || h.telegram || !onde(h.kaynak) || !uyar(b)) return false;
            var a = b.toLocaleLowerCase("tr").slice(0, 50); if (gor[a]) return false; gor[a] = 1; return true;
          }).sort(function (p, q) { return String(q.tarih).localeCompare(String(p.tarih)); }).slice(0, 25)
            .map(function (h) { return eskiSatir(temiz(EN ? h.baslik_en : h.baslik_tr), h.url, h.kaynak, h.tarih); });
          if (S.length) eskiGun(k.liste, x[0], S);
        });
        if (!k.liste.children.length && i < gunler.length) return yukle();
        k.daha.disabled = false; k.daha.textContent = t("Daha eski günleri yükle", "Load earlier days"); k.daha.hidden = i >= gunler.length;
      });
    }
    k.daha.onclick = yukle;
    al("data/arsiv/dizin.json").then(function (d) {
      var sinir = new Date(Date.now() + 3 * 36e5 - 2 * 864e5).toISOString().slice(0, 10);
      gunler = ((Array.isArray(d) ? d : (d && (d.gunler || d.dizin)) || []).map(function (x) { return typeof x === "string" ? x : x.gun || x.tarih; }))
        .filter(function (g) { return g && g < sinir; }).sort().reverse();
      if (!gunler.length) { k.kutu.remove(); return; }
      k.daha.textContent = t("Eski günleri göster", "Show earlier days");
    });
  }
  // gündem, dosyalar, dünya basını ve bölgeler: eski kayıtlar kendi arşiv sayfalarında
  function eskiBaglanti() {
    var A = { gundem: ["t4GundemListe", "olaylar.html", t("Olay arşivi: geçmiş günlerin olayları", "Event archive")], dosyalar: ["t4Dosyalar", "olaylar.html", t("Olay arşivi: dosyalara giren geçmiş olaylar", "Event archive")],
      dunya: ["t4Dunya", "arsiv.html", t("Haber arşivi: gün gün bütün haberler", "News archive")], bolgeler: ["t4Bolgeler", "arsiv.html", t("Haber arşivi: gün gün bütün haberler", "News archive")] }[SAYFA];
    if (!A) return; var k = eskiKutu($(A[0])); if (!k) return;
    k.daha.remove(); var a = el("a", "t4-dahafazla t4-eski-git", A[2] + " →"); a.href = A[1]; k.kutu.appendChild(a);
  }
  // görüş: analizler.json bir yılı tutar; sayfadaki son iki haftanın öncesi, haftalık gruplar hâlinde 30'ar
  function eskiGorus(d, sinirGun) {
    var kok = $("t4Gorus"); var k = eskiKutu(kok, t("Son iki haftanın öncesindeki analiz ve görüş yazıları; yazılar kaynağında.", "Analysis and opinion from before the last two weeks; pieces are on the original site.")); if (!k) return;
    var sinir = new Date(Date.now() - sinirGun * 864e5).toISOString();
    var L = ((d && d.analizler) || []).filter(function (a) { var b = temiz(EN ? a.baslik_en : a.baslik_tr); return b && !YABANCI.test(b) && !FOTO_ALTI.test(b) && a.tarih < sinir && !(K[a.kaynak] || {}).geri && (K[a.kaynak] || {}).katman !== "veri" && !(K[a.kaynak] || {}).silahli; })
      .sort(function (p, q) { return String(q.tarih).localeCompare(String(p.tarih)); });
    if (!L.length) { k.kutu.remove(); return; }
    var i = 0;
    function yukle() {
      var grup = {}, sira = [];
      L.slice(i, i + 30).forEach(function (a) { var g = new Date(new Date(a.tarih).getTime() + 3 * 36e5).toISOString().slice(0, 10); if (!grup[g]) { grup[g] = []; sira.push(g); } grup[g].push(eskiSatir(temiz(EN ? a.baslik_en : a.baslik_tr), a.url, a.kaynak, a.tarih)); });
      sira.forEach(function (g) { eskiGun(k.liste, g, grup[g]); });
      i += 30; k.daha.hidden = i >= L.length; k.daha.textContent = t("Daha eski yazılar", "Older pieces") + " (" + Math.max(0, L.length - i) + ")";
    }
    k.daha.onclick = yukle; k.daha.textContent = t("Eski yazıları göster", "Show older pieces") + " (" + L.length + ")";
  }
  // Bölüm sayfalarında uzun listeler: ilk "ilk" kart görünür, "Daha fazla göster" her basışta "adim" kart açar
  function sayfala(kok, ilk, adim) {
    if (!kok || SAYFA === "ana") return;
    var eski = kok.parentNode.querySelector(".t4-dahafazla"); if (eski) eski.remove();
    var K2 = Array.prototype.filter.call(kok.children, function (x) { return x.tagName !== "P"; }), acik = ilk;
    if (K2.length <= ilk) return;
    var b = el("button", "t4-dahafazla"); b.type = "button";
    function guncelle() {
      K2.forEach(function (x, i) { x.hidden = i >= acik; });
      var kalan = K2.length - acik; b.textContent = t("Daha fazla göster", "Show more") + " (" + kalan + ")"; b.hidden = kalan <= 0;
    }
    b.onclick = function () { var ilkYeni = K2[acik]; acik += adim; guncelle(); if (ilkYeni && ilkYeni.tagName === "A") ilkYeni.focus({ preventScroll: true }); };
    kok.insertAdjacentElement("afterend", b); guncelle();
  }
  // Bölüm sayfalarının sonunda: okuru sitenin öbür bölümlerine götüren "Okumaya devam et" şeridi
  function devamCiz() {
    if (SAYFA === "ana" || document.querySelector(".t4-devam")) return;
    var B = [["index.html", "Ana sayfa", "Front page", "الرئيسية"], ["gundem.html", "Gündem", "Agenda", "الأجندة"], ["gorus.html", "Görüş ve analiz", "Opinion and analysis", "رأي وتحليل"], ["analizler.html", "Analiz arşivi", "Analysis archive", "أرشيف التحليل"],
      ["dosyalar.html", "Gelişmeler", "Developments", "تطورات"], ["karsilastirmalar.html", "Kim nasıl yazdı", "Who wrote what", "مقارنة"], ["aciklamalar.html", "Tarafların açıklamaları", "Statements", "بيانات"],
      ["bolgeler.html", "Bölgeler", "Regions", "المناطق"], ["dunya-basini.html", "Dünya basını", "World press", "الصحافة العالمية"], ["bm.html", "BM'de bu hafta", "UN this week", "الأمم المتحدة"],
      ["insan.html", "İnsan hikâyeleri", "Human stories", "قصص إنسانية"], ["kultur.html", "El-Turas", "Al-Turath", "التراث"], ["bulten.html", "Haftalık bülten", "Weekly bulletin", "النشرة الأسبوعية"], ["tarihce.html", "Tarihçe", "History", "تاريخ"]];
    var bu = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    var sec = el("section", "t4-bolum t4-devam"), h = el("h2", null, t("Okumaya devam et", "Keep reading")), g = el("div", "t4-devam-izgara");
    sec.setAttribute("aria-label", t("Okumaya devam et", "Keep reading"));
    B.filter(function (x) { return x[0] !== bu; }).forEach(function (x) {
      var a = el("a", "t4-devam-k"); a.href = x[0];
      a.append(el("span", "t4-devam-ad", EN ? x[2] : x[1]), el("span", "t4-devam-ar", x[3]), el("span", "t4-devam-ok", "→"));
      a.lastChild.setAttribute("aria-hidden", "true"); a.children[1].setAttribute("lang", "ar"); a.children[1].setAttribute("dir", "rtl");
      g.appendChild(a);
    });
    var top = el("button", "t4-devam-yukari", t("↑ Başa dön", "↑ Back to top")); top.type = "button";
    top.onclick = function () { window.scrollTo({ top: 0, behavior: "smooth" }); };
    sec.append(h, g, top);
    var main = document.querySelector("main"); if (main) main.appendChild(sec);
  }

  // ---- tarihçe fotoğrafı
  if ($("t4TarihceFoto")) al("data/gorsel/kapak/kapak.json").then(function (L) {
    var bul = function (ad) { return (L || []).filter(function (x) { return x.ad === ad; })[0]; };
    var k = bul("kudus-panorama") || bul("hayfa-1948") || (L || [])[0], f = $("t4TarihceFoto"); if (!k || !f) return;
    var im = el("img"); im.alt = EN ? k.en : k.tr; im.loading = "lazy"; im.decoding = "async";
    yerel(im, "data/gorsel/kapak/" + k.dosya, k.ad === "kudus-panorama" ? 2560 : 1600, function () { f.remove(); });
    f.append(im, el("figcaption", null, (EN ? k.en : k.tr) + " · " + String(k.yazar || "").replace(/^(.+?)\s*\1$/, "$1") + (k.lisans ? " · " + k.lisans : "") + " · Wikimedia Commons"));
  });

  // ---- yükle
  al("data/logolar.json").then(function (d) { LOGO = d || {}; });
  al("kaynaklar.json").then(function (k) {
    (Array.isArray(k) ? k : (k && k.kaynaklar) || []).forEach(function (x) { K[x.id] = x; });
    Promise.all([al("data/gundem.json"), al("data/dosyalar-site.json"), al("data/gorsel/dosya-foto/kapak.json"), al("site/takip.json"), al("data/dogrulama.json"), al("data/olay-spot.json"), al("data/analizler.json"), al("site/secki.json"), al("site/gorsel-yerler.json"), al("data/gorsel/banka/site.json"), al("data/manset.json"), al("site/manset-sabit.json")]).then(function (r) {
      SECKI = r[7] || SECKI; bankaKur(r[8], r[9]); MANSET = r[10]; SABIT = r[11];
      (r[2] || []).forEach(function (x) { FOTO[x.ad] = x; });
      NOT_ONAY = (r[4] && r[4].not_onay) || {}; SPOT = r[5] || {};
      DOS_GUN = (r[1] && r[1].guncellendi) || "";
      DOS_L = ((r[1] && r[1].dosyalar) || []).slice().sort(function (p, q) { return (q.sicak || 0) - (p.sicak || 0) || String(q.son).localeCompare(String(p.son)); });
      dosyaHaritasi(r[0] && r[0].olaylar, DOS_L);
      OL = (((r[0] && r[0].olaylar) || []).filter(function (o) { return kampSay(o.kaynaklar).n >= 2 && bolgeO(o) && (!EN || o.baslik_en); })).sort(function (a, b) { return puan(b) - puan(a); });
      mansetCiz(); enCokCiz(); gundemListeCiz(); devamCiz(); eskiBaglanti(); dunyaCiz();
      if (SAYFA === "karsilastirma") al("data/karsilastirmalar.json").then(karsSayfaCiz, function () { karsSayfaCiz(null); });
      if (SAYFA === "karsilastirma") al("data/soylem/liste.json").then(soylemCiz);
      if ($("t4SyAna")) al("data/soylem/liste.json").then(soylemAna, function () {});
      if ($("t4KarsAna")) al("data/karsilastirmalar.json").then(function (d) { karsSayfaCiz(d, "t4KarsAna", true); }, function () { karsSayfaCiz(null, "t4KarsAna", true); });
      if ($("t4AcAna")) Promise.all([al("data/aciklamalar.json"), al("site/aciklama-haber.json?v=1")].map(function (p) { return p.catch(function () { return null; }); }))
        .then(function (R) { aciklamaAnaCiz(R[0], R[1]); });
      // elle tutulan dosyalar uzun soluklu: son 30 günde gelişmesi olan görünür (eskiden 72 saatti, sessiz geçen birkaç gün dosyayı listeden düşürüyordu)
      var TAKIP = (((r[3] && r[3].dosyalar) || []).filter(function (x) { return x.gelismeler && x.gelismeler.length && (Date.now() - new Date(takipSon(x))) / 36e5 < 24 * 30; }));
      // "yerine": elle tutulan dosya aynı konudaki otomatik dosyanın yerini alır (ör. 3. İntifadayı beklerken → Batı Şeria'da yerleşimci saldırıları)
      var YERINE = {}; TAKIP.forEach(function (x) { (x.yerine || []).forEach(function (id) { YERINE[id] = 1; }); });
      DOS_L = DOS_L.filter(function (x) { return !YERINE[x.id]; });
      TAKIP_L = TAKIP; dosyalarCiz(TAKIP); gundemSerit(TAKIP); gorusCiz(r[6]);
      if ($("t4Videolar")) al("data/video-kart.json").then(videolarCiz);
      al("data/haberler-ilk.json").then(function (d) {
        var L = ((d && d.haberler) || []).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
        L.forEach(function (h) { HABER[h.id] = h; });
        sonCiz(L); bolgelerCiz(); dunyaCiz(); akisBolumleri(L);
        // son iki günün akışı: BM, insan hikâyeleri, kültür ve kaçırdıysanız için daha geniş havuz
        al("data/haberler-akis.json").then(function (d2) {
          var A = ((d2 && d2.haberler) || []).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
          if (!A.length) return; A.forEach(function (h) { if (!HABER[h.id]) HABER[h.id] = h; });
          bolgelerCiz(); dunyaCiz(); akisBolumleri(Object.keys(HABER).map(function (i) { return HABER[i]; }).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); }));
        });
      });
    });
  });
})();
