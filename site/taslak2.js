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
    (ids || []).forEach(function (id) { if (gor[id] || !K[id] || K[id].silahli) return; gor[id] = 1; n++; var a = H.kampAd(K[id]); s[a] = (s[a] || 0) + 1; });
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

  // ---- bölgeler
  var BOLGE = [
    ["Gazze", "Gaza", /Gazze|Han Yunus|Refah|Cebaliye|Deyr el-Belah|Nuseyrat|Beyt Lahiya|Mevasi|Gaza|Khan Yunis|Rafah|Jabalia/i],
    ["Kudüs", "Jerusalem", /Kudüs|Aksa|Jerusalem/i],
    ["Batı Şeria", "West Bank", /Batı Şeria|Cenin|Nablus|Ramallah|El-Halil|Tulkerim|Tubas|yerleşimci|West Bank|Jenin|Hebron|settler/i],
    ["Lübnan", "Lebanon", /Lübnan|Hizbullah|Beyrut|Lebanon|Hezbollah|Beirut/i],
    ["Yemen", "Yemen", /Yemen|Husi|Ensarullah|Hudeyde|Houthi|Hodeidah|Suudi/i],
    ["İran", "Iran", /İran|Tahran|Hürmüz|Devrim Muhafızları|Iran|Tehran|Hormuz/i],
    ["Suriye", "Syria", /Suriye|Şam|Halep|Syria|Damascus|Aleppo/i],
    ["Irak", "Iraq", /Irak|Bağdat|Iraq|Baghdad/i],
    ["İsrail", "Israel", /Netanyahu|Eizenkot|Eisenkot|Knesset|Tel Aviv|İsrail|Israel/i]];
  function bolgeO(o) { return bolgeOf(o.baslik) || bolgeOf(o.yer_ad); }   // önce başlık, sonra olayın yeri (Kudüs başkent olarak geçebilir)
  function bolgeOf(s) { for (var i = 0; i < BOLGE.length; i++) if (BOLGE[i][2].test(s || "")) return BOLGE[i]; return null; }
  var SEKMELER = [["", "Gündem", "Top stories"], ["Gazze", "Gazze", "Gaza"], ["Batı Şeria", "Batı Şeria", "West Bank"], ["Kudüs", "Kudüs", "Jerusalem"],
    ["Lübnan", "Lübnan", "Lebanon"], ["Yemen", "Yemen", "Yemen"], ["İran", "İran", "Iran"], ["İsrail", "İsrail", "Israel"]];
  var secBolge = "";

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
    var nav = $("t2Bolgeler");
    SEKMELER.forEach(function (s) {
      var b = el("button", null, EN ? s[2] : s[1]); b.type = "button"; b.dataset.k = s[0]; b.setAttribute("aria-pressed", String(s[0] === ""));
      b.onclick = function () {
        secBolge = s[0];
        nav.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        $("t2GunBas").textContent = s[0] ? (EN ? s[2] : s[1]).toLocaleUpperCase(EN ? "en" : "tr") : t("GÜNDEM", "TOP STORIES");
        gundemCiz();
        var d2 = s[0] && DOS_L.filter(function (x) { return x.bolge === s[0]; })[0];
        if (d2) dosyaSec(d2.id, false);
      };
      nav.appendChild(b);
    });
  })();

  // ---- manşet ve gündem
  var OL = [], MANSET = null, HABER = {};
  function olayGorsel(o) { return o.gorsel && o.gorsel_atif ? o.gorsel : null; }
  function obas(o) { return temiz(EN ? o.baslik_en || o.baslik : o.baslik); }
  function puan(o) {
    var b = bolgeO(o), n = kampSay(o.kaynaklar).n, yas = (Date.now() - new Date(o.son)) / 36e5;
    return n + (b && ["Gazze", "Batı Şeria", "Kudüs"].indexOf(b[0]) >= 0 ? 5 : 0) + (olayGorsel(o) ? 3 : 0) - Math.min(yas / 4, 10);
  }
  function mansetCiz() {
    var kok = $("t2Manset"); kok.textContent = "";
    var o = MANSET; if (!o) { kok.remove(); return; }
    var b = bolgeO(o);
    if (olayGorsel(o)) {
      var f = el("figure", "t2-gorsel"), im = el("img"); im.alt = ""; im.referrerPolicy = "no-referrer"; im.decoding = "async";
      var kun = el("p", "t2-kunye", t("Fotoğraf: ", "Photo: ") + o.gorsel_atif);
      im.src = vekil(olayGorsel(o), 1200); if (o.odak) im.style.objectPosition = o.odak;
      im.onerror = function () { f.remove(); kun.remove(); if (b) kok.insertBefore(el("span", "t2-ust-et", EN ? b[1] : b[0]), kok.firstChild); };
      f.appendChild(im);
      if (b) f.appendChild(el("span", "t2-yer", (EN ? b[1] : b[0]).toLocaleUpperCase(EN ? "en" : "tr")));
      kok.append(f, kun);
    } else if (b) kok.appendChild(el("span", "t2-ust-et", EN ? b[1] : b[0]));
    var a = el("a", "t2-manset-a"); a.href = o.sayfa || "#";
    a.appendChild(el("h1", null, obas(o)));
    var sp = el("p", "t2-spot"); sp.hidden = true; a.appendChild(sp);
    a.appendChild(el("p", "t2-meta", "Alboroto · " + metaSatir(o.kaynaklar) + " · " + once(o.son)));
    kok.appendChild(a);
    if (o.not) {
      var hh = el("a", "t2-hh"); hh.href = o.sayfa || "#";
      hh.append(el("span", "t2-hh-et", t("Haberin haberi", "The news about the news")), serit(o.kaynaklar), el("span", "t2-hh-m", temiz(EN ? o.not_en || o.not : o.not)),
        el("span", "t2-hh-a", t("Kim nasıl yazdı →", "Who wrote what →")));
      kok.appendChild(hh);
    }
  }
  function mansetSpot() {   // manşetin spotu: olayı yazan Filistin ya da Arap yayınlarının özetinden ilk iki cümle
    var o = MANSET, sp = document.querySelector(".t2-spot"); if (!o || !sp) return;
    var xs = (o.haberler || []).map(function (i) { return HABER[i]; }).filter(function (h) { return h && (EN ? h.ozet_en : h.ozet_tr && !h.ozet_spot) && onde(h.kaynak); });
    var on = function (h) { return ["Filistin", "Arap dünyası"].indexOf(H.kampAd(K[h.kaynak])) >= 0 ? 1 : 0; };
    xs.sort(function (a, b) { return on(b) - on(a); });
    if (!xs[0]) return;
    sp.textContent = cumleler(temiz(EN ? xs[0].ozet_en : xs[0].ozet_tr)).slice(0, 2).join(" "); sp.hidden = false;
  }
  function gundemCiz() {
    var ol = $("t2Gundem"); ol.textContent = "";
    var L = OL.filter(function (o) { return o !== MANSET; });
    if (secBolge) L = OL.filter(function (o) { var b = bolgeO(o); return b && b[0] === secBolge; });
    if (!L.length) { ol.appendChild(el("li", "t2-bos", t("Bu bölgede bugün öne çıkan olay yok.", "No major story from this region today."))); return; }
    L.slice(0, 10).forEach(function (o) {
      var li = el("li", "t2-oge"), a = el("a"); a.href = o.sayfa || "#";
      var m = el("span", "t2-oge-m"), b = bolgeO(o);
      if (b) m.appendChild(el("span", "t2-ust-et", EN ? b[1] : b[0]));
      m.append(el("span", "t2-oge-b", obas(o)), el("span", "t2-meta", metaSatir(o.kaynaklar)));
      a.appendChild(m);
      if (olayGorsel(o)) {
        var f = el("span", "t2-kucuk"), im = el("img"); im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer";
        im.src = vekil(olayGorsel(o), 280); im.onerror = function () { f.remove(); li.classList.add("gorselsiz"); };
        f.append(im, el("small", null, o.gorsel_atif)); a.appendChild(f);
      } else li.classList.add("gorselsiz");
      li.appendChild(a); ol.appendChild(li);
    });
  }

  // ---- gelişmeler: her yayından en son başlık
  var KONU = /filist|gazze|gaza|batı şeria|west bank|kudüs|jerusalem|israil|israel|siyon|zion|hamas|hizbullah|hezbollah|lübnan|leban|suriye|syria|yemen|husi|houthi|iran|irak|iraq|hürmüz|hormuz|kızıldeniz|red sea|unrwa|aksa|cenin|jenin|refah|rafah|suudi|saudi/i;
  function sonCiz(L) {
    var ol = $("t2Son"); ol.textContent = ""; var gor = {}, n = 0;
    L.some(function (h) {
      var bas = temiz(EN ? h.baslik_en : h.baslik_tr);
      if (!bas || !onde(h.kaynak) || gor[h.kaynak] || h.ilgili === false || h.nitelik === "analiz" || !(FEED_DOS[h.id] || KONU.test(bas))) return false;
      gor[h.kaynak] = 1;
      var li = el("li"), a = dis(el("a")); a.href = h.url;
      var s = el("span"); s.append(el("b", null, (K[h.kaynak] || {}).ad + ": "), document.createTextNode(bas));
      a.append(el("time", null, saat(h.tarih)), s); li.appendChild(a); ol.appendChild(li);
      return ++n >= 6;
    });
  }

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

  function dosyaSekmeCiz() {
    var nav = $("t2DosSekme"); nav.textContent = "";
    DOS_L.forEach(function (x) {
      var b = el("button"); b.type = "button"; b.dataset.id = x.id; b.setAttribute("aria-pressed", String(x.id === secDos));
      if (x.sicak || x.takip) b.appendChild(el("i", "t2-sicak")).setAttribute("aria-hidden", "true");
      b.appendChild(document.createTextNode(dosAd(x)));
      b.onclick = function () { dosyaSec(x.id, true); };
      nav.appendChild(b);
    });
  }
  function dosyaSec(id, kaydir) {
    if (!DOS[id]) return; secDos = id;
    $("t2DosSekme").querySelectorAll("button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.id === id));
      if (b.dataset.id === id && b.scrollIntoView) b.parentNode.scrollTo({ left: b.offsetLeft - 16, behavior: "smooth" });
    });
    try { history.replaceState(null, "", "#d-" + id); } catch (e) { /* önizleme */ }
    var x = DOS[id], gunler = {};
    if (!x.takip) x.dallar.forEach(function (d) { (d.olaylar || []).forEach(function (e) { if (e.g) gunler[e.g] = 1; }); });
    canliCiz(x);   // önce eldeki bilgiyle, arşiv gelince ayrıntılı
    Promise.all(Object.keys(gunler).map(arsivAl)).then(function () { if (secDos === id) canliCiz(x); });
    if (kaydir) $("dosyalar").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  var GOSTER = 5;
  function canliCiz(x) {
    if (x.takip) return takipCiz(x);
    var kok = $("t2Canli"); kok.textContent = "";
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
        kb.forEach(function (x) { var a = dis(el("a")); a.href = x.u || "#"; a.append(el("b", null, (K[x.k] || {}).ad + ": "), document.createTextNode(temiz(x.b))); ks.appendChild(a); });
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
      a.append(el("b", null, ((K[h.k != null ? h.k : h.kaynak] || {}).ad || "") + ": "), document.createTextNode(b));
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
  function takipCiz(x) {
    var kok = $("t2Canli"); kok.textContent = "";
    var G = x.gelismeler.slice().sort(function (a, b) { return a.t.localeCompare(b.t); });
    var oto = yeniBasliklar(x);
    var bas = el("header", "t2-canli-bas");
    bas.appendChild(el("p", "t2-et kirmizi nabiz", t("CANLI DOSYA", "LIVE STORY")));
    bas.appendChild(el("h3", null, EN ? x.ad_en : x.ad));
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
      var li = el("li"); if (n++ >= 6) li.hidden = true;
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
    var gizli = hepsi.length - 6;
    if (gizli > 0) {
      var b = el("button", "t2-daha", t("Önceki gelişmeler (" + gizli + ")", "Earlier updates (" + gizli + ")")); b.type = "button";
      b.onclick = function () { ol.querySelectorAll("li[hidden]").forEach(function (l) { l.hidden = false; }); b.remove(); };
      kok.appendChild(b);
    }
  }

  // ---- yükle
  al("kaynaklar.json").then(function (k) {
    (Array.isArray(k) ? k : (k && k.kaynaklar) || []).forEach(function (x) { K[x.id] = x; });
    Promise.all([al("data/gundem.json"), al("data/dosyalar-site.json"), al("data/gorsel/dosya-foto/kapak.json"), al("data/olaylar.json"), al("site/takip.json")]).then(function (r) {
      var g = r[0], D = r[1];
      (r[2] || []).forEach(function (x) { FOTO[x.ad] = x; });
      ((g && g.olaylar) || []).forEach(ekle); ((r[3] && r[3].olaylar) || []).forEach(ekle);
      OL = ((g && g.olaylar) || []).filter(function (o) { return kampSay(o.kaynaklar).n >= 2; }).sort(function (a, b) { return puan(b) - puan(a); });
      MANSET = OL[0] || null; mansetCiz(); gundemCiz();
      DOS_L = ((D && D.dosyalar) || []).slice().sort(function (p, q) { return (q.sicak || 0) - (p.sicak || 0) || String(q.son).localeCompare(String(p.son)); });
      DOS_L = (((r[4] && r[4].dosyalar) || []).filter(function (x) { return x.gelismeler && x.gelismeler.length; })).concat(DOS_L);
      DOS_L.forEach(function (x) { DOS[x.id] = x; });
      Object.keys((D && D.haber) || {}).forEach(function (h) { FEED_DOS[h] = D.haber[h][0]; });
      var h = (location.hash.match(/^#d-(.+)$/) || [])[1];
      secDos = DOS[h] ? h : (DOS_L[0] || {}).id;
      if (!secDos) { $("dosyalar").remove(); return; }
      dosyaSekmeCiz(); dosyaSec(secDos, !!DOS[h]);
      al("data/haberler-ilk.json").then(function (d) {
        var L = ((d && d.haberler) || []).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
        L.forEach(function (x) { HABER[x.id] = x; });
        sonCiz(L); mansetSpot();
        if (DOS[secDos] && DOS[secDos].takip) canliCiz(DOS[secDos]);   // yeni başlıklar artık eşlenebilir
      });
    });
  });
})();
