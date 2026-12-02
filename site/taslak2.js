/* taslak2.html: telefon ana sayfasının tasarım dili, kural olarak (bkz. taslak2.css başı) ve süren dosyalar için
   canlı sayfa düzeni (zaman çizgisi, saatli güncelleme kartları), ana sayfanın içinde.
   Veri: kaynaklar.json, data/gundem.json, data/haberler-ilk.json, data/dosyalar-site.json, data/olaylar.json,
   data/olay-arsiv/<gün>.json, data/gorsel/dosya-foto/kapak.json.
   Kurallar: görsel yalnızca denetimli (gündem görseli) ya da Commons dosya fotoğrafı, künyesi görünür; silahlı grup
   kanalları ve öne çıkarılmayan yayınlar listelere girmez; yayınlara niyet atfeden etiket yok. */
(function () {
  "use strict";
  var EN = window.DIL === "en";
  var t = function (tr, en) { return EN ? en : tr; };
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function al(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  var H = window.ZBSHesap || { kampAd: function () { return "Diğer"; }, kampYaz: function () { return t("Diğer", "Other"); }, KAMP_RENK: {} };

  // ---- metin yardımcıları
  var EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{203C}\u{2049}\u{200D}]/gu;
  var SONDK = /^\s*(son dakika|breaking|urgent|acil|عاجل)\s*[|:\-–]\s*/i;
  function temiz(s) { return String(s || "").replace(EMOJI, "").replace(/\s{2,}/g, " ").trim().replace(SONDK, ""); }
  var AY = EN ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] : ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
  function tsi(s) { var d = new Date(s); return isNaN(d) ? null : new Date(d.getTime() + 3 * 36e5); }   // Türkiye saati
  function saat(s) { var x = tsi(s); if (!x) return ""; var h = ("0" + x.getUTCHours()).slice(-2), m = ("0" + x.getUTCMinutes()).slice(-2); return EN ? h + ":" + m : h + "." + m; }
  function gunAd(s) { var x = tsi(s); return x ? x.getUTCDate() + " " + AY[x.getUTCMonth()] : ""; }
  function once(s) {
    var dk = Math.round((Date.now() - new Date(s)) / 6e4);
    if (isNaN(dk)) return "";
    if (dk < 60) return Math.max(dk, 1) + t(" dk önce", "m ago");
    if (dk < 1440) return Math.round(dk / 60) + t(" sa önce", "h ago");
    var g = Math.round(dk / 1440); return g === 1 ? t("dün", "yesterday") : g + t(" gün önce", " days ago");
  }
  function cumleler(s) { return String(s || "").split(/(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ0-9'"“])/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function vekil(u, w) { return "https://wsrv.nl/?url=" + encodeURIComponent(u) + "&w=" + w + "&we&output=webp&q=78"; }
  function yerel(im, yol, w, hata) {   // kendi sunucumuzdaki büyük fotoğraf: yayında wsrv.nl ile küçültülür, olmazsa özgün dosya
    var ozgun = new URL(yol, location.href).href;
    im.src = location.protocol === "https:" ? vekil(ozgun, w) : ozgun;
    im.onerror = function () { if (im.src !== ozgun) im.src = ozgun; else hata(); };
  }
  function dis(a) { a.target = "_blank"; a.rel = "noopener"; return a; }

  // ---- yayınlar ve kamplar
  var K = {};
  function onde(id) { var k = K[id]; return !!k && !k.geri && !k.silahli && !k.dusunce; }
  function kampSay(ids) {
    var s = {}, n = 0, gor = {};
    (ids || []).forEach(function (id) { if (gor[id] || !K[id] || K[id].silahli || K[id].geri || K[id].dusunce) return; /* ajans kopyası siteler (geri) sayıyı şişirmesin */ gor[id] = 1; n++; var a = H.kampAd(K[id]); s[a] = (s[a] || 0) + 1; });
    return { s: s, n: n, sira: Object.keys(s).sort(function (a, b) { return s[b] - s[a]; }) };
  }
  var KAMP_EN = { "Filistin": "Palestine", "Arap dünyası": "Arab world", "İran": "Iran", "Yemen": "Yemen", "Türkiye": "Türkiye", "İsrail": "Israel", "İsrail’de muhalif basın": "Israeli dissident press", "Batı": "West", "Diğer": "Other" };
  function kampYaz(a) { return EN ? KAMP_EN[a] || a : a; }
  function metaSatir(ids, yedekSayi) {   // "11 yayın · Arap dünyası 7 · Diğer 1"
    var k = kampSay(ids);
    if (!k.n) return yedekSayi ? yedekSayi + t(" yayın", " outlets") : "";
    return [k.n + t(" yayın", " outlets")].concat(k.sira.slice(0, 3).map(function (a) { return kampYaz(a) + " " + k.s[a]; })).join(" · ");
  }
  function serit(ids) {
    var k = kampSay(ids), s = el("div", "t2-serit"); s.setAttribute("aria-hidden", "true");
    k.sira.forEach(function (a) { var i = el("i"); i.style.flex = k.s[a]; i.style.background = H.KAMP_RENK[a] || "#6b746f"; s.appendChild(i); });
    return s;
  }

  // ---- ülke ülke basın grupları (taslak.js ile aynı) ve yayın logoları
  var GRUPLAR = [
    { id: "filistin", ad: "Filistin basını", en: "Palestinian press", ulke: ["Filistin"], renk: "#007a3d", yerel: "فلسطين" },
    { id: "israil", ad: "İsrail basını", en: "Israeli press", ulke: ["İsrail"], renk: "#2f5fb3", yerel: "ישראל" },
    { id: "lubnan", ad: "Lübnan basını", en: "Lebanese press", ulke: ["Lübnan"], renk: "#5b8c3a", yerel: "لبنان" },
    { id: "korfez", ad: "Suudi ve Körfez basını", en: "Saudi and Gulf press", ulke: ["Suudi Arabistan", "BAE", "Kuveyt", "Bahreyn", "Umman"], renk: "#8a6d1f", yerel: "الخليج" },
    { id: "katar", ad: "Katar basını", en: "Qatari press", ulke: ["Katar"], renk: "#7a1f3d", yerel: "قطر" },
    { id: "misir", ad: "Mısır basını", en: "Egyptian press", ulke: ["Mısır"], renk: "#a0522d", yerel: "مصر" },
    { id: "mesrik", ad: "Suriye, Irak ve Ürdün basını", en: "Syrian, Iraqi and Jordanian press", ulke: ["Suriye", "Irak", "Ürdün"], renk: "#6b7f3a", yerel: "الشام والعراق" },
    { id: "iran", ad: "İran basını", en: "Iranian press", ulke: ["İran"], renk: "#3f7f6b", yerel: "ایران" },
    { id: "yemen", ad: "Yemen basını", en: "Yemeni press", ulke: ["Yemen"], renk: "#6a4c93", yerel: "اليمن" },
    { id: "magrip", ad: "Mağrip basını", en: "Maghreb press", ulke: ["Cezayir", "Fas", "Tunus", "Libya"], renk: "#b5651d", yerel: "المغرب العربي" },
    { id: "turkiye", ad: "Türkiye basını", en: "Turkish press", ulke: ["Türkiye"], renk: "#c8102e" },
    { id: "ingiltere", ad: "İngiltere basını", en: "British press", ulke: ["İngiltere"], renk: "#4a5560" },
    { id: "abd", ad: "ABD basını", en: "US press", ulke: ["ABD"], renk: "#2b3a55" },
    { id: "fransa", ad: "Fransa basını", en: "French press", ulke: ["Fransa"], renk: "#2c4f9e" },
    { id: "almanya", ad: "Almanya basını", en: "German press", ulke: ["Almanya"], renk: "#3d3d3d" },
    { id: "ispanya", ad: "İspanya basını", en: "Spanish press", ulke: ["İspanya"], renk: "#b0402a" },
    { id: "italya", ad: "İtalya basını", en: "Italian press", ulke: ["İtalya"], renk: "#2e7d5b" },
    { id: "rusya", ad: "Rusya basını", en: "Russian press", ulke: ["Rusya"], renk: "#6b3a3a" },
    { id: "asya", ad: "Asya basını", en: "Asian press", ulke: ["Çin", "Hindistan", "Malezya", "Endonezya", "Pakistan", "Japonya", "Bangladeş"], renk: "#8a5a2b" }];
  var G_ULKE = {}; GRUPLAR.forEach(function (g) { g.ulke.forEach(function (u) { G_ULKE[u] = g; }); });
  function grupOf(k) { return (k && G_ULKE[k.ulke]) || null; }
  var LOGO = {};
  function harf(ad) { var p = String(ad || "?").replace(/^(the|al|el)[\s-]+/i, "").split(/[\s-]+/).filter(Boolean); return ((p[0] || "?")[0] + (p[1] ? p[1][0] : "")).toLocaleUpperCase("tr"); }
  // logo: kaynağın kendi logosu (data/logolar.json) ya da DuckDuckGo simgesi, ikisi de wsrv.nl üzerinden;
  // İsrail merkezli yayınlarda kaynağın sunucusuna doğrudan gidilmez. Logo yoksa baş harfli rozet.
  function logo(id, px) {
    var k = K[id] || {}, g = grupOf(k), s = el("span", "lg"); s.style.setProperty("--lg", (px || 18) + "px"); s.style.setProperty("--renk", (g && g.renk) || "#7b847e");
    s.setAttribute("aria-hidden", "true"); s.appendChild(el("i", null, harf(k.ad)));
    var host = ""; try { host = new URL(k.url).hostname; } catch (e) { /* adres yok */ }
    var ddg = host && "https://icons.duckduckgo.com/ip3/" + host + ".ico";
    var L = [(LOGO[id] || {}).url && vekil(LOGO[id].url, 96), ddg && vekil(ddg, 96), k.bolge !== "İsrail" && ddg].filter(Boolean);
    if (L.length) {
      var im = el("img"), n = 0; im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer"; im.src = L[0];
      im.onerror = function () { n++; if (n < L.length) im.src = L[n]; else im.remove(); };
      im.onload = function () { if (im.naturalWidth < 8) im.onerror(); else s.classList.add("dolu"); };
      s.appendChild(im);
    }
    return s;
  }

  // ---- bölgeler
  var BOLGE = [
    ["Gazze", "Gaza", /Gazze|Han Yunus|Refah|Cebaliye|Deyr el-Belah|Nuseyrat|Beyt Lahiya|Mevasi|Gaza|Khan Yunis|Rafah|Jabalia/i],
    ["Kudüs", "Jerusalem", /Kudüs|Aksa|Jerusalem/i],
    ["Batı Şeria", "West Bank", /Batı Şeria|Cenin|Nablus|Ramallah|El-Halil|Tulkerim|Tubas|yerleşimci|West Bank|Jenin|Hebron|settler/i],
    ["Lübnan", "Lebanon", /Lübnan|Hizbullah|Beyrut|Lebanon|Hezbollah|Beirut/i],
    ["Yemen", "Yemen", /Yemen|Husi|Ensarullah|Hudeyde|Houthi|Hodeidah|Suudi/i],
    ["İran", "Iran", /(?<![a-zçğıöşü])[İI]ran|Tahran|Hürmüz|Devrim Muhafızları|Tehran|Hormuz/i],
    ["Suriye", "Syria", /Suriye|Şam|Halep|Syria|Damascus|Aleppo/i],
    ["Irak", "Iraq", /Irak|Bağdat|Iraq|Baghdad/i],
    ["İsrail", "Israel", /Netanyahu|Eizenkot|Eisenkot|Knesset|Tel Aviv|İsrail|Israel/i]];
  function bolgeO(o) { return bolgeOf(o.baslik) || bolgeOf(o.yer_ad); }   // önce başlık, sonra olayın yeri (Kudüs başkent olarak geçebilir)
  function bolgeOf(s) { for (var i = 0; i < BOLGE.length; i++) if (BOLGE[i][2].test(s || "")) return BOLGE[i]; return null; }
  // Filistin üst şeritte tek sekme (toprakları bir bütün olarak anılır); seçilince Gazze, Batı Şeria, Kudüs alt seçenekleri açılır
  var FILISTIN = ["Gazze", "Batı Şeria", "Kudüs"];
  var SEKMELER = [["", "Gündem", "Top stories"], ["Filistin", "Filistin", "Palestine"], ["Lübnan", "Lübnan", "Lebanon"], ["Yemen", "Yemen", "Yemen"],
    ["İran", "İran", "Iran"], ["Suriye", "Suriye", "Syria"], ["Irak", "Irak", "Iraq"], ["İsrail", "İsrail", "Israel"]];
  var ALT = [["Filistin", "Tümü", "All"], ["Gazze", "Gazze", "Gaza"], ["Batı Şeria", "Batı Şeria", "West Bank"], ["Kudüs", "Kudüs", "Jerusalem"]];
  var secBolge = "";
  function bolgeUyar(k) { return !secBolge || (secBolge === "Filistin" ? FILISTIN.indexOf(k) >= 0 : k === secBolge); }

  // ---- üst çubuk
  (function () {
    var m = $("t2Menu"), p = $("t2MenuPanel");
    m.onclick = function () { p.hidden = !p.hidden; m.setAttribute("aria-expanded", String(!p.hidden)); };
    var d = $("t2Dil"); d.textContent = EN ? "TR" : "EN"; d.href = "?lang=" + (EN ? "tr" : "en");
    d.onclick = function () { try { localStorage.setItem("zbs-dil", EN ? "tr" : "en"); } catch (e) { /* özel pencere */ } };
    document.querySelectorAll("[data-tr]").forEach(function (e) { e.textContent = EN ? e.dataset.en : e.dataset.tr; });
    document.querySelectorAll("[data-tr-aria]").forEach(function (e) { e.setAttribute("aria-label", EN ? e.dataset.enAria : e.dataset.trAria); });
    document.documentElement.lang = EN ? "en" : "tr";
    $("t2Tarih").textContent = new Date().toLocaleDateString(EN ? "en-GB" : "tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Istanbul" });
    var nav = $("t2Bolgeler"), alt = $("t2AltBolge");
    function sec(k) {
      secBolge = k;
      var ust = FILISTIN.indexOf(k) >= 0 ? "Filistin" : k;
      nav.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.k === ust)); });
      alt.hidden = ust !== "Filistin";
      alt.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.k === k)); });
      kumelerCiz();
      al("data/analizler.json").then(analizCiz);
      var d2 = k && DOS_L.filter(function (x) { return x.bolge && bolgeUyar(x.bolge); })[0];
      if (d2 && !ACIK[d2.id]) dosyaAc(d2.id, false);
    }
    SEKMELER.forEach(function (s) {
      var b = el("button", null, EN ? s[2] : s[1]); b.type = "button"; b.dataset.k = s[0]; b.setAttribute("aria-pressed", String(s[0] === ""));
      b.onclick = function () { sec(s[0]); }; nav.appendChild(b);
    });
    ALT.forEach(function (s) {
      var b = el("button", null, EN ? s[2] : s[1]); b.type = "button"; b.dataset.k = s[0];
      b.onclick = function () { sec(s[0]); }; alt.appendChild(b);
    });
  })();

  // ---- haber kümeleri (Al Jazeera düzeni): her kümede bir ana olay ve çevresi (aynı bölge ya da aynı dosyadaki olaylar)
  var OL = [], MANSET = null, HABER = {};
  function olayGorsel(o) { return o.gorsel && o.gorsel_atif ? o.gorsel : null; }
  function obas(o) { return temiz(EN ? o.baslik_en || o.baslik : o.baslik); }
  // manşet puanı: kaç yayın değil, kaç farklı kamptan yayın yazdı; Filistin basını ve Filistin'deki olaylar öne
  function puan(o) {
    var b = bolgeO(o), k = kampSay(o.kaynaklar), yas = (Date.now() - new Date(o.son)) / 36e5;
    var cesit = k.sira.length, fil = k.s["Filistin"] || 0;
    return cesit * 4 + Math.min(k.n, 10) + Math.min(fil, 3) * 2 + (b && ["Gazze", "Batı Şeria", "Kudüs"].indexOf(b[0]) >= 0 ? 5 : 0)
      + (olayGorsel(o) ? 2 : 0) - Math.min(yas / 4, 10);
  }
  function olayDosya(o) {
    var say = {}; (o.haberler || []).forEach(function (h) { var d = FEED_DOS[h]; if (d) say[d] = (say[d] || 0) + 1; });
    var en = null; Object.keys(say).forEach(function (k) { if (!en || say[k] > say[en]) en = k; }); return en;
  }
  function anahtar(o) { var b = bolgeO(o); return b ? b[0] : (olayDosya(o) || "diger"); }
  function bolgeAdi(k) { for (var i = 0; i < BOLGE.length; i++) if (BOLGE[i][0] === k) return EN ? BOLGE[i][1] : BOLGE[i][0]; return t("Diğer", "Other"); }
  function resimKutu(o, w, cls, yedek) {
    var f = el("figure", cls), im = el("img"); im.alt = ""; im.referrerPolicy = "no-referrer"; im.decoding = "async"; im.loading = "lazy";
    im.src = vekil(olayGorsel(o), w); if (o.odak) im.style.objectPosition = o.odak;
    var cap = el("figcaption", null, t("Fotoğraf: ", "Photo: ") + o.gorsel_atif);
    im.onerror = function () { var y = yedek && yedek(); if (y) f.replaceWith(y); else f.remove(); }; f.append(im, cap); return f;
  }
  var NOT_ONAY = {};   // data/dogrulama.json → not_onay: editörün Telegram'dan verdiği karar
  function hhKutu(o) {
    var karar = (NOT_ONAY[o.id] || {}).durum;
    if (karar === "reddedildi") return null;
    var hh = el("a", "t2-hh"); hh.href = o.sayfa || "#";
    var et = el("span", "t2-hh-et", t("Haberin haberi", "The news about the news"));
    if (karar !== "onaylandi") et.appendChild(el("span", "t2-onay", t("masa onayı bekliyor", "awaiting desk review")));
    hh.append(et, serit(o.kaynaklar), el("span", "t2-hh-m", temiz(EN ? o.not_en || o.not : o.not)),
      el("span", "t2-hh-a", t("Kim nasıl yazdı →", "Who wrote what →")));
    return hh;
  }
  function cevreListe(ana, cevre, bolgeK) {   // çevredeki olaylar; azsa aynı bölgeden son başlıklar
    var ul = el("ul", "t2-cevre-l");
    cevre.forEach(function (o, i) {
      var li = el("li"), a = el("a"); a.href = o.sayfa || "#";
      a.appendChild(el("span", "t2-cevre-b", obas(o)));
      if (i < 2 && olaySpot(o)) a.appendChild(el("span", "t2-cevre-s", olaySpot(o)));
      a.appendChild(el("span", "t2-meta", metaSatir(o.kaynaklar) + " · " + once(o.son)));
      li.appendChild(a); ul.appendChild(li);
    });
    if (cevre.length < 3) {
      var rx = null; BOLGE.forEach(function (x) { if (x[0] === bolgeK) rx = x[2]; });
      var ic = {}; (ana.haberler || []).forEach(function (h) { ic[h] = 1; });
      var gor = {}, n = 0;
      if (rx) Object.keys(HABER).map(function (i) { return HABER[i]; }).sort(function (p, q) { return String(q.tarih).localeCompare(String(p.tarih)); }).some(function (h) {
        var bas = baslikH(h);
        if (!bas || ic[h.id] || gor[h.kaynak] || KUME_ID[h.id] || !onde(h.kaynak) || !rx.test(bas) || (bolgeOf(bas) || [])[0] !== bolgeK) return false;
        gor[h.kaynak] = 1; KUME_ID[h.id] = 1;
        var li = el("li", "baslik"), a2 = dis(el("a")); a2.href = h.url;
        var sp = el("span", "t2-cevre-h"); sp.append(yayinAd(h.kaynak, h.url), document.createTextNode(bas));
        a2.append(sp, el("span", "t2-meta", saat(h.tarih))); li.appendChild(a2); ul.appendChild(li);
        return ++n >= 3 - cevre.length + 1;
      });
    }
    return ul;
  }
  // olayın kendi fotoğrafı yoksa: aynı bölgedeki süren dosyanın Commons fotoğrafı (künyesi görünür, "dosya fotoğrafı" diye belirtilir)
  function dosyaFotoKutu(bolgeK) {
    var d = DOS_L.filter(function (x) { return x.bolge === bolgeK && FOTO[x.id]; })[0], k = d && FOTO[d.id];
    if (!k) return null;
    var f = el("figure", "t2-gorsel"), im = el("img"); im.alt = EN ? k.en : k.tr; im.decoding = "async";
    yerel(im, "data/gorsel/dosya-foto/" + k.dosya, 1200, function () { f.remove(); });
    var kun = String(k.yazar || "").replace(/^(.+?)\s*\1$/, "$1").trim() + (k.lisans ? " · " + k.lisans : "") + " · Wikimedia Commons";
    f.append(im, el("figcaption", null, t("Dosya fotoğrafı: ", "File photo: ") + (EN ? k.en : k.tr) + " · " + kun));
    return f;
  }
  function anaKume(k) {   // en üstteki küme: büyük görsel, başlık, spot, haberin haberi; yanda çevresi
    var kok = $("t2Kume1"); kok.textContent = "";
    var o = k.ana; MANSET = o;
    var sol = el("div", "t2-kume-ana"), b = bolgeO(o);
    var yerEt = function (f) { if (b && f) f.insertBefore(el("span", "t2-yer", (EN ? b[1] : b[0]).toLocaleUpperCase(EN ? "en" : "tr")), f.lastChild); return f; };
    if (olayGorsel(o)) sol.appendChild(yerEt(resimKutu(o, 1200, "t2-gorsel", function () { return b && yerEt(dosyaFotoKutu(b[0])); })));
    else if (b && dosyaFotoKutu(b[0])) { var f2 = dosyaFotoKutu(b[0]); f2.insertBefore(el("span", "t2-yer", (EN ? b[1] : b[0]).toLocaleUpperCase(EN ? "en" : "tr")), f2.lastChild); sol.appendChild(f2); }
    else if (b) sol.appendChild(el("span", "t2-ust-et", EN ? b[1] : b[0]));
    var a = el("a", "t2-manset-a"); a.href = o.sayfa || "#";
    a.appendChild(el("h1", null, obas(o)));
    var sp = el("p", "t2-spot"); sp.hidden = true; a.appendChild(sp);
    a.appendChild(el("p", "t2-meta", "Alboroto · " + metaSatir(o.kaynaklar) + " · " + once(o.son)));
    sol.appendChild(a);
    var hk = o.not && hhKutu(o); if (hk) sol.appendChild(hk);
    var cl = cevreListe(o, k.cevre, k.k);
    kok.appendChild(sol);
    var t3 = $("t3Cevre");   // taslak3: "Aynı konuda" sol sütunda, manşetin dışında
    if (t3) {
      t3.textContent = ""; t3.closest("section").hidden = !cl.children.length;
      if (cl.children.length) t3.append(el("h2", "t2-et", t("Aynı konuda", "Related")), cl);
    } else if (cl.children.length) { var sag = el("div", "t2-cevre"); sag.append(el("h2", "t2-et", t("Aynı konuda", "Related")), cl); kok.appendChild(sag); kok.classList.remove("tek"); }
    else kok.classList.add("tek");
    mansetSpot();
  }
  function kumeKart(k) {   // ara küme: bölge etiketi, görselli ana olay, yanında çevresi
    var sec = el("section", "t2-kume"), o = k.ana;
    sec.appendChild(el("h2", "t2-et", bolgeAdi(k.k).toLocaleUpperCase(EN ? "en" : "tr")));
    var ic = el("div", "t2-kume-ic"), sol = el("a", "t2-kume-ana"); sol.href = o.sayfa || "#";
    if (olayGorsel(o)) sol.appendChild(resimKutu(o, 800, "t2-gorsel orta"));
    sol.append(el("h3", null, obas(o)), el("p", "t2-meta", metaSatir(o.kaynaklar) + " · " + once(o.son)));
    if (olaySpot(o)) sol.appendChild(el("p", "t2-kume-not", olaySpot(o)));   // giriş: olayın kendisi (yayınların nasıl yazdığı manşetteki "Haberin haberi"nde)
    var cl = cevreListe(o, k.cevre, k.k); ic.appendChild(sol); if (cl.children.length) ic.appendChild(cl); else ic.classList.add("tek");
    sec.appendChild(ic);
    return sec;
  }
  function bolgeHaberCiz() {   // bölge seçiliyken: o bölgenin son haberleri (gündem kümesine girmemiş olanlar dahil)
    if (!secBolge) return null;
    var tum = ulkeHaberleri(), gor = {};
    var L = Object.keys(tum).map(function (i) { return tum[i]; }).filter(function (h) {
      var b = baslikH(h); if (!b || !onde(h.kaynak) || h.nitelik === "analiz") return false;
      var k = (bolgeOf(b) || [])[0]; if (!k || !bolgeUyar(k)) return false;
      var a = b.toLocaleLowerCase("tr").slice(0, 60); if (gor[a]) return false; gor[a] = 1; return true;
    }).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); }).slice(0, 15);
    if (!AKIS_SOZ) ulkeAkis();   // son iki günün akışı gelince liste uzar
    var sec = el("section", "t2-kume"), ad = secBolge === "Filistin" ? t("Filistin", "Palestine") : bolgeAdi(secBolge);
    sec.appendChild(el("h2", "t2-et", t("BÖLGEDEN SON HABERLER · ", "LATEST FROM THE REGION · ") + ad.toLocaleUpperCase(EN ? "en" : "tr")));
    if (!L.length) { sec.appendChild(el("p", "t2-bos", t("Yükleniyor…", "Loading…"))); return sec; }
    var ol = el("ol", "t2-liste"), son = "";
    L.forEach(function (h) {
      var g = gunAd(h.tarih); if (g !== son) { ol.appendChild(el("li", "t2-liste-gun", g)); son = g; }
      var li = el("li"), a = dis(el("a")); a.href = h.url; var sp = el("span"); sp.append(yayinAd(h.kaynak, h.url), document.createTextNode(baslikH(h)));
      a.append(el("time", null, saat(h.tarih)), sp); li.appendChild(a); ol.appendChild(li);
    });
    sec.appendChild(ol); return sec;
  }
  function kumelerCiz() {
    KUME_ID = {};
    var L = OL.filter(function (o) { return anahtar(o) !== "diger"; });   // bölgeye ya da dosyaya bağlanmayan olay (konu dışı) gösterilmez
    if (secBolge) L = L.filter(function (o) { return bolgeUyar(anahtar(o)); });
    var kul = {}, K2 = [];
    while (K2.length < 9) {
      var ana = L.filter(function (o) { return !kul[o.id]; })[0]; if (!ana) break;
      kul[ana.id] = 1; var k = anahtar(ana), d = olayDosya(ana);
      var cevre = L.filter(function (o) { return !kul[o.id] && (anahtar(o) === k || (d && olayDosya(o) === d)); }).slice(0, K2.length ? 3 : 4);
      cevre.forEach(function (o) { kul[o.id] = 1; });
      K2.push({ ana: ana, cevre: cevre, k: k });
    }
    var kalan = L.filter(function (o) { return !kul[o.id]; });
    L.forEach(function (o) { (o.haberler || []).forEach(function (h) { KUME_ID[h] = 1; }); });
    var A = $("t2KumeA"), B = $("t2KumeC"); A.textContent = ""; $("t2KumeB").textContent = ""; B.textContent = "";
    if (!K2.length) {
      $("t2Kume1").textContent = ""; $("t2Kume1").appendChild(el("p", "t2-bos", t("Bu bölgede bugün birden çok yayının yazdığı bir olay yok.", "No story from this region was covered by several outlets today.")));
      var bh0 = bolgeHaberCiz(); if (bh0) A.appendChild(bh0);
      return;
    }
    anaKume(K2[0]);
    var bh = bolgeHaberCiz(); if (bh) A.appendChild(bh);
    K2.slice(1, 3).forEach(function (k) { A.appendChild(kumeKart(k)); });
    K2.slice(3, 6).forEach(function (k) { $("t2KumeB").appendChild(kumeKart(k)); });
    K2.slice(6).forEach(function (k) { $("t2KumeC").appendChild(kumeKart(k)); });
    if (kalan.length) {
      var sec = el("section", "t2-kume"); sec.appendChild(el("h2", "t2-et", t("DİĞER OLAYLAR", "MORE STORIES")));
      var ul = el("ul", "t2-cevre-l iki");
      kalan.slice(0, 8).forEach(function (o) {
        var li = el("li"), a = el("a"); a.href = o.sayfa || "#"; var b = bolgeO(o);
        if (b) a.appendChild(el("span", "t2-ust-et", EN ? b[1] : b[0]));
        a.append(el("span", "t2-cevre-b", obas(o)), el("span", "t2-meta", metaSatir(o.kaynaklar)));
        li.appendChild(a); ul.appendChild(li);
      });
      sec.appendChild(ul); B.appendChild(sec);
    }
  }
  var SPOT = {};   // data/olay-spot.json (yayın adımında yazılır): olayı yazan haberlerin özetinden iki cümle
  function olaySpot(o) { var x = SPOT[o.id]; return x ? temiz(EN ? x.en : x.tr) : ""; }
  function mansetSpot() {   // manşetin spotu: önce olay spotu, yoksa eldeki haberlerin özetinden
    var o = MANSET, sp = document.querySelector(".t2-spot"); if (!o || !sp) return;
    if (olaySpot(o)) { sp.textContent = olaySpot(o); sp.hidden = false; return; }
    var BOZ = /metnin (?:büyük )?(?:bölümü|kısmı)|menü|reklam|yorum bölüm|çerez|içermiyor|erişilemedi|ayrıntı (?:yer )?(?:almıyor|bulunmuyor)|abonelik/i;
    var xs = (o.haberler || []).map(function (i) { return HABER[i]; }).filter(function (h) { return h && (EN ? h.ozet_en : h.ozet_tr && !h.ozet_spot) && onde(h.kaynak) && !BOZ.test(h.ozet_tr || ""); });
    var on = function (h) { return ["Filistin", "Arap dünyası"].indexOf(H.kampAd(K[h.kaynak])) >= 0 ? 1 : 0; };
    xs.sort(function (a, b) { return on(b) - on(a); });
    if (!xs[0]) return;
    sp.textContent = cumleler(temiz(EN ? xs[0].ozet_en : xs[0].ozet_tr)).slice(0, 2).join(" "); sp.hidden = false;
  }

  // ---- gelişmeler (dar sütun: her yayından en son başlık) ve aşağı doğru akan liste (arşiv gibi)
  // konu: "İsrail" tek başına yetmez (İsrail basınının iç haberleri: borsa, magazin); İsrail siyaseti dosyaya bağlıysa girer
  var KONU = /filist|gazze|gaza|batı şeria|west bank|kudüs|jerusalem|siyon|zion|hamas|hizbullah|hezbollah|lübnan|leban|suriye|syria|yemen|husi|houthi|ensarullah|(?<![a-zçğıöşü])[iİI]ran(?![a-zçğıöşü])|irak|iraq|hürmüz|hormuz|kızıldeniz|red sea|unrwa|aksa|cenin|jenin|refah|rafah|han yunus|khan yun|yerleşimci|settler|işgal|occupation|ateşkes|ceasefire|soykırım|genocide|abluka|blockade|esir|hostage|idf|israil ordusu|israeli army|israeli forces/i;
  // bozuk çeviri: başka alfabeden harf karışmış, çevrilmeden kalmış ya da çok kısa başlık
  var YABANCI = /[\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u3040-\u30FF\u3130-\u318F\u4E00-\u9FFF\uAC00-\uD7AF]/;
  function bozuk(h, bas) {
    if (!bas || bas.length < 12 || YABANCI.test(bas)) return true;
    var orj = temiz(h.baslik_orj);
    return !EN && h.dil && h.dil !== "tr" && orj && bas === orj;
  }
  function yayinAd(id, url) {   // logo ve yayın adı; kişisel Telegram kanallarında etiket
    var b = el("b"); b.append(logo(id, 16), document.createTextNode((K[id] || {}).ad || ""));
    if (/(^|\/\/)t\.me\//.test((K[id] || {}).url || "")) b.appendChild(el("span", "t2-tg", t("Telegram kanalı", "Telegram channel")));   // kaynağın kendisi bir Telegram kanalıysa
    b.appendChild(document.createTextNode(": "));
    return b;
  }
  var LATIN = { tr: 1, en: 1, fr: 1, es: 1, de: 1, it: 1, pt: 1, nl: 1 };
  function baslikH(h) {
    var b = temiz(EN ? h.baslik_en : h.baslik_tr);
    if (!b && h.baslik_orj && (EN ? h.dil === "en" : h.dil === "tr")) b = temiz(h.baslik_orj);
    if (!b && h.baslik_orj && LATIN[h.dil]) return temiz(h.baslik_orj).length >= 12 ? temiz(h.baslik_orj) : "";   // çeviri gecikirse özgün başlık
    return bozuk(h, b) ? "" : b;
  }
  var GELISME = {}, KUME_ID = {};
  function uygunH(h) { var bas = baslikH(h); return bas && onde(h.kaynak) && h.ilgili !== false && h.nitelik !== "analiz" && (FEED_DOS[h.id] || KONU.test(bas)) && !KUME_ID[h.id]; }
  function sonCiz(L) {
    var ol = $("t2Son"); ol.textContent = ""; var gor = {}, n = 0; GELISME = {};
    L.some(function (h) {
      if (!uygunH(h) || gor[h.kaynak]) return false;
      gor[h.kaynak] = 1; GELISME[h.id] = 1;
      var li = el("li"), a = dis(el("a")); a.href = h.url;
      var s = el("span"); s.append(yayinAd(h.kaynak, h.url), document.createTextNode(baslikH(h)));
      a.append(el("time", null, saat(h.tarih)), s); li.appendChild(a); ol.appendChild(li);
      return ++n >= 6;
    });
  }
  var LISTE = [], GOSTERILEN = 0;
  function listeKur(L) { LISTE = L.filter(function (h) { return uygunH(h) && !GELISME[h.id]; }); GOSTERILEN = 0; var ol = $("t2Liste"); ol.textContent = ""; ol.dataset.gun = ""; listeDevam(); esitle(); }
  function listeDevam() {
    var ol = $("t2Liste"), son = ol.dataset.gun || "";
    LISTE.slice(GOSTERILEN, GOSTERILEN + 20).forEach(function (h) {
      var g = gunAd(h.tarih); if (g !== son) { ol.appendChild(el("li", "t2-liste-gun", g)); son = g; }
      var li = el("li"), a = dis(el("a")); a.href = h.url;
      var s = el("span"); s.append(yayinAd(h.kaynak, h.url), document.createTextNode(baslikH(h)));
      a.append(el("time", null, saat(h.tarih)), s); li.appendChild(a); ol.appendChild(li);
    });
    ol.dataset.gun = son; GOSTERILEN += 20;
    $("t2ListeDaha").hidden = GOSTERILEN >= LISTE.length;
  }
  $("t2ListeDaha").onclick = listeDevam;

  // ---- ülkelerin gündemi: her ülkenin basını bugün en çok neyi yazdı (olaylar) ve son başlıkları
  var ULKE_SEC = "filistin", ULKE_H = {}, AKIS_SOZ = null;
  function ulkeHaberleri() { var o = {}; Object.keys(HABER).forEach(function (i) { o[i] = HABER[i]; }); Object.keys(ULKE_H).forEach(function (i) { o[i] = ULKE_H[i]; }); return o; }
  function ulkelerCiz() {
    var kok = $("t2Ulkeler"); if (!kok) return;
    var tum = ulkeHaberleri(), say = {};
    Object.keys(tum).forEach(function (i) { var h = tum[i], g = grupOf(K[h.kaynak]); if (g && onde(h.kaynak) && baslikH(h)) say[g.id] = (say[g.id] || 0) + 1; });
    var G = GRUPLAR.filter(function (g) { return (say[g.id] || 0) >= 3; });
    if (!G.length) { kok.closest("section").hidden = true; return; }
    if (!G.some(function (g) { return g.id === ULKE_SEC; })) ULKE_SEC = G[0].id;
    var nav = $("t2UlkeSekme"); nav.textContent = "";
    G.forEach(function (g) {
      var b = el("button"); b.type = "button"; b.setAttribute("aria-pressed", String(g.id === ULKE_SEC)); b.style.setProperty("--renk", g.renk);
      b.append(el("i"), document.createTextNode(EN ? g.en.replace(/ press$/, "") : g.ad.replace(/ basını$/, "")));
      b.onclick = function () { ULKE_SEC = g.id; ulkelerCiz(); };
      nav.appendChild(b);
    });
    var g = GRUPLAR.filter(function (x) { return x.id === ULKE_SEC; })[0];
    kok.textContent = ""; kok.style.setProperty("--renk", g.renk);
    var bas = el("div", "t2-ulke-bas"); bas.append(el("h3", null, EN ? g.en : g.ad));
    if (g.yerel) bas.appendChild(el("span", "t2-ulke-yerel", g.yerel));
    kok.appendChild(bas);
    var ic = el("div", "t2-ulke-ic");
    // en çok yazdıkları: gündemdeki olaylar, bu ülkenin kaç yayını yazdıysa
    var ol = OL.map(function (o) { var n = 0, gor = {}; (o.kaynaklar || []).forEach(function (i) { if (!gor[i] && onde(i) && grupOf(K[i]) === g) { gor[i] = 1; n++; } }); return [o, n]; })
      .filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 4);
    if (ol.length) {
      var s1 = el("div", "t2-ulke-ol"); s1.appendChild(el("span", "t2-mini-et", t("En çok yazdıkları", "What they covered most")));
      var ul = el("ul", "t2-cevre-l");
      ol.forEach(function (x) { var li = el("li"), a = el("a"); a.href = x[0].sayfa || "#"; a.append(el("span", "t2-cevre-b", obas(x[0])), el("span", "t2-meta", x[1] + t(" yayınları yazdı", " of their outlets"))); li.appendChild(a); ul.appendChild(li); });
      s1.appendChild(ul); ic.appendChild(s1);
    }
    // son başlıkları: kendi gündemleri (yayın başına bir)
    var L = Object.keys(tum).map(function (i) { return tum[i]; }).filter(function (h) { return grupOf(K[h.kaynak]) === g && onde(h.kaynak) && baslikH(h) && h.nitelik !== "analiz"; })
      .sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
    var gor = {}, son = L.filter(function (h) { if (gor[h.kaynak] && Object.keys(gor).length < 4) return false; gor[h.kaynak] = (gor[h.kaynak] || 0) + 1; return gor[h.kaynak] <= 2; }).slice(0, 6);
    var s2 = el("div", "t2-ulke-son"); s2.appendChild(el("span", "t2-mini-et", t("Kendi gündemleri: son başlıklar", "Their own agenda: latest headlines")));
    var ol2 = el("ol", "t2-liste");
    son.forEach(function (h) { var li = el("li"), a = dis(el("a")); a.href = h.url; var sp = el("span"); sp.append(yayinAd(h.kaynak, h.url), document.createTextNode(baslikH(h))); a.append(el("time", null, saat(h.tarih)), sp); li.appendChild(a); ol2.appendChild(li); });
    s2.appendChild(ol2); ic.appendChild(s2);
    kok.appendChild(ic);
  }
  // ülke bölümü görününce son iki günün akışı da yüklenir (daha çok ülke ve başlık)
  function ulkeAkis() {
    if (AKIS_SOZ) return;
    AKIS_SOZ = al("data/haberler-akis.json").then(function (d) {
      ((d && d.haberler) || []).forEach(function (h) { if (!HABER[h.id]) ULKE_H[h.id] = h; });
      ulkelerCiz();
      if (secBolge) kumelerCiz();
    });
  }
  (function () {
    var s = $("t2UlkeBolum"); if (!s) return;
    if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); ulkeAkis(); } }, { rootMargin: "400px" }); io.observe(s); }
    else ulkeAkis();
  })();

  // ---- arka plan: analiz yazıları ve düşünce kuruluşları
  function analizCiz(d) {
    var kap = $("t2Analiz"); if (!kap) return; kap.textContent = "";
    var sinir = Date.now() - 4 * 864e5, gor = {};
    var L = ((d && d.analizler) || []).filter(function (a) { var b = temiz(EN ? a.baslik_en : a.baslik_tr); return b && !YABANCI.test(b) && new Date(a.tarih) > sinir && !(K[a.kaynak] || {}).geri; });
    L.sort(function (a, b) { return (b.dusunce ? 1 : 0) - (a.dusunce ? 1 : 0) || String(b.tarih).localeCompare(String(a.tarih)); });
    L.filter(function (a) { if (gor[a.kaynak]) return false; gor[a.kaynak] = 1; return true; }).slice(0, 4).forEach(function (a) {
      var k = dis(el("a", "t2-analiz-kart")); k.href = a.url;
      var ust = el("span", "t2-analiz-ust"); ust.append(logo(a.kaynak, 22), el("b", null, a.kurum), el("span", null, a.dusunce && a.dusunce !== "None" ? t("düşünce kuruluşu", "think tank") : t("analiz", "analysis")));
      k.append(ust, el("h3", null, temiz(EN ? a.baslik_en : a.baslik_tr)), el("span", "t2-meta", (a.ulke ? a.ulke + " · " : "") + once(a.tarih)));
      kap.appendChild(k);
    });
    if (!kap.children.length) kap.closest("section").hidden = true;
  }

  // ---- alt kuşak: e-posta kopyalama (mailto bağlantıları her yerde çalışmayabilir; adres seçilebilir metin olarak da duruyor)
  (function () {
    var b = $("t2EpostaKopya"); if (!b) return;
    b.onclick = function () {
      var a = "iletisim@alborotonews.com";
      (navigator.clipboard ? navigator.clipboard.writeText(a) : Promise.reject()).then(function () { b.textContent = t("Kopyalandı", "Copied"); },
        function () { var r = document.createRange(); r.selectNodeContents(b.previousElementSibling); var x = getSelection(); x.removeAllRanges(); x.addRange(r); });
    };
  })();

  // ---- ara bantlar: tarihçe fotoğrafı
  al("data/gorsel/kapak/kapak.json").then(function (L) {
    var k = (L || []).filter(function (x) { return x.ad === "hayfa-1948"; })[0] || (L || [])[0], f = $("t2TarihceFoto");
    if (!k || !f) { if (f) f.remove(); return; }
    var im = el("img"); im.alt = EN ? k.en : k.tr; im.loading = "lazy"; im.decoding = "async";
    yerel(im, "data/gorsel/kapak/" + k.dosya, 900, function () { f.remove(); });
    f.append(im, el("figcaption", null, (EN ? k.en : k.tr) + " · " + String(k.yazar || "").replace(/^(.+?)\s*\1$/, "$1") + (k.lisans ? " · " + k.lisans : "") + " · Wikimedia Commons"));
  });

  // ---- süren dosyalar: canlı sayfa
  var DOS_L = [], DOS = {}, FEED_DOS = {}, FOTO = {}, AYRINTI = {}, ARSIV = {}, secDos = null;
  function dosAd(x) { return EN ? x.ad_en || x.ad : x.ad; }
  function arsivAl(g) {   // o günün olay arşivi: olguları ve kaynak başlıklarıyla
    if (!ARSIV[g]) ARSIV[g] = al("data/olay-arsiv/" + g + ".json").then(function (L) { (Array.isArray(L) ? L : (L && L.olaylar) || []).forEach(ekle); });
    return ARSIV[g];
  }
  function ekle(o) {   // aynı olay birden çok dosyada: en dolu bilgiyi tut
    if (!o || !o.id) return; var v = AYRINTI[o.id] || {};
    Object.keys(o).forEach(function (k) { var x = o[k]; if (x != null && !(Array.isArray(x) && !x.length) && (v[k] == null || (Array.isArray(v[k]) && !v[k].length))) v[k] = x; });
    AYRINTI[o.id] = v;
  }
  function kaynakBasliklari(d) {   // olayı yazan yayınlardan en çok üç başlık (yayın başına bir)
    var L = [];
    (d.basliklar || []).forEach(function (x) { L.push({ k: x.k, b: EN ? x.be : x.b, u: x.u }); });
    (d.haberler || []).forEach(function (x) { if (x && typeof x === "object") L.push({ k: x.k, b: EN ? null : x.bt, u: x.u, t: x.t }); });
    var gor = {}, on = function (x) { return ["Filistin", "Arap dünyası"].indexOf(H.kampAd(K[x.k])) >= 0 ? 1 : 0; };
    return L.filter(function (x) { if (!x.b || !onde(x.k) || gor[x.k]) return false; gor[x.k] = 1; return true; })
      .sort(function (a, b) { return on(b) - on(a); }).slice(0, 3);
  }
  function kaynakIds(d) {
    if (d.kaynaklar) return d.kaynaklar;
    return (d.haberler || []).map(function (x) { return x && typeof x === "object" ? x.k : null; }).filter(function (x) { return x != null; });
  }
  function paylas(baslik, hash) {
    var b = el("button", "t2-paylas"); b.type = "button"; b.setAttribute("aria-label", t("Paylaş", "Share"));
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>';
    b.onclick = function () {
      var u = location.origin + location.pathname + hash;
      if (navigator.share) { navigator.share({ title: baslik, url: u }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { b.classList.add("tamam"); setTimeout(function () { b.classList.remove("tamam"); }, 1500); }).catch(function () {});
    };
    return b;
  }
  function zaman(li, s, sadeceGun) {
    var z = el("p", "t2-zaman"), i = el("i"); i.setAttribute("aria-hidden", "true");
    var tm = el("time"); tm.dateTime = s;
    if (sadeceGun) tm.textContent = gunAd(s + "T09:00:00Z");
    else { tm.append(el("b", null, once(s)), document.createTextNode(" (" + gunAd(s) + ", " + saat(s) + ")")); }
    z.append(i, tm); li.appendChild(z);
  }

  // süren dosyalar dar sütunda alt alta: her biri kısa kart (son iki gelişme), ağacın tamamı kartın içinde açılır
  var ACIK = {};
  // elle izlenen dosyada canlılık son doğrulanmış gelişmeye bağlı: 12 saat sonra "sürüyor", 72 saat sonra dosya kapanır
  function takipSon(x) { return x.gelismeler.map(function (g) { return g.t.length <= 10 ? g.t + "T12:00:00Z" : g.t; }).sort().pop(); }
  function takipYas(x) { return (Date.now() - new Date(takipSon(x))) / 36e5; }
  function canliMi(x) { return x.takip ? takipYas(x) < 12 : !!x.sicak; }
  function dosSonlar(x) {   // kart için en son iki gelişme: [zaman, başlık, yalnızca gün mü]
    if (x.takip) {
      var oto = Object.keys(HABER).length ? yeniBasliklar(x) : [];
      var L = oto.map(function (o) { return [o.hs[0].tarih, t("Yeni başlıklar: ", "New headlines: ") + temiz(EN ? o.hs[0].baslik_en : o.hs[0].baslik_tr), false]; })
        .concat(x.gelismeler.slice().sort(function (p, q) { return q.t.localeCompare(p.t); }).map(function (g) { return [g.t, EN ? g.be : g.b, g.t.length <= 10]; }));
      return L.slice(0, 2);
    }
    var E = [];
    x.dallar.forEach(function (d) { (d.olaylar || []).forEach(function (e) { var a = AYRINTI[e.a] || {}; E.push([a.son || e.g, temiz(EN ? a.baslik_en || e.be || e.b : a.baslik || e.b), !a.son]); }); });
    var gor = {};   // aynı olay iki kolda olabilir
    return E.sort(function (p, q) { return String(q[0]).localeCompare(String(p[0])); }).filter(function (z) { if (gor[z[1]]) return false; gor[z[1]] = 1; return true; }).slice(0, 2);
  }
  function dosyalarCiz() {
    var kok = $("t2Canli"); kok.textContent = "";
    DOS_L.forEach(function (x) {
      var art = el("article", "t2-dos"); art.id = "d-" + x.id;
      var oz = el("div", "t2-dos-ozet");
      oz.appendChild(el("p", "t2-et " + (canliMi(x) ? "kirmizi nabiz" : ""), canliMi(x) ? t("CANLI", "LIVE") : t("SÜRÜYOR", "ONGOING")));
      var hb = el("button", "t2-dos-ad", dosAd(x)); hb.type = "button"; hb.setAttribute("aria-expanded", "false"); hb.onclick = function () { dosyaAc(x.id, true); };
      oz.appendChild(el("h3")).appendChild(hb);
      var ul = el("ul", "t2-dos-son");
      dosSonlar(x).forEach(function (z) {
        var li = el("li"); li.append(el("time", null, z[2] ? gunAd(String(z[0]).slice(0, 10) + "T09:00:00Z") : saat(z[0]) + " · " + gunAd(z[0])), el("span", null, z[1])); ul.appendChild(li);
      });
      oz.appendChild(ul);
      var ab = el("button", "t2-dos-ac", t("Ağacın tamamı ↓", "Full story tree ↓")); ab.type = "button"; ab.onclick = hb.onclick;
      oz.appendChild(ab);
      var tam = el("div", "t2-dos-tam"); tam.hidden = true;
      art.append(oz, tam); kok.appendChild(art);
      if (ACIK[x.id]) dosyaAc(x.id, false);
    });
    esitle();
    var tb = $("t3TumDos");   // taslak3: sağ sütunda ilk üç dosya, gerisi düğmeyle
    if (tb) {
      // bağlantıyla gelinen (ya da açık) dosya ilk üçün dışındaysa hepsini göster: yoksa dosya gizli kalır
      if (DOS_L.slice(3).some(function (x) { return ACIK[x.id]; })) kok.classList.add("hepsi");
      tb.hidden = DOS_L.length <= 3 || kok.classList.contains("hepsi");
      tb.onclick = function () { kok.classList.add("hepsi"); tb.hidden = true; };
    }
  }
  function dosyaKapat(id) {
    var art = $("d-" + id); if (!art) return; delete ACIK[id];
    art.querySelector(".t2-dos-ozet").hidden = false; var tam = art.querySelector(".t2-dos-tam"); tam.hidden = true; tam.textContent = "";
    art.classList.remove("acik"); art.querySelector(".t2-dos-ad").setAttribute("aria-expanded", "false");
    esitle();
  }
  function dosyaAc(id, kaydir) {
    var x = DOS[id], art = $("d-" + id); if (!x || !art) return; ACIK[id] = 1;
    var tam = art.querySelector(".t2-dos-tam"), oz = art.querySelector(".t2-dos-ozet");
    var ciz = function () {
      canliCiz(x, tam);
      var kb = el("button", "t2-dos-ac", t("Kapat ↑", "Close ↑")); kb.type = "button"; kb.onclick = function () { dosyaKapat(id); art.scrollIntoView({ block: "nearest" }); };
      tam.appendChild(kb); esitle();
    };
    oz.hidden = true; tam.hidden = false; art.classList.add("acik"); art.querySelector(".t2-dos-ad").setAttribute("aria-expanded", "true");
    ciz();
    if (!x.takip) {
      var gunler = {}; x.dallar.forEach(function (d) { (d.olaylar || []).forEach(function (e) { if (e.g) gunler[e.g] = 1; }); });
      Promise.all(Object.keys(gunler).map(arsivAl)).then(function () { if (ACIK[id]) ciz(); });
    }
    if (kaydir) art.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }
  // geniş ekranda soldaki akan liste sağ sütunla aynı boya uzar
  function esitle() {
    requestAnimationFrame(function () {
      if (!matchMedia("(min-width: 1000px)").matches || !LISTE.length) return;
      var ana = document.querySelector(".t2-ana"), yan = document.querySelector(".t2-yan"), n = 0;
      if (!ana || !yan) return;   // taslak3'te yan sütun yok
      while (GOSTERILEN < LISTE.length && ana.getBoundingClientRect().bottom < yan.getBoundingClientRect().bottom - 40 && n++ < 20) listeDevam();
    });
  }

  var T3 = document.body.classList.contains("t3");   // taslak3: canlı dosya dar sağ sütunda, daha az gelişme görünür
  var GOSTER = T3 ? 1 : 3;
  function canliCiz(x, kok) {
    if (x.takip) return takipCiz(x, kok);
    kok.textContent = "";
    // başlık
    var bas = el("header", "t2-canli-bas");
    bas.appendChild(el("p", "t2-et kirmizi nabiz", t("CANLI DOSYA", "LIVE STORY")));
    bas.appendChild(el("h3", null, dosAd(x)));
    var k = FOTO[x.id];
    if (k) {
      var f = el("figure", "t2-dos-foto"), im = el("img"); im.alt = EN ? k.en : k.tr; im.decoding = "async";
      yerel(im, "data/gorsel/dosya-foto/" + k.dosya, 1200, function () { f.remove(); });
      var kun = String(k.yazar || "").replace(/^(.+?)\s*\1$/, "$1").trim() + (k.lisans ? " · " + k.lisans : "") + " · Wikimedia Commons";
      f.append(im, el("figcaption", null, (EN ? k.en : k.tr) + " [" + kun + "]"));
      bas.appendChild(f);
    }
    var olaylar = [], yayin = 0;
    x.dallar.forEach(function (d) { (d.olaylar || []).forEach(function (e) { olaylar.push({ e: e, dal: d }); yayin += e.k || 0; }); });
    var son = olaylar.map(function (o) { var a = AYRINTI[o.e.a]; return a && a.son && new Date(a.son).toISOString(); }).concat([x.ozet_tarih && new Date(x.ozet_tarih).toISOString()]).filter(Boolean).sort().pop();
    bas.appendChild(el("p", "t2-meta", "Alboroto · " + t("Son güncelleme ", "Updated ") + gunAd(son) + ", " + saat(son) + " · " + olaylar.length + t(" gelişme", " updates")));
    kok.appendChild(bas);

    // zaman çizgisi
    var ol = el("ol", "t2-cizgi");
    var oz = cumleler(EN ? x.ozet_en || x.ozet : x.ozet);
    if (oz.length) {   // sabit özet kartı: "Şu ana kadar neler oldu"
      var li = el("li", "sabit"); zaman(li, x.ozet_tarih);
      var kart = el("div", "t2-kart");
      kart.append(el("span", "t2-ust-et", t("Özet", "Summary")), el("h4", null, t("Şu ana kadar neler oldu", "What has happened so far")));
      var ul = el("ul", "t2-madde"); oz.slice(0, 6).forEach(function (c) { ul.appendChild(el("li", null, c)); });
      kart.append(ul, paylas(dosAd(x), "#d-" + x.id));
      li.appendChild(kart); ol.appendChild(li);
    }
    olaylar.forEach(function (o) { var a = AYRINTI[o.e.a] || {}; o.d = a; o.z = a.son || (o.e.g ? o.e.g + "T00:00:00Z" : ""); });
    olaylar.sort(function (p, q) { return String(q.z).localeCompare(String(p.z)); });
    olaylar.forEach(function (o, i) {
      var e = o.e, d = o.d, li = el("li"); li.id = "g-" + e.a;
      if (i >= GOSTER) li.hidden = true;
      zaman(li, d.son || e.g, !d.son);
      var kart = el("div", "t2-kart");
      kart.appendChild(el("span", "t2-ust-et", EN ? o.dal.ad_en || o.dal.ad : o.dal.ad));
      var h = el("h4"), ha = el("a", null, temiz(EN ? d.baslik_en || e.be || e.b : d.baslik || e.b)); ha.href = e.s ? "h/" + e.s : (d.sayfa || "#");
      h.appendChild(ha); kart.appendChild(h);
      var og = !EN && (d.olgular || []).map(function (x) { return temiz(x.olgu); }).filter(Boolean).slice(0, 4);
      if (og && og.length > 1) { var ul = el("ul", "t2-madde"); og.forEach(function (c) { ul.appendChild(el("li", null, c)); }); kart.appendChild(ul); }
      else if (og && og.length === 1 && og[0] !== temiz(d.baslik)) kart.appendChild(el("p", "t2-govde", og[0]));
      var kb = kaynakBasliklari(d);
      if (kb.length) {
        var ks = el("div", "t2-kaynaklar"); ks.appendChild(el("span", "t2-mini-et", t("Kaynaklar ne yazdı", "What the outlets wrote")));
        kb.forEach(function (x) { var a = dis(el("a")); a.href = x.u || "#"; a.append(yayinAd(x.k, x.u), document.createTextNode(temiz(x.b))); ks.appendChild(a); });
        kart.appendChild(ks);
      }
      if (d.not) kart.appendChild(el("p", "t2-not", temiz(EN ? d.not_en || d.not : d.not)));
      var alt = el("div", "t2-kart-alt"), git = el("a", "t2-ok", t("Haberin tamamı →", "Full story →")); git.href = ha.href;
      alt.append(el("span", "t2-meta", metaSatir(kaynakIds(d), e.k)), git, paylas(ha.textContent, "#d-" + x.id));
      kart.appendChild(alt); li.appendChild(kart); ol.appendChild(li);
    });
    kok.appendChild(ol);
    var gizli = olaylar.length - GOSTER;
    if (gizli > 0) {
      var b = el("button", "t2-daha", t("Önceki güncellemeler (" + gizli + ")", "Earlier updates (" + gizli + ")")); b.type = "button";
      b.onclick = function () { ol.querySelectorAll("li[hidden]").forEach(function (l) { l.hidden = false; }); b.remove(); };
      kok.appendChild(b);
    }
    var tum = el("a", "t2-ok t2-dos-git", t("Dosyanın bütün kollarını gör →", "See every thread of this story →")); tum.href = "d/" + x.id + ".html";
    kok.appendChild(tum);
  }


  // ---- elle izlenen dosya (site/takip.json): olayın örgüsü + doğrulanmış gelişmeler + otomatik derlenen yeni başlıklar
  function dalAdi(x, id) { var d = (x.dallar || []).filter(function (y) { return y.id === id; })[0]; return d ? (EN ? d.ad_en || d.ad : d.ad) : ""; }
  function gunYaz(g) { return g.gun ? (EN ? g.gun_en || g.gun : g.gun) : (g.t.length <= 10 ? gunAd(g.t + "T09:00:00Z") : null); }
  function yeniBasliklar(x) {   // son gelişmeden sonra gelen, dosyanın ifadeleriyle eşleşen başlıklar; saat saat
    var ara = new RegExp(x.ara, "i"), lub = /Lübnan|Leban|لبنان|Beyrut|Beirut|بيروت|Hizbullah|Hezbollah|حزب الله|Bayd|Baid|Beyd|بيدر|Dahr/i;
    var son = x.gelismeler.map(function (g) { return g.t; }).sort().pop(), gor = {};
    x.gelismeler.forEach(function (g) { (g.h || []).forEach(function (h) { gor[h.u] = 1; }); });
    var L = Object.keys(HABER).map(function (i) { return HABER[i]; }).filter(function (h) {
      var m = (h.baslik_tr || "") + " " + (h.baslik_orj || "") + " " + (h.baslik_en || "");
      return h.tarih > son && !gor[h.url] && onde(h.kaynak) && ara.test(m) && lub.test(m);
    }).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
    var gr = {}, sira = [], ayni = {};
    L = L.filter(function (h) { var a = h.kaynak + "|" + temiz(h.baslik_tr || h.baslik_orj).toLocaleLowerCase("tr"); if (ayni[a]) return false; ayni[a] = 1; return true; });
    L.forEach(function (h) {   // üç saatlik dilimler
      var d = new Date(h.tarih); if (isNaN(d)) return;
      var k = Math.floor(d.getTime() / (3 * 36e5)); if (!gr[k]) { gr[k] = []; sira.push(k); } gr[k].push(h);
    });
    return sira.map(function (k) {
      var hs = gr[k], say = {};
      hs.forEach(function (h) { var m = (h.baslik_tr || "") + " " + (h.baslik_orj || ""); for (var i = 0; i < x.dal_ara.length; i++) if (new RegExp(x.dal_ara[i][1], "i").test(m)) { say[x.dal_ara[i][0]] = (say[x.dal_ara[i][0]] || 0) + 1; break; } });
      var dal = Object.keys(say).sort(function (a, b) { return say[b] - say[a]; })[0] || "tepki";
      return { oto: true, t: hs[hs.length - 1].tarih, dal: dal, hs: hs };
    });
  }
  function kaynakSatirlari(kart, hs, ws) {
    if (!(hs && hs.length) && !(ws && ws.length)) return;
    var ks = el("div", "t2-kaynaklar"); ks.appendChild(el("span", "t2-mini-et", t("Kaynaklar ne yazdı", "What the outlets wrote")));
    (hs || []).forEach(function (h) {
      var b = temiz(EN ? h.be || h.baslik_en || h.b : h.b || h.baslik_tr); if (!b) return;
      var a = dis(el("a")); a.href = h.u || h.url;
      a.append(yayinAd(h.k != null ? h.k : h.kaynak, h.u || h.url), document.createTextNode(b));
      var z = h.t || h.tarih; if (z) a.appendChild(el("time", null, " · " + saat(z)));
      ks.appendChild(a);
    });
    if (ws && ws.length) {
      var p = el("p", "t2-ayrica"); p.appendChild(document.createTextNode(t("Ayrıca: ", "Also: ")));
      ws.forEach(function (x, i) { if (i) p.appendChild(document.createTextNode(" · ")); var a = dis(el("a", null, x.ad)); a.href = x.u; p.appendChild(a); });
      ks.appendChild(p);
    }
    kart.appendChild(ks);
  }
  function takipCiz(x, kok) {
    kok.textContent = "";
    var G = x.gelismeler.slice().sort(function (a, b) { return a.t.localeCompare(b.t); });
    var oto = yeniBasliklar(x);
    var bas = el("header", "t2-canli-bas");
    bas.appendChild(el("p", "t2-et" + (canliMi(x) ? " kirmizi nabiz" : ""), canliMi(x) ? t("CANLI DOSYA", "LIVE STORY") : t("SÜREN DOSYA", "ONGOING STORY")));
    bas.appendChild(el("h3", null, EN ? x.ad_en : x.ad));
    bas.appendChild(el("p", "t2-dogrulama", t("Son doğrulanmış güncelleme: ", "Last verified update: ") + once(takipSon(x)) + t(" · Alboroto masası derledi", " · compiled by the Alboroto desk")));
    var sonT = [G[G.length - 1].t].concat(oto.map(function (o) { return o.hs[0].tarih; })).sort().pop();
    bas.appendChild(el("p", "t2-meta", "Alboroto · " + t("Son güncelleme ", "Updated ") + gunAd(sonT) + ", " + saat(sonT) + " · " +
      G.length + t(" doğrulanmış gelişme", " verified updates") + (oto.length ? " · " + oto.length + t(" yeni başlık grubu", " groups of new headlines") : "")));

    // olayın örgüsü: ilk halkadan bugüne
    var or = el("nav", "t2-orgu"); or.setAttribute("aria-label", t("Olayın örgüsü", "How the story unfolded"));
    or.appendChild(el("span", "t2-mini-et", t("Olayın örgüsü", "How it unfolded")));
    var ol0 = el("ol");
    G.forEach(function (g, i) {
      var li = el("li"), a = el("a"); a.href = "#g-" + g.id;
      a.append(el("span", "t2-orgu-no", String(i + 1)), el("time", null, gunYaz(g) || gunAd(g.t)), el("span", "t2-orgu-ad", EN ? g.adim_en : g.adim));
      a.onclick = function (e) { e.preventDefault(); var hed = $("g-" + g.id); if (!hed) return; kok.querySelectorAll(".t2-cizgi>li[hidden]").forEach(function (l) { l.hidden = false; }); var db = kok.querySelector(".t2-daha"); if (db) db.remove(); hed.scrollIntoView({ behavior: "smooth", block: "start" }); hed.classList.add("vurgu"); setTimeout(function () { hed.classList.remove("vurgu"); }, 1600); };
      li.appendChild(a); ol0.appendChild(li);
    });
    or.appendChild(ol0); bas.appendChild(or);

    // haberin haberi: başlıklarda hangi kelime
    var o = x.olcum;
    if (o) {
      var hh = el("div", "t2-hh");
      var m = EN
        ? "Since 30 November, " + o.baslik + " headlines from " + o.kaynaklar.length + " outlets (as of " + gunAd(o.tarih) + ", " + saat(o.tarih) + "). The word “explosives” appears in headlines from " + o.patlayici.length + " outlets; “resistance” in " + o.direnis.length + ": " + o.direnis.join(", ") + ". Hezbollah's own media are not counted."
        : "30 Kasım'dan bu yana " + o.kaynaklar.length + " yayından " + o.baslik + " başlık (" + gunAd(o.tarih) + ", " + saat(o.tarih) + " itibarıyla). “Patlayıcı” kelimesi " + o.patlayici.length + " yayının başlığında geçiyor, “direniş” " + o.direnis.length + " yayının başlığında: " + o.direnis.join(", ") + ". Hizbullah'ın kendi yayın organları sayılmadı.";
      hh.append(el("span", "t2-hh-et", t("Haberin haberi", "The news about the news")), serit(o.kaynaklar), el("span", "t2-hh-m", m));
      bas.appendChild(hh);
    }
    kok.appendChild(bas);

    var ol = el("ol", "t2-cizgi"), oz = cumleler(EN ? x.ozet_en : x.ozet), n = 0;
    if (oz.length) {
      var li = el("li", "sabit"); zaman(li, x.ozet_tarih);
      var kart = el("div", "t2-kart");
      kart.append(el("span", "t2-ust-et", t("Özet", "Summary")), el("h4", null, t("Şu ana kadar neler oldu", "What has happened so far")));
      var ul = el("ul", "t2-madde"); oz.forEach(function (c) { ul.appendChild(el("li", null, c)); });
      kart.append(ul, paylas(EN ? x.ad_en : x.ad, "#d-" + x.id)); li.appendChild(kart); ol.appendChild(li);
    }
    var hepsi = oto.concat(G.slice().reverse());
    hepsi.forEach(function (g) {
      var li = el("li"); if (n++ >= GOSTER) li.hidden = true;
      var kart = el("div", "t2-kart");
      if (g.oto) {
        li.className = "oto"; zaman(li, g.t);
        kart.append(el("span", "t2-ust-et", dalAdi(x, g.dal)), el("h4", null, t("Yeni başlıklar", "New headlines")));
        kaynakSatirlari(kart, g.hs.slice(0, 5));
        var alt = el("div", "t2-kart-alt");
        alt.appendChild(el("span", "t2-meta", g.hs.length + t(" başlık · otomatik derleme, Alboroto henüz düzenlemedi", " headlines · compiled automatically, not yet edited")));
        kart.appendChild(alt);
      } else {
        li.id = "g-" + g.id;
        var gy = g.t.length <= 10 ? gunYaz(g) : null;
        if (gy) { var z = el("p", "t2-zaman"), i = el("i"); i.setAttribute("aria-hidden", "true"); z.append(i, el("time", null, gy)); li.appendChild(z); }
        else zaman(li, g.t);
        kart.append(el("span", "t2-ust-et", dalAdi(x, g.dal)), el("h4", null, EN ? g.be : g.b));
        var ul2 = el("ul", "t2-madde"); (EN ? g.me : g.m).forEach(function (c) { ul2.appendChild(el("li", null, c)); }); kart.appendChild(ul2);
        kaynakSatirlari(kart, g.h, g.w);
        var alt2 = el("div", "t2-kart-alt");
        var ny = (g.h || []).length + (g.w || []).length;
        alt2.append(el("span", "t2-meta", ny + t(" kaynak · Alboroto derledi", " sources · compiled by Alboroto")), paylas(EN ? g.be : g.b, "#d-" + x.id));
        kart.appendChild(alt2);
      }
      li.appendChild(kart); ol.appendChild(li);
    });
    kok.appendChild(ol);
    var gizli = hepsi.length - GOSTER;
    if (gizli > 0) {
      var b = el("button", "t2-daha", t("Önceki gelişmeler (" + gizli + ")", "Earlier updates (" + gizli + ")")); b.type = "button";
      b.onclick = function () { ol.querySelectorAll("li[hidden]").forEach(function (l) { l.hidden = false; }); b.remove(); };
      kok.appendChild(b);
    }
  }

  // ---- yükle
  al("data/logolar.json").then(function (d) { LOGO = d || {}; });
  al("kaynaklar.json").then(function (k) {
    (Array.isArray(k) ? k : (k && k.kaynaklar) || []).forEach(function (x) { K[x.id] = x; });
    Promise.all([al("data/gundem.json"), al("data/dosyalar-site.json"), al("data/gorsel/dosya-foto/kapak.json"), al("data/olaylar.json"), al("site/takip.json"), al("data/dogrulama.json"), al("data/olay-spot.json")]).then(function (r) {
      NOT_ONAY = (r[5] && r[5].not_onay) || {}; SPOT = r[6] || {};
      var g = r[0], D = r[1];
      if (!g && !D) {   // veri okunamadı: boş kutu bırakma
        [["t2Kume1"], ["t2Canli"]].forEach(function (x) { var e = $(x[0]); if (e) { e.textContent = ""; e.appendChild(el("p", "t2-bos", t("Veri şu an okunamadı. Birkaç dakika sonra yeniden deneyin.", "Data could not be loaded. Please try again in a few minutes."))); } });
        return;
      }
      (r[2] || []).forEach(function (x) { FOTO[x.ad] = x; });
      ((g && g.olaylar) || []).forEach(ekle); ((r[3] && r[3].olaylar) || []).forEach(ekle);
      OL = ((g && g.olaylar) || []).filter(function (o) { return kampSay(o.kaynaklar).n >= 2; }).sort(function (a, b) { return puan(b) - puan(a); });
      DOS_L = ((D && D.dosyalar) || []).slice().sort(function (p, q) { return (q.sicak || 0) - (p.sicak || 0) || String(q.son).localeCompare(String(p.son)); });
      DOS_L = (((r[4] && r[4].dosyalar) || []).filter(function (x) { return x.gelismeler && x.gelismeler.length && takipYas(x) < 72; })).concat(DOS_L);
      DOS_L.forEach(function (x) { DOS[x.id] = x; });
      Object.keys((D && D.haber) || {}).forEach(function (h) { FEED_DOS[h] = D.haber[h][0]; });
      kumelerCiz();
      al("data/analizler.json").then(analizCiz);
      var h = (location.hash.match(/^#d-(.+)$/) || [])[1];
      if (!DOS_L.length) { $("dosyalar").remove(); return; }
      ACIK[DOS[h] ? h : DOS_L[0].id] = 1;   // bağlantıdaki ya da en üstteki (en sıcak) dosya açık gelir
      dosyalarCiz();
      if (DOS[h]) $("d-" + h).scrollIntoView({ block: "start" });
      al("data/haberler-ilk.json").then(function (d) {
        var L = ((d && d.haberler) || []).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
        L.forEach(function (x) { HABER[x.id] = x; });
        kumelerCiz(); sonCiz(L); listeKur(L); ulkelerCiz();
        dosyalarCiz();   // takip dosyasının yeni başlıkları artık eşlenebilir
      });
    });
  });
})();
