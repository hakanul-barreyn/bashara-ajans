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
  function onde(id) { var k = K[id]; return !!k && !k.geri && !k.silahli && !k.dusunce; }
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
  function dosyaAdres(x) { return x.takip ? "taslak3.html#d-" + x.id : "d/" + x.id + ".html"; }
  function harf(ad) { var p = String(ad || "?").replace(/^(the|al|el)[\s-]+/i, "").split(/[\s-]+/).filter(Boolean); return ((p[0] || "?")[0] + (p[1] ? p[1][0] : "")).toLocaleUpperCase("tr"); }
  function logo(id, px, yuvarlak) {
    var k = K[id] || {}, s = el("span", "lg" + (yuvarlak ? " yuvarlak" : "")); s.style.setProperty("--lg", (px || 18) + "px");
    s.style.setProperty("--renk", H.KAMP_RENK[H.kampAd(k)] || "#7b847e"); s.setAttribute("aria-hidden", "true"); s.appendChild(el("i", null, harf(k.ad)));
    var host = ""; try { host = new URL(k.url).hostname; } catch (e) { /* adres yok */ }
    var ddg = host && "https://icons.duckduckgo.com/ip3/" + host + ".ico";
    var L = [(LOGO[id] || {}).url && vekil(LOGO[id].url, 160), ddg && vekil(ddg, 160), k.bolge !== "İsrail" && ddg].filter(Boolean);
    if (L.length) {
      var im = el("img"), n = 0; im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer"; im.src = L[0];
      im.onerror = function () { n++; if (n < L.length) im.src = L[n]; else im.remove(); };
      im.onload = function () { if (im.naturalWidth < 8) im.onerror(); else s.classList.add("dolu"); };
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
    ["Yemen", "Yemen", "yemen", ["Yemen"], ["Yemen"]], ["İran", "Iran", "iran", ["İran"], ["İran"]], ["Suriye", "Syria", "suriye", ["Suriye"], ["Suriye"]],
    ["Irak", "Iraq", "irak", ["Irak"], ["Irak"]], ["İsrail", "Israel", "israil", ["İsrail"], ["İsrail"]]];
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
    if (!b && h.baslik_orj && LATIN[h.dil]) b = temiz(h.baslik_orj);
    if (!b || b.length < 14 || YABANCI.test(b) || FOTO_ALTI.test(b)) return "";
    return b;
  }
  function uygun(h) { return baslikH(h) && onde(h.kaynak) && h.ilgili !== false && h.nitelik !== "analiz"; }
  function cevrili(h) { return EN ? !!(h.baslik_en || h.dil === "en") : !!(h.baslik_tr || h.dil === "tr"); }
  function cevriliOnce(L) { return L.filter(cevrili).concat(L.filter(function (h) { return !cevrili(h); })); }

  // ---- görseller
  var FOTO = {}, DOS_L = [];
  function kutu(src, atif, w, alt) {
    var f = el("figure", "t4-gorsel"), im = el("img"); im.alt = alt || ""; im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer";
    im.src = vekil(src, w); im.onerror = function () { f.remove(); };
    f.appendChild(im); if (atif) f.appendChild(el("figcaption", null, atif)); return f;
  }
  function dosyaFoto(bolgeK, w) {
    var d = DOS_L.filter(function (x) { return x.bolge === bolgeK && FOTO[x.id]; })[0], k = d && FOTO[d.id]; if (!k) return null;
    var f = el("figure", "t4-gorsel"), im = el("img"); im.alt = EN ? k.en : k.tr; im.loading = "lazy"; im.decoding = "async";
    yerel(im, "data/gorsel/dosya-foto/" + k.dosya, w || 900, function () { f.remove(); });
    f.append(im, el("figcaption", null, t("Dosya fotoğrafı · ", "File photo · ") + String(k.yazar || "").replace(/^(.+?)\s*\1$/, "$1").trim() + (k.lisans ? " · " + k.lisans : "") + " · Wikimedia Commons"));
    return f;
  }
  function olayFoto(o, w) {
    var b = bolgeO(o);
    if (o.gorsel && o.gorsel_atif) {
      var f = kutu(o.gorsel, t("Fotoğraf: ", "Photo: ") + o.gorsel_atif, w);
      f.querySelector("img").onerror = function () { var y = b && dosyaFoto(b[0], w); if (y) f.replaceWith(y); else f.remove(); };
      return f;
    }
    return b ? dosyaFoto(b[0], w) : null;
  }
  function haberFoto(h, w) { return h.gorsel && h.gorsel_ok === true ? kutu(h.gorsel, t("Görsel: ", "Image: ") + ((K[h.kaynak] || {}).ad || ""), w) : null; }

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
  function mansetCiz() {
    var kok = $("t4Manset"); if (!kok) return; kok.textContent = ""; var o = OL[0]; if (!o) { kok.appendChild(el("p", "t4-bos", t("Veri şu an okunamadı.", "Data could not be loaded."))); return; }
    KUL[o.id] = 1;
    var f = olayFoto(o, 1400); if (f) kok.appendChild(f);
    var m = el("div", "t4-manset-m"), a = el("a"); a.href = o.sayfa || "#";
    var b = bolgeO(o); if (b) m.appendChild(el("span", "t4-yer", bolgeAd(b)));
    a.appendChild(el("h1", null, obas(o))); m.appendChild(a);
    var sp = SPOT[o.id] && temiz(EN ? SPOT[o.id].en : SPOT[o.id].tr); if (sp) m.appendChild(el("p", "t4-spot", sp));
    m.appendChild(el("p", "t4-meta", "Alboroto · " + metaSatir(o.kaynaklar) + " · " + once(o.son)));
    var karar = (NOT_ONAY[o.id] || {}).durum;
    if (o.not && karar !== "reddedildi") {
      var hh = el("a", "t4-hh"); hh.href = o.sayfa || "#";
      var bb = el("b", null, t("Haberin haberi", "The news about the news")); if (karar !== "onaylandi") bb.appendChild(el("span", "t4-onay", t("masa onayı bekliyor", "awaiting desk review")));
      hh.append(bb, serit(o.kaynaklar), el("p", null, temiz(EN ? o.not_en || o.not : o.not))); m.appendChild(hh);
    }
    kok.appendChild(m);
    var d = $("t4Dortlu"); d.textContent = "";
    OL.slice(1, 5).forEach(function (x) {
      KUL[x.id] = 1; var k = el("a"); k.href = x.sayfa || "#"; var bx = bolgeO(x);
      if (bx) k.appendChild(el("span", "t4-yer", bolgeAd(bx)));
      k.append(el("span", "t4-baslik", obas(x)), el("span", "t4-meta", metaSatir(x.kaynaklar) + " · " + once(x.son)));
      d.appendChild(k);
    });
  }

  // ---- son haberler (dört kart, ilki görselli)
  var HABER = {}, GOR_H = {};
  function sonCiz(L) {
    var kok = $("t4Son"); if (!kok) return; kok.textContent = ""; var gor = {}, n = 0, gorselli = false;
    cevriliOnce(L).some(function (h) {
      if (!uygun(h) || gor[h.kaynak] || !bolgeOf(baslikH(h))) return false;
      var f = !gorselli && haberFoto(h, 700);
      if (n === 0 && !f) return false;   // ilk kart görselli olsun
      gor[h.kaynak] = 1; GOR_H[h.id] = 1;
      var a = el("a", "t4-kart" + (f ? " gorselli" : "")); a.href = hAdres(h);
      var ic = el("div"); ic.append(el("span", "t4-baslik", baslikH(h)), kaynakSatir(h.kaynak, h.tarih));
      if (f) { gorselli = true; a.append(f, ic); } else a.append(el("span", "t4-baslik", baslikH(h)), kaynakSatir(h.kaynak, h.tarih));
      kok.appendChild(a); return ++n >= 4;
    });
    if (!n) L.some(function (h) {   // görselli haber yoksa düz kartlar
      if (!uygun(h) || gor[h.kaynak]) return false; gor[h.kaynak] = 1;
      var a = el("a", "t4-kart"); a.href = hAdres(h); a.append(el("span", "t4-baslik", baslikH(h)), kaynakSatir(h.kaynak, h.tarih)); kok.appendChild(a); return ++n >= 4;
    });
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
  function dosyalarCiz(TAKIP) {
    var kok = $("t4Dosyalar"); if (!kok) return; kok.textContent = "";
    var L = TAKIP.concat(DOS_L);
    L.slice(0, N(6, 99)).forEach(function (x) {
      var a = el("a", "t4-kart"); a.href = dosyaAdres(x);
      var f = !x.takip && FOTO[x.id] && dosyaFoto(x.bolge, 700);
      var ic = f ? el("div") : a; if (f) { a.className += " gorselli"; a.append(f, ic); }
      var canli = x.takip ? (Date.now() - new Date(takipSon(x))) / 36e5 < 12 : false;
      ic.appendChild(el("span", canli ? "t4-canli" : "t4-suruyor", canli ? t("Canlı", "Live") : t("Sürüyor", "Ongoing")));
      ic.appendChild(el("span", "t4-baslik", EN ? x.ad_en || x.ad : x.ad));
      var son = [];
      if (x.takip) son = x.gelismeler.slice().sort(function (p, q) { return q.t.localeCompare(p.t); }).slice(0, 2).map(function (g) { return [g.t, EN ? g.be : g.b]; });
      else x.dallar.forEach(function (d) { (d.olaylar || []).forEach(function (e) { son.push([e.g, temiz(EN ? e.be || e.b : e.b)]); }); });
      var gor = {}; son = son.sort(function (p, q) { return String(q[0]).localeCompare(String(p[0])); }).filter(function (z) { if (gor[z[1]]) return false; gor[z[1]] = 1; return true; }).slice(0, N(2, 4));
      var ul = el("ul", "t4-dos-son");
      son.forEach(function (z) { var li = el("li"); li.append(el("time", null, z[0].length > 10 ? saat(z[0]) + " · " + gunAd(z[0]) : gunAd(z[0] + "T12:00:00Z")), el("span", null, z[1])); ul.appendChild(li); });
      ic.appendChild(ul);
      kok.appendChild(a);
    });
  }

  // ---- görüş ve analiz
  function gorusCiz(d) {
    var kok = $("t4Gorus"); if (!kok) return; kok.textContent = "";
    var sinir = Date.now() - N(5, 14) * 864e5, gor = {};
    var L = ((d && d.analizler) || []).filter(function (a) { var b = temiz(EN ? a.baslik_en : a.baslik_tr); return b && !YABANCI.test(b) && !FOTO_ALTI.test(b) && new Date(a.tarih) > sinir && !(K[a.kaynak] || {}).geri; })
      .sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); })
      .filter(function (a) { gor[a.kaynak] = (gor[a.kaynak] || 0) + 1; return gor[a.kaynak] <= N(1, 3); }).slice(0, N(7, 42));
    L.forEach(function (x, i) {
      var tur = x.dusunce && x.dusunce !== "None" ? t("Düşünce kuruluşu", "Think tank") : t("Analiz", "Analysis");
      var a = dis(el("a", "t4-kart " + (i === 0 ? "bas" : i % 7 === 4 ? "koyu" : "yazar"))); a.href = x.url;
      if (i === 0) { var ust = el("span", "t4-alt-satir"); ust.append(logo(x.kaynak, 56, true), el("span", "t4-kunye-yazi", x.kurum)); a.appendChild(ust); }
      else if (i % 7 !== 4) a.appendChild(logo(x.kaynak, 84, true));
      if (i !== 0) a.appendChild(el("span", "t4-kunye-yazi", x.kurum));
      a.append( el("span", "t4-baslik", temiz(EN ? x.baslik_en : x.baslik_tr)), el("span", "t4-tur", tur), el("span", "t4-meta", (x.ulke ? x.ulke + " · " : "") + once(x.tarih)));
      kok.appendChild(a);
    });
    kok.closest("section").hidden = !L.length;
  }

  // ---- gündem sayfası: bütün olaylar, puan sırasıyla
  function gundemListeCiz() {
    var kok = $("t4GundemListe"); if (!kok) return; kok.textContent = "";
    if (!OL.length) { kok.appendChild(el("p", "t4-bos", t("Veri şu an okunamadı.", "Data could not be loaded."))); return; }
    OL.slice(0, 40).forEach(function (o, i) {
      var a = el("a", "t4-kart"); a.href = o.sayfa || "#";
      var f = o.gorsel && o.gorsel_atif && i < 9 && olayFoto(o, i === 0 ? 1000 : 600);
      var ic = el("div"); if (f) { a.className += " gorselli"; a.appendChild(f); } a.appendChild(ic);
      var b = bolgeO(o); if (b) ic.appendChild(el("span", "t4-yer", bolgeAd(b)));
      ic.appendChild(el("span", "t4-baslik", obas(o)));
      var sp = SPOT[o.id] && temiz(EN ? SPOT[o.id].en : SPOT[o.id].tr); if (sp) ic.appendChild(el("span", "t4-ozet", sp));
      ic.append(serit(o.kaynaklar), el("span", "t4-meta", metaSatir(o.kaynaklar) + " · " + once(o.son)));
      kok.appendChild(a);
    });
  }

  // ---- en çok yazılanlar
  function enCokCiz() {
    var ol = $("t4EnCok"); if (!ol) return; ol.textContent = "";
    var L = OL.slice().sort(function (a, b) { return kampSay(b.kaynaklar).n - kampSay(a.kaynaklar).n; }).slice(0, 6);
    L.forEach(function (o) {
      var li = el("li"), a = el("a"); a.href = o.sayfa || "#"; var m = el("span");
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
    var k = el("a", "t4-kaynak", t("Kim nasıl yazdı →", "Who wrote what →")); k.href = o.sayfa || "#"; y.appendChild(k);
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
    var yayin = {}; ev.forEach(function (o) { (o.kaynaklar || []).forEach(function (i) { if (onde(i)) yayin[i] = 1; }); });
    var bas = el("header", "t4-bd-bas"); bas.append(el("h2", null, EN ? g[1] : g[0]),
      el("span", "t4-meta", [ev.length + t(" olay", " events"), Object.keys(yayin).length + t(" yayın", " outlets"), t("son iki günde ", "") + hs.length + t(" başlık", " headlines in two days")].join(" · ")));
    s.appendChild(bas);
    var izg = el("div", "t4-bd-izgara");
    // 1. ana olay
    var ana = el("div", "t4-bd-ana");
    if (ev.length) {
      var o = ev[0], a = el("a"); a.href = o.sayfa || "#";
      var f = olayFoto(o, 900); if (f) a.appendChild(f);
      var ic = el("div", "t4-bd-ana-m"); ic.appendChild(el("span", "t4-baslik buyuk", obas(o)));
      var sp = SPOT[o.id] && temiz(EN ? SPOT[o.id].en : SPOT[o.id].tr); if (sp) ic.appendChild(el("span", "t4-ozet", sp));
      ic.append(serit(o.kaynaklar), el("span", "t4-meta", metaSatir(o.kaynaklar) + " · " + once(o.son)), el("span", "t4-kaynak", t("Kim nasıl yazdı →", "Who wrote what →")));
      a.appendChild(ic); ana.appendChild(a);
    } else if (hs.length) {
      var h0 = hs[0], a0 = el("a"); a0.href = hAdres(h0); var f0 = haberFoto(h0, 900) || dosyaFoto(g[3][0], 900); if (f0) a0.appendChild(f0);
      var i0 = el("div", "t4-bd-ana-m"); i0.append(el("span", "t4-baslik buyuk", baslikH(h0)), kaynakSatir(h0.kaynak, h0.tarih)); a0.appendChild(i0); ana.appendChild(a0);
    }
    izg.appendChild(ana);
    // 2. öteki olaylar ve süren dosya
    var orta = el("div", "t4-bd-orta");
    if (ev.length > 1) {
      orta.appendChild(el("h3", null, t("Öteki olaylar", "Other events")));
      var ul = el("ul", "t4-bd-liste");
      ev.slice(1, 7).forEach(function (o) { var li = el("li"), a = el("a"); a.href = o.sayfa || "#"; a.append(el("span", "t4-baslik", obas(o)), el("span", "t4-meta", metaSatir(o.kaynaklar) + " · " + once(o.son))); li.appendChild(a); ul.appendChild(li); });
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
  function bolgelerCiz() {
    var kok = $("t4Bolgeler"); if (!kok) return; kok.textContent = "";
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
      var s = el("div", "t4-bolge"), h3 = el("h3"), ha = el("a", null, EN ? g[1] : g[0]); ha.href = "bolgeler.html#" + g[2]; h3.appendChild(ha); s.appendChild(h3);
      var k = el("div", "t4-kart"), ana = el("a");
      var gor = {};
      if (ev.length) { ana.href = ev[0].sayfa || "#"; var f = olayFoto(ev[0], 600); if (f) ana.appendChild(f); var d = el("div"); d.style.padding = "12px 14px 4px"; d.appendChild(el("span", "t4-baslik", obas(ev[0]))); ana.appendChild(d); }
      else { var h0 = hs.shift(); ana.href = hAdres(h0); var f2 = haberFoto(h0, 600) || dosyaFoto(g[3][0], 600); if (f2) ana.appendChild(f2); var d2 = el("div"); d2.style.padding = "12px 14px 4px"; d2.appendChild(el("span", "t4-baslik", baslikH(h0))); ana.appendChild(d2); }
      k.appendChild(ana);
      var ul = el("ul");
      ev.slice(1, 3).forEach(function (o) { var li = el("li"), a = el("a"); a.href = o.sayfa || "#"; a.appendChild(el("span", "t4-baslik", obas(o))); li.appendChild(a); ul.appendChild(li); });
      hs.filter(function (h) { if (gor[h.kaynak]) return false; gor[h.kaynak] = 1; return true; }).slice(0, Math.max(0, 2 - Math.max(0, ev.length - 1))).forEach(function (h) {
        var li = el("li"), a = el("a"); a.href = hAdres(h); a.appendChild(el("span", "t4-baslik", baslikH(h))); li.appendChild(a); ul.appendChild(li);
      });
      var dz = bolgeDosyalari(g)[0];
      if (dz) { var li2 = el("li"), a2 = el("a"); a2.href = dosyaAdres(dz); a2.append(el("span", "t4-suruyor", t("Süren dosya", "Ongoing story")), el("br"), el("span", "t4-baslik", EN ? dz.ad_en || dz.ad : dz.ad)); li2.appendChild(a2); ul.appendChild(li2); }
      k.appendChild(ul); s.appendChild(k); kok.appendChild(s);
    });
    if (derin) return;
    var son = el("div", "t4-bolge"), sh = el("h3"), sa = el("a", null, t("Ülkelerin basını", "Press by country")); sa.href = "taslak2.html#t2UlkeBolum"; sh.appendChild(sa); son.appendChild(sh);
    var sk = el("a", "t4-kart t4-bolge-bag"); sk.href = "taslak2.html#t2UlkeBolum";
    sk.append(el("span", "t4-baslik", t("Her ülkenin basını bugün en çok neyi yazdı?", "What did each country's press cover most today?")),
      el("span", "t4-meta", t("19 ülke grubu, her biri kendi dilinde ve kendi gündemiyle.", "19 country groups, each in its own language and agenda.")), el("span", "t4-kaynak", t("Ülkelerin gündemi →", "Country agendas →")));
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
  var KULTUR_HARIC = /savaş|saldırı|ordu|bakan|idam|seçim|mitingde|Eurovision Şarkı Yarışması'nda/i;
  var SECKI = { insan: [], kultur: [] };
  function seckiKart(x, w) {
    var a = el("a", "t4-kart"), f = x.g && kutu(x.g, t("Görsel: ", "Image: ") + ((K[x.k] || {}).ad || ""), w); a.href = "h/" + x.id + ".html";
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
      kok.appendChild(a); return ++n >= N(7, 30);
    });
    if (!n) kok.appendChild(el("p", "t4-bos", t("Bu hafta BM'den haber yok.", "No UN news this week.")));
  }
  function seciliKartlar(kok, L, rx, haric, sayi, bolgeSart, secki) {
    if (!kok) return -1; kok.textContent = ""; var gor = {}, kis = {}, n = 0, sinir = Date.now() - 30 * 864e5;
    (secki || []).filter(function (x) { return new Date(x.t) > sinir; }).sort(function (p, q) { return (q.g ? 1 : 0) - (p.g ? 1 : 0); }).slice(0, sayi).forEach(function (x) {
      gor[temiz(x.b).toLocaleLowerCase("tr").slice(0, 50)] = 1; kis[x.k] = 1; kok.appendChild(seckiKart(x, n === 0 ? 1000 : 600)); n++;
    });
    if (n >= sayi) return n;
    var A = L.filter(function (h) {
      var b = baslikH(h); if (!b || !onde(h.kaynak) || !rx.test(b) || (haric && haric.test(b))) return false;
      if (bolgeSart && !bolgeSart(b)) return false;
      var a = b.toLocaleLowerCase("tr").slice(0, 50); if (gor[a]) return false; gor[a] = 1; return true;
    });
    A = cevriliOnce(A.sort(function (a, b) { return (b.gorsel_ok === true ? 1 : 0) - (a.gorsel_ok === true ? 1 : 0) || String(b.tarih).localeCompare(String(a.tarih)); }));
    A.some(function (h) {
      if (kis[h.kaynak]) return false; kis[h.kaynak] = 1;
      var f = haberFoto(h, n === 0 ? 1000 : 600), a = el("a", "t4-kart" + (f ? " gorselli" : "")); a.href = hAdres(h);
      var ic = el("div"); ic.append(el("span", "t4-baslik", baslikH(h)), kaynakSatir(h.kaynak, h.tarih));
      if (f) a.append(f, ic); else a.append(ic);
      kok.appendChild(a); return ++n >= sayi;
    });
    return n;
  }
  function kacirmaCiz(L) {
    var kok = $("t4Kacirma"); if (!kok) return; kok.textContent = ""; var gor = {}, n = 0, simdi = Date.now();
    cevriliOnce(L.filter(function (h) { var y = (simdi - new Date(h.tarih)) / 36e5; return y > 10 && y < 72 && h.gorsel_ok === true && uygun(h) && bolgeOf(baslikH(h)) && !GOR_H[h.id]; }))
      .sort(function (a, b) { var fa = ["Gazze", "Batı Şeria", "Kudüs"].indexOf((bolgeOf(baslikH(a)) || [])[0]) >= 0 ? 1 : 0, fb = ["Gazze", "Batı Şeria", "Kudüs"].indexOf((bolgeOf(baslikH(b)) || [])[0]) >= 0 ? 1 : 0; return fb - fa; })
      .some(function (h) {
        if (gor[h.kaynak]) return false; gor[h.kaynak] = 1;
        var a = el("a"); a.href = hAdres(h); var f = haberFoto(h, 500); if (!f) return false;
        a.append(f, el("span", "t4-baslik", baslikH(h)), kaynakSatir(h.kaynak, h.tarih)); kok.appendChild(a); return ++n >= 8;
      });
    kok.closest("section").hidden = !n;
  }
  function akisBolumleri(L) {
    bmCiz(L);
    var nI = seciliKartlar($("t4Insan"), L, INSAN, INSAN_HARIC, N(6, 18), function (b) { var k = (bolgeOf(b) || [])[0]; return ["Gazze", "Batı Şeria", "Kudüs", "Lübnan"].indexOf(k) >= 0; }, SECKI.insan);
    if (!nI) $("t4Insan").appendChild(el("p", "t4-bos", t("Bugün seçilecek bir insan hikâyesi yok.", "No human stories today.")));
    var nK = seciliKartlar($("t4Kultur"), L, KULTUR, KULTUR_HARIC, N(5, 18), null, SECKI.kultur);
    if (!nK) $("t4Kultur").appendChild(el("p", "t4-bos", t("Bugün kültür haberi yok.", "No culture news today.")));
    kacirmaCiz(L);
  }

  // ---- tarihçe fotoğrafı
  if ($("t4TarihceFoto")) al("data/gorsel/kapak/kapak.json").then(function (L) {
    var k = (L || []).filter(function (x) { return x.ad === "hayfa-1948"; })[0] || (L || [])[0], f = $("t4TarihceFoto"); if (!k || !f) return;
    var im = el("img"); im.alt = EN ? k.en : k.tr; im.loading = "lazy"; im.decoding = "async";
    yerel(im, "data/gorsel/kapak/" + k.dosya, 1600, function () { f.remove(); });
    f.append(im, el("figcaption", null, (EN ? k.en : k.tr) + " · " + String(k.yazar || "").replace(/^(.+?)\s*\1$/, "$1") + (k.lisans ? " · " + k.lisans : "") + " · Wikimedia Commons"));
  });

  // ---- yükle
  al("data/logolar.json").then(function (d) { LOGO = d || {}; });
  al("kaynaklar.json").then(function (k) {
    (Array.isArray(k) ? k : (k && k.kaynaklar) || []).forEach(function (x) { K[x.id] = x; });
    Promise.all([al("data/gundem.json"), al("data/dosyalar-site.json"), al("data/gorsel/dosya-foto/kapak.json"), al("site/takip.json"), al("data/dogrulama.json"), al("data/olay-spot.json"), al("data/analizler.json"), al("site/secki.json")]).then(function (r) {
      SECKI = r[7] || SECKI;
      (r[2] || []).forEach(function (x) { FOTO[x.ad] = x; });
      NOT_ONAY = (r[4] && r[4].not_onay) || {}; SPOT = r[5] || {};
      DOS_L = ((r[1] && r[1].dosyalar) || []).slice().sort(function (p, q) { return (q.sicak || 0) - (p.sicak || 0) || String(q.son).localeCompare(String(p.son)); });
      OL = (((r[0] && r[0].olaylar) || []).filter(function (o) { return kampSay(o.kaynaklar).n >= 2 && bolgeO(o); })).sort(function (a, b) { return puan(b) - puan(a); });
      mansetCiz(); enCokCiz(); gundemListeCiz();
      var TAKIP = (((r[3] && r[3].dosyalar) || []).filter(function (x) { return x.gelismeler && x.gelismeler.length && (Date.now() - new Date(takipSon(x))) / 36e5 < 72; }));
      TAKIP_L = TAKIP; dosyalarCiz(TAKIP); gundemSerit(TAKIP); gorusCiz(r[6]);
      al("data/haberler-ilk.json").then(function (d) {
        var L = ((d && d.haberler) || []).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
        L.forEach(function (h) { HABER[h.id] = h; });
        sonCiz(L); bolgelerCiz(); akisBolumleri(L);
        // son iki günün akışı: BM, insan hikâyeleri, kültür ve kaçırdıysanız için daha geniş havuz
        al("data/haberler-akis.json").then(function (d2) {
          var A = ((d2 && d2.haberler) || []).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
          if (!A.length) return; A.forEach(function (h) { if (!HABER[h.id]) HABER[h.id] = h; });
          bolgelerCiz(); akisBolumleri(Object.keys(HABER).map(function (i) { return HABER[i]; }).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); }));
        });
      });
    });
  });
})();
