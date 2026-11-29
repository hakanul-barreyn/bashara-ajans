/* taslak.html: ana sayfa için ilkelerden yeniden kurulmuş taslak.
   İlkeler (kullanıcının geri bildirimlerinden):
   1. Üst kısım (başlık, konu menüsü, son haberler şeridi, gündem kaydırıcısı) olduğu gibi kalır; yeni düzen altında başlar.
   2. Sitenin işi karşılaştırma: olay önce gelir, hemen yanında farklı ülkelerin başlıkları durur. Grafik değil, başlığın kendisi.
   3. Önce ortak konular, sonra ülke ülke. Avrupa ülke ülke bölünür. Türk haber siteleri ("geri") ön planda sayılmaz.
   4. Dosyalar ayrı bir bölüm değil, haberleri toplayan merkezlerdir: her dosya kartında son haberleri durur.
   5. Kalabalık değil, düzen: az ve anlamlı öğe, gruplar arası geniş, grup içi dar aralık, az çizgi. Fazlası sekmede ya da kaydırmada.
   6. Görsellik: fotoğraf (künyeli), yayın logoları; havalı ama anlam taşımayan grafik yok.
   7. Kibar tipografi: Newsreader başlık, Schibsted Grotesk metin; daktilo yazısı, kalın büyük harf etiket, sarımtırak zemin yok.
   8. Mobilde hiçbir şey üst üste binmez; yan yana öğeler yana kaydırılır.
   9. Sitenin kuralları: görselde insan ve şiddet yok, künye zorunlu; yayınlara niyet atfeden etiket yok; "Orta Doğu" yok. */
(function () {
  "use strict";
  // dil, sitenin kendi dil seçicisinden (dil.js → window.DIL) gelir
  var EN = window.DIL === "en";
  var t = function (tr, en) { return EN ? en : tr; };
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function al(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }


  // ---- ülke grupları: "ülke ülke basın" bölümleri ve karşılaştırma kutuları aynı gruplarla
  var GRUPLAR = [
    { id: "filistin", ad: "Filistin basını", en: "Palestinian press", kisa: "Filistin", kisa_en: "Palestine", ulke: ["Filistin"], renk: "#007a3d", yerel: "فلسطين" },
    { id: "israil", ad: "İsrail basını", en: "Israeli press", kisa: "İsrail", kisa_en: "Israel", ulke: ["İsrail"], renk: "#2f5fb3", yerel: "ישראל", lat: 1 },
    { id: "lubnan", ad: "Lübnan basını", en: "Lebanese press", kisa: "Lübnan", kisa_en: "Lebanon", ulke: ["Lübnan"], renk: "#5b8c3a", yerel: "لبنان" },
    { id: "korfez", ad: "Suudi ve Körfez basını", en: "Saudi and Gulf press", kisa: "Suudi-Körfez", kisa_en: "Saudi-Gulf", ulke: ["Suudi Arabistan", "BAE", "Kuveyt", "Bahreyn", "Umman"], renk: "#8a6d1f", yerel: "الخليج" },
    { id: "katar", ad: "Katar basını", en: "Qatari press", kisa: "Katar", kisa_en: "Qatar", ulke: ["Katar"], renk: "#7a1f3d", yerel: "قطر" },
    { id: "misir", ad: "Mısır basını", en: "Egyptian press", kisa: "Mısır", kisa_en: "Egypt", ulke: ["Mısır"], renk: "#a0522d", yerel: "مصر" },
    { id: "mesrik", ad: "Suriye, Irak ve Ürdün basını", en: "Syrian, Iraqi and Jordanian press", kisa: "Suriye-Irak-Ürdün", kisa_en: "Syria-Iraq-Jordan", ulke: ["Suriye", "Irak", "Ürdün"], renk: "#6b7f3a", yerel: "الشام والعراق" },
    { id: "iran", ad: "İran basını", en: "Iranian press", kisa: "İran", kisa_en: "Iran", ulke: ["İran"], renk: "#3f7f6b", yerel: "ایران" },
    { id: "yemen", ad: "Yemen basını", en: "Yemeni press", kisa: "Yemen", kisa_en: "Yemen", ulke: ["Yemen"], renk: "#6a4c93", yerel: "اليمن" },
    { id: "magrip", ad: "Mağrip basını", en: "Maghreb press", kisa: "Mağrip", kisa_en: "Maghreb", ulke: ["Cezayir", "Fas", "Tunus", "Libya"], renk: "#b5651d", yerel: "المغرب العربي" },
    { id: "turkiye", ad: "Türkiye basını", en: "Turkish press", kisa: "Türkiye", kisa_en: "Türkiye", ulke: ["Türkiye"], renk: "#c8102e" },
    { id: "ingiltere", ad: "İngiltere basını", en: "British press", kisa: "İngiltere", kisa_en: "UK", ulke: ["İngiltere"], renk: "#4a5560", yerel: "United Kingdom", lat: 1 },
    { id: "abd", ad: "ABD basını", en: "US press", kisa: "ABD", kisa_en: "US", ulke: ["ABD"], renk: "#2b3a55", yerel: "United States", lat: 1 },
    { id: "ispanya", ad: "İspanya basını", en: "Spanish press", kisa: "İspanya", kisa_en: "Spain", ulke: ["İspanya"], renk: "#b0402a", yerel: "España", lat: 1 },
    { id: "fransa", ad: "Fransa basını", en: "French press", kisa: "Fransa", kisa_en: "France", ulke: ["Fransa"], renk: "#2c4f9e", yerel: "France", lat: 1 },
    { id: "almanya", ad: "Almanya basını", en: "German press", kisa: "Almanya", kisa_en: "Germany", ulke: ["Almanya"], renk: "#3d3d3d", yerel: "Deutschland", lat: 1 },
    { id: "italya", ad: "İtalya basını", en: "Italian press", kisa: "İtalya", kisa_en: "Italy", ulke: ["İtalya"], renk: "#2e7d5b", yerel: "Italia", lat: 1 },
    { id: "avrupa", ad: "Diğer Avrupa basını", en: "Other European press", kisa: "Avrupa", kisa_en: "Europe", ulke: ["Belçika", "Hollanda", "İrlanda", "İsveç", "Norveç", "Danimarka", "Yunanistan", "Portekiz", "İsviçre", "Avusturya", "Polonya"], renk: "#7d8790" },
    { id: "rusya", ad: "Rusya basını", en: "Russian press", kisa: "Rusya", kisa_en: "Russia", ulke: ["Rusya"], renk: "#6b3a3a", yerel: "Россия", lat: 1 },
    { id: "asya", ad: "Asya basını", en: "Asian press", kisa: "Asya", kisa_en: "Asia", ulke: ["Çin", "Hindistan", "Malezya", "Endonezya", "Pakistan", "Japonya", "Bangladeş"], renk: "#8a5a2b" },
    { id: "diger", ad: "Afrika ve Latin Amerika basını", en: "African and Latin American press", kisa: "Diğer", kisa_en: "Other", ulke: [], renk: "#9aa1a6" }];
  var G_ULKE = {}; GRUPLAR.forEach(function (g) { g.ulke.forEach(function (u) { G_ULKE[u] = g; }); });
  function grupOf(k) { return (k && G_ULKE[k.ulke]) || GRUPLAR[GRUPLAR.length - 1]; }
  function gAd(g) { return EN ? g.en : g.ad; }
  function gKisa(g) { return EN ? g.kisa_en : g.kisa; }

  var K = {};
  function onde(id) { var k = K[id]; return k && !k.geri && !k.silahli && !k.dusunce; }   // ön planda sayılan yayın
  function gruplar(ids) {   // olayı yazan ön plan yayınlarının ülke grupları, en çok yayınla
    var s = {}, n = 0;
    (ids || []).forEach(function (id) { if (!onde(id)) return; n++; var g = grupOf(K[id]); s[g.id] = (s[g.id] || 0) + 1; });
    var L = GRUPLAR.filter(function (g) { return s[g.id]; }).sort(function (a, b) { return s[b.id] - s[a.id]; });
    return { L: L, n: n };
  }
  function kimSatir(ids) {
    var g = gruplar(ids);
    if (!g.n) return "";
    var adlar = g.L.slice(0, 5).map(gKisa).join(" · ") + (g.L.length > 5 ? " +" + (g.L.length - 5) : "");
    return adlar + " · " + g.n + t(" yayın", " outlets");
  }

  var EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{203C}\u{2049}\u{200D}]/gu;
  var SONDK = /^\s*(son dakika|breaking|urgent|acil|عاجل)\s*[|:\-–]\s*/i;
  function temiz(s) { return String(s || "").replace(EMOJI, "").replace(/\s{2,}/g, " ").trim(); }
  function sonDakikaMi(s) { return SONDK.test(temiz(s)); }
  function baslik(h) { var b = EN ? (h.baslik_en || h.baslik_orj || h.baslik_tr) : (h.baslik_tr || h.baslik_orj); return temiz(b).replace(SONDK, ""); }
  function ozet(h) { return temiz(EN ? h.ozet_en : h.ozet_tr); }
  function obas(o) { return temiz(EN ? o.baslik_en || o.baslik : o.baslik); }
  function saat(s) {
    var d = new Date(s); if (isNaN(d)) return "";
    var x = new Date(d.getTime() + 3 * 36e5), h = ("0" + x.getUTCHours()).slice(-2), m = ("0" + x.getUTCMinutes()).slice(-2);
    return EN ? h + ":" + m : h + "." + m;
  }
  function once(s) {
    var dk = Math.round((Date.now() - new Date(s)) / 6e4);
    if (isNaN(dk)) return "";
    if (dk < 60) return Math.max(dk, 1) + t(" dk önce", " min ago");
    if (dk < 1440) return Math.round(dk / 60) + t(" sa önce", " h ago");
    var g = Math.round(dk / 1440); return g === 1 ? t("dün", "yesterday") : g + t(" gün önce", " d ago");
  }
  function vekil(u, w) { return "https://wsrv.nl/?url=" + encodeURIComponent(u) + "&w=" + w + "&we&output=webp&q=78"; }
  function dis(a) { a.target = "_blank"; a.rel = "noopener"; return a; }
  function link(href, cls) { var a = el("a", cls); a.href = href || "#"; if (/^https?:/.test(a.getAttribute("href"))) dis(a); return a; }
  function resim(u, w, cls) {   // denetimden geçmiş görsel; yüklenmezse kutusuyla birlikte kalkar
    var f = el("div", cls || "kucuk-gorsel"), im = el("img"); im.src = vekil(u, w); im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer";
    im.onerror = function () { var li = f.closest("li"); if (li) li.classList.add("y-gorselsiz"); f.remove(); };
    f.appendChild(im); return f;
  }
  function olayGorsel(o) { return o.gorsel && o.gorsel_atif ? o.gorsel : null; }   // gündem görseli: denetim (gorsel_denetim.py) onayıyla
  function haberGorsel(h) { var k = K[h.kaynak]; return h.gorsel && h.gorsel_ok === true && !(k && k.gorsel_yok) ? h.gorsel : null; }
  var BOLGE = [
    ["Gazze", "Gaza", /Gazze|Han Yunus|Refah|Cebaliye|Deyr el-Belah|Nuseyrat|Beyt Lahiya|Gaza|Khan Yunis|Rafah|Jabalia/i],
    ["Kudüs", "Jerusalem", /Kudüs|Aksa|Jerusalem/i],
    ["Batı Şeria", "West Bank", /Batı Şeria|Cenin|Nablus|Ramallah|El-Halil|Tulkerim|Tubas|yerleşimci|West Bank|Jenin|Hebron|settler/i],
    ["Lübnan", "Lebanon", /Lübnan|Hizbullah|Beyrut|Lebanon|Hezbollah|Beirut/i],
    ["Yemen", "Yemen", /Yemen|Husi|Ensarullah|Hudeyde|Houthi|Hodeidah/i],
    ["İran", "Iran", /İran|Tahran|Hürmüz|Devrim Muhafızları|Iran|Tehran|Hormuz/i],
    ["Suriye", "Syria", /Suriye|Şam|Halep|Syria|Damascus|Aleppo/i],
    ["Irak", "Iraq", /Irak|Bağdat|Iraq|Baghdad|Kürdistan|Kurdistan/i],
    ["İsrail", "Israel", /Netanyahu|Eizenkot|Knesset|Tel Aviv|İsrail|Israel/i]];
  function bolgeBul(s) { for (var i = 0; i < BOLGE.length; i++) if (BOLGE[i][2].test(s || "")) return EN ? BOLGE[i][1] : BOLGE[i][0]; return null; }

  // ---- dosyalar
  var DOS = {}, DOS_L = [], HD = {}, FEED_DOS = {};
  function dosyaKur(D) {
    DOS_L = (D && D.dosyalar || []).slice().sort(function (p, q) { return String(q.son).localeCompare(String(p.son)) || (q.sicak || 0) - (p.sicak || 0); });
    DOS_L.forEach(function (x) { DOS[x.id] = x; });
    HD = (D && D.haber) || {};
    Object.keys(HD).forEach(function (h) { FEED_DOS[h] = HD[h][0]; });
  }
  function dosyaOf(o) {
    var say = {};
    (o.haberler || []).forEach(function (h) { var y = HD[h]; if (y) say[y[0]] = (say[y[0]] || 0) + 1; });
    var en = null; Object.keys(say).forEach(function (k) { if (!en || say[k] > say[en]) en = k; });
    return en ? DOS[en] : null;
  }
  function dosyaAd(x) { return EN ? x.ad_en || x.ad : x.ad; }
  var FOTO = {};   // dosya kimliği → Commons fotoğrafı (data/gorsel/dosya-foto/kapak.json)
  function kunye(k) { return String(k.yazar || "").replace(/(.+)\1/, "$1").trim() + (k.lisans ? " · " + k.lisans : "") + " · Wikimedia Commons"; }
  // kendi sunucumuzdaki büyük fotoğraflar: yayında wsrv.nl ile küçültülür, olmazsa özgün dosya
  function yerel(im, yol, w, hata) {
    var ozgun = new URL(yol, location.href).href;
    im.src = location.protocol === "https:" ? vekil(ozgun, w) : ozgun;
    im.onerror = function () { if (im.src !== ozgun) im.src = ozgun; else hata(); };
  }
  function dosyaFoto(x, w) {
    var k = x && FOTO[x.id]; if (!k) return null;
    var f = el("div", "kucuk-gorsel"), im = el("img"); im.alt = EN ? k.en : k.tr; im.loading = "lazy"; im.decoding = "async";
    yerel(im, "data/gorsel/dosya-foto/" + k.dosya, w || 720, function () { f.remove(); });
    f.append(im, el("span", "y-kredi", (EN ? k.en : k.tr) + " · " + kunye(k)));
    return f;
  }
  function etiketOf(o) {   // olayın üst etiketi: dosyası varsa dosya adı (bağlantılı), yoksa bölge
    if (o._d) { var a = el("a", "y-etiket", dosyaAd(o._d)); a.href = "d/" + o._d.id + ".html"; return a; }
    return el("span", "y-etiket", bolgeBul(o.baslik + " " + (o.not || "")) || t("Bölge", "Region"));
  }

  var TUM = [], tamYuklendi = false;
  function uygun(h) { var k = K[h.kaynak]; return h.ilgili !== false && !(k && k.silahli) && (h.baslik_tr || h.baslik_orj); }
  // ülke bölümleri konuyla ilgili haberleri gösterir (bölge yayınlarının iç haberleri, spor, magazin dışarıda)
  var KONU = /filist|gazze|gaza|batı şeria|west bank|kudüs|jerusalem|israil|israel|siyon|zion|hamas|hizbullah|hezbollah|lübnan|leban|suriye|syria|yemen|husi|houthi|ensarullah|iran|irak|iraq|hürmüz|hormuz|kızıldeniz|red sea|unrwa|işgal|occupation|yerleşimci|settler|netanyahu|ateşkes|ceasefire|soykırım|genocide|mülteci|refugee|فلسطين|غزة|إسرائيل|اسرائيل|الاحتلال|الضفة|القدس|حماس|حزب الله|لبنان|سوري|اليمن|إيران|ايران|العراق|ישראל|עזה|פלסטינ|חמאס/i;
  function konuMu(h) { return !!FEED_DOS[h.id] || KONU.test(baslik(h) + " " + (h.baslik_orj || "")); }
  // ---- yayın logosu: kaynağın kendi logosu (data/logolar.json) ya da DuckDuckGo simgesi, ikisi de wsrv.nl üzerinden;
  // İsrail merkezli yayınlarda kaynağın sunucusuna hiç doğrudan gidilmez. Logo yoksa baş harfli rozet.
  var LOGO = {};
  function harf(ad) { var p = String(ad || "?").replace(/^(the|al|el)[\s-]+/i, "").split(/[\s-]+/).filter(Boolean); return ((p[0] || "?")[0] + (p[1] ? p[1][0] : "")).toLocaleUpperCase("tr"); }
  function logo(id, px) {
    var k = K[id] || {}, s = el("span", "lg"); s.style.setProperty("--lg", (px || 20) + "px"); s.style.setProperty("--renk", grupOf(k).renk); s.title = k.ad || "";
    s.appendChild(el("i", null, harf(k.ad)));
    var host = ""; try { host = new URL(k.url).hostname; } catch (e) {}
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
  function kaynakSatir(h) {
    var s = el("span", "uk-kaynak"); s.append(logo(h.kaynak, 18), el("b", null, (K[h.kaynak] || {}).ad || ""), el("time", null, saat(h.tarih)));
    return s;
  }

  // ---- ortak: başlık parçaları
  function gNokta(g) { var i = el("i", "tk-nokta"); i.style.background = g.renk; return i; }
  function baslikKart(x) {   // bir yayının başlığı: logo, yayın, ülke, başlık
    var k = K[x.k] || {}, g = grupOf(k), a = link(x.u, "tk-bk"); a.style.setProperty("--renk", g.renk);
    var ust = el("span", "tk-bk-ust"); ust.append(logo(x.k, 22), el("b", null, k.ad || ""), el("span", "tk-bk-ulke", gKisa(g)));
    a.append(ust, el("span", "tk-bk-metin", temiz(EN ? x.be || x.b : x.b)));
    return a;
  }
  var KULLANILAN = {};   // aynı dosya fotoğrafı sayfada iki kez çıkmasın
  function olayResmi(o, w) {   // olay görseli (denetimli, künyeli); yoksa dosya fotoğrafı
    var f = el("figure", "tk-resim"), im = el("img"), cap = el("figcaption"); im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer";
    var dosyaya = function () {
      var k = o._yedek; if (!k) { f.remove(); return; }
      im.alt = EN ? k.en : k.tr; cap.textContent = t("Dosya fotoğrafı · ", "File photo · ") + kunye(k);
      yerel(im, "data/gorsel/dosya-foto/" + k.dosya, w, function () { f.remove(); });
    };
    if (olayGorsel(o)) { im.src = vekil(olayGorsel(o), w); cap.textContent = o.gorsel_atif || ""; im.onerror = dosyaya; } else dosyaya();
    f.append(im, cap); return f;
  }

  // ---- 1. bugünün olayları: olay + farklı ülkelerin başlıkları yan yana
  var OL = [];
  function olaylarCiz(g) {
    OL = (g && g.olaylar || []).filter(function (o) { return gruplar(o.kaynaklar).n >= 2; });
    OL.forEach(function (o) {
      o._d = dosyaOf(o); var gg = gruplar(o.kaynaklar); o._g = gg.L.length; o._n = gg.n;
      if (o._d) (o.haberler || []).forEach(function (h) { FEED_DOS[h] = o._d.id; });
      o._konu = !!o._d || !!bolgeBul(o.baslik + " " + (o.not || ""));
      var yas = (Date.now() - new Date(o.son)) / 36e5;
      o._p = o._g * 5 + Math.min(o._n, 12) + (o._konu ? 8 : 0) + (olayGorsel(o) ? 2 : 0) - Math.min(yas / 6, 8);
    });
    var sira = OL.filter(function (o) { return o._konu; }).sort(function (a, b) { return b._p - a._p; });
    var kap = $("tkOlaylar"); kap.textContent = "";
    var grupSay = function (o) { var g = {}; (o.basliklar || []).forEach(function (x) { if (onde(x.k)) g[grupOf(K[x.k]).id] = 1; }); return Object.keys(g).length; };
    var bas = sira.filter(function (o) { return grupSay(o) >= 3; }).slice(0, 3);
    // iki ülkeli olaylar ancak takipteki bir dosyaya bağlıysa boşluğu doldurur
    if (bas.length < 3) bas = bas.concat(sira.filter(function (o) { return bas.indexOf(o) < 0 && grupSay(o) === 2 && o._d; }).slice(0, 3 - bas.length));
    // yedek fotoğraf sırayla dağıtılır: ilk olay önce alır, aynı dosya fotoğrafı ikinci kez kullanılmaz
    // dosya fotoğrafı yalnızca olayın metni de dosyanın bölgesini anıyorsa kullanılır (ör. Batum'daki bir maça Gazze yıkımı konmaz)
    bas.forEach(function (o) {
      var k = o._d && FOTO[o._d.id], b = bolgeBul(o.baslik + " " + (o.not || "")), db = o._d && (EN ? o._d.bolge_en || o._d.bolge : o._d.bolge);
      if (k && b && db && b === db && !KULLANILAN[k.dosya]) { KULLANILAN[k.dosya] = 1; o._yedek = k; }
    });
    bas.forEach(function (o, i) {
      var s = el("article", "tk-olay" + (i ? "" : " ilk"));
      // üstte fotoğraf ve metin yan yana; başlık kartları altta, tam genişlikte (sütunlar arasında boşluk kalmasın)
      var ust = el("div", "tk-olay-ust"), sol = el("div", "tk-olay-sol");
      ust.append(olayResmi(o, i ? 640 : 900), sol);
      sol.appendChild(etiketOf(o));
      var h = el("h3"), a = el("a", null, obas(o)); a.href = o.sayfa || "#"; h.appendChild(a); sol.appendChild(h);
      var not = EN ? o.not_en : o.not; if (not && !i) sol.appendChild(el("p", "tk-not", not));
      var gg = gruplar(o.kaynaklar), noktalar = el("span", "tk-meta");
      gg.L.slice(0, 8).forEach(function (g) { noktalar.appendChild(gNokta(g)); });
      noktalar.appendChild(document.createTextNode(gg.L.length + t(" ülke · ", " countries · ") + gg.n + t(" yayın · ", " outlets · ") + once(o.son)));
      sol.appendChild(noktalar);
      // sağ: her ülke grubundan bir başlık
      var sag = el("div", "tk-olay-sag"), gor = {}, n = 0;
      sag.appendChild(el("span", "tk-kucuk-baslik", t("Kim nasıl yazdı", "Who wrote what")));
      var iz = el("div", "tk-bk-izgara");
      (o.basliklar || []).forEach(function (x) {
        if (!onde(x.k) || n >= 4) return; var gid = grupOf(K[x.k]).id; if (gor[gid]) return; gor[gid] = 1; n++;
        iz.appendChild(baslikKart(x));
      });
      sag.appendChild(iz);
      var tum = el("a", "tk-ok", t("Bütün başlıklar ve karşılaştırma →", "All headlines and comparison →")); tum.href = o.sayfa || "#"; sag.appendChild(tum);
      iz.style.setProperty("--n", Math.max(n, 2)); s.append(ust, sag); kap.appendChild(s);
    });
    // diğer olaylar: kısa liste
    var dl = $("tkDiger"); dl.textContent = "";
    sira.filter(function (o) { return bas.indexOf(o) < 0; }).slice(0, 6).forEach(function (o) {
      var li = el("li"), a = el("a"); a.href = o.sayfa || "#";
      var gg = gruplar(o.kaynaklar), m = el("span", "tk-meta");
      gg.L.slice(0, 6).forEach(function (g) { m.appendChild(gNokta(g)); });
      m.appendChild(document.createTextNode(gg.L.length + t(" ülke · ", " countries · ") + gg.n + t(" yayın", " outlets")));
      a.append(el("b", null, obas(o)), m); li.appendChild(a); dl.appendChild(li);
    });
    $("tkDigerK").hidden = !dl.children.length;
  }

  // ---- 2. takipteki dosyalar: her kartta dosyanın son haberleri
  function dosyalarCiz() {
    var kap = $("tkDosyalar"); kap.textContent = "";
    DOS_L.slice(0, 8).forEach(function (x) {
      var k = el("article", "tk-dosya");
      var ust = el("a", "tk-dosya-ust"); ust.href = "d/" + x.id + ".html";
      var df = dosyaFoto(x, 640); if (df) ust.appendChild(df);
      ust.append(el("span", "y-etiket", (EN ? x.bolge_en || x.bolge : x.bolge) || t("Dosya", "File")), el("h3", null, dosyaAd(x)));
      k.appendChild(ust);
      var son = TUM.filter(function (h) { return FEED_DOS[h.id] === x.id && onde(h.kaynak); }), gor = {}, ol = el("ol", "tk-dosya-son");
      son.filter(function (h) { if (gor[h.kaynak]) return false; gor[h.kaynak] = 1; return true; }).slice(0, 3).forEach(function (h) {
        var li = el("li"), a = link(h.url); a.append(kaynakSatir(h), el("span", "tk-dosya-b", baslik(h))); li.appendChild(a); ol.appendChild(li);
      });
      if (!ol.children.length) { var sb = EN ? x.son_be || x.son_b : x.son_b; if (sb) ol.appendChild(el("li", "tk-dosya-b", sb)); }
      k.appendChild(ol);
      var alt = el("a", "tk-dosya-alt", (x.olay || 0) + t(" olay · son ", " events · latest ") + once(x.son + "T12:00:00Z") + t(" · Dosyayı aç →", " · Open file →")); alt.href = "d/" + x.id + ".html";
      k.appendChild(alt);
      kap.appendChild(k);
    });
  }

  // ---- 3. ülke ülke basın: sekmeler, her seferinde bir ülke
  var KOVA = {}, SEKME = null;
  function ulkeKur() {
    KOVA = {};
    TUM.forEach(function (h) { if (!onde(h.kaynak) || h.nitelik === "analiz" || !konuMu(h)) return; var g = grupOf(K[h.kaynak]); (KOVA[g.id] = KOVA[g.id] || []).push(h); });
    var ser = $("tkSekmeler"); ser.textContent = "";
    var var_ = GRUPLAR.filter(function (g) { return (KOVA[g.id] || []).length >= 2; });
    if (!SEKME || !KOVA[SEKME]) SEKME = var_.length ? var_[0].id : null;
    var_.forEach(function (g) {
      var b = el("button", "tk-sekme"); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(g.id === SEKME));
      b.append(gNokta(g), document.createTextNode(gKisa(g)), el("small", null, String(KOVA[g.id].length)));
      b.onclick = function () { SEKME = g.id; ser.querySelectorAll("button").forEach(function (y) { y.setAttribute("aria-selected", String(y === b)); }); panelCiz(); };
      ser.appendChild(b);
    });
    panelCiz();
  }
  function panelCiz() {
    var p = $("tkPanel"); p.textContent = ""; if (!SEKME) return;
    var g = GRUPLAR.filter(function (x) { return x.id === SEKME; })[0], L = KOVA[SEKME] || [];
    p.style.setProperty("--renk", g.renk);
    var cevrili = function (h) { return EN ? !!h.baslik_en : !!h.baslik_tr; }, gor = {}, yay = {}, sec = [], say = {};
    L.forEach(function (h) { say[h.kaynak] = (say[h.kaynak] || 0) + 1; });
    L.filter(cevrili).concat(L.filter(function (h) { return !cevrili(h); })).forEach(function (h) {
      var b = baslik(h), an = b.slice(0, 40).toLocaleLowerCase("tr");
      if (!b || gor[an] || (yay[h.kaynak] || 0) >= 2) return; gor[an] = 1; yay[h.kaynak] = (yay[h.kaynak] || 0) + 1; sec.push(h);
    });
    var bas = el("div", "tk-panel-bas"), ad = el("div");
    ad.appendChild(el("h3", null, gAd(g)));
    if (g.yerel) { var y = el("span", "tk-yerel" + (g.lat ? " lat" : ""), g.yerel); if (!g.lat) { y.lang = "ar"; y.dir = "rtl"; } ad.appendChild(y); }
    var yayinlar = Object.keys(say).sort(function (a, b) { return say[b] - say[a]; });
    var lg = el("div", "tk-yayinlar");
    yayinlar.slice(0, 8).forEach(function (id) { var s = el("span", "tk-yayin"); s.append(logo(id, 22), el("span", null, (K[id] || {}).ad || "")); lg.appendChild(s); });
    if (yayinlar.length > 8) lg.appendChild(el("span", "tk-fazla", "+" + (yayinlar.length - 8)));
    bas.append(ad, lg); p.appendChild(bas);
    var ic = el("div", "tk-panel-ic");
    var ilkG = sec.slice(0, 8).filter(haberGorsel)[0], ilk = ilkG || sec[0];
    var a = link(ilk.url, "tk-panel-ilk");
    if (ilkG) a.appendChild(resim(haberGorsel(ilkG), 760, "tk-panel-gorsel"));
    a.append(kaynakSatir(ilk), el("b", "tk-panel-b", baslik(ilk)));
    var oz = ozet(ilk); if (oz) a.appendChild(el("p", null, oz));
    var ol = el("ol", "tk-panel-liste");
    sec.filter(function (h) { return h !== ilk; }).slice(0, 6).forEach(function (h) {
      var li = el("li"), a2 = link(h.url); a2.append(kaynakSatir(h), el("span", null, baslik(h))); li.appendChild(a2); ol.appendChild(li);
    });
    ic.append(a, ol); p.appendChild(ic);
  }

  // ---- 4. analiz
  function analizCiz(d) {
    var kap = $("tkAnaliz"); kap.textContent = "";
    var sinir = Date.now() - 4 * 864e5, gor = {}, L = (d && d.analizler || []).filter(function (a) { return ozet(a) && new Date(a.tarih) > sinir; });
    L.sort(function (a, b) { return (b.dusunce ? 1 : 0) - (a.dusunce ? 1 : 0) || String(b.tarih).localeCompare(String(a.tarih)); });
    L.filter(function (a) { if (gor[a.kaynak] || (K[a.kaynak] || {}).geri) return false; gor[a.kaynak] = 1; return true; }).slice(0, 3).forEach(function (a) {
      var k = link(a.url, "tk-analiz-kart"), ust = el("span", "tk-bk-ust");
      ust.append(logo(a.kaynak, 22), el("b", null, a.kurum), el("span", "tk-bk-ulke", a.dusunce ? t("düşünce kuruluşu", "think tank") : t("analiz", "analysis")));
      k.append(ust, el("h3", null, baslik(a)), el("p", null, ozet(a)), el("span", "tk-meta", once(a.tarih)));
      kap.appendChild(k);
    });
    if (!kap.children.length) $("tkArka").hidden = true;
  }

  // ---- 5. son gelenler
  function sonCiz() {
    var ol = $("tkSon"); ol.textContent = ""; var gor = {}, n = 0;
    TUM.some(function (h) {
      if (!onde(h.kaynak) || h.nitelik === "analiz" || gor[h.kaynak] || !konuMu(h) || !(EN ? h.baslik_en : h.baslik_tr)) return false;
      gor[h.kaynak] = 1; var li = el("li"), a = link(h.url);
      a.append(kaynakSatir(h), el("span", null, baslik(h))); li.appendChild(a); ol.appendChild(li);
      return ++n >= 10;
    });
  }

  // ---- hekim ve tarihçe
  (function () {
    var gun = Math.floor((Date.now() - Date.UTC(2024, 11, 27)) / 864e5);
    $("tkHekimGun").textContent = gun.toLocaleString(EN ? "en-GB" : "tr-TR");
  })();
  al("data/gorsel/kapak/kapak.json").then(function (L) {
    var k = (L || []).filter(function (x) { return x.ad === "hayfa-1948"; })[0] || (L || [])[0], f = $("tkTarihceFoto");
    if (!k) { f.remove(); return; }
    var im = el("img"); im.alt = EN ? k.en : k.tr; im.loading = "lazy";
    yerel(im, "data/gorsel/kapak/" + k.dosya, 900, function () { f.remove(); });
    f.append(im, el("figcaption", null, (EN ? k.en : k.tr) + " · " + kunye(k)));
  });

  // ---- dil
  document.querySelectorAll(".tk [data-tr]").forEach(function (e) { e.textContent = EN ? e.dataset.en : e.dataset.tr; });

  // ---- yükle
  var tamSoz = null;
  function tamYukle() {
    if (!tamSoz) tamSoz = al("data/haberler-akis.json").then(function (d) {
      tamYuklendi = true;
      if (d && d.haberler) { var v = {}; TUM.forEach(function (h) { v[h.id] = 1; }); TUM = TUM.concat(d.haberler.filter(function (h) { return !v[h.id] && uygun(h); })); TUM.sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); }); }
    });
    return tamSoz;
  }
  var hazir = { veri: false, haber: false };
  function ciz() { if (hazir.veri && hazir.haber) { dosyalarCiz(); ulkeKur(); sonCiz(); } }
  al("data/logolar.json").then(function (d) { LOGO = d || {}; });
  al("kaynaklar.json").then(function (k) {
    (Array.isArray(k) ? k : (k && k.kaynaklar) || []).forEach(function (x) { K[x.id] = x; });
    Promise.all([al("data/gundem.json"), al("data/dosyalar-site.json"), al("data/gorsel/dosya-foto/kapak.json")]).then(function (r) {
      (r[2] || []).forEach(function (x) { FOTO[x.ad] = x; });
      dosyaKur(r[1]); olaylarCiz(r[0]); hazir.veri = true; ciz();
    });
    al("data/haberler-ilk.json").then(function (d) {
      TUM = (d && d.haberler || []).filter(uygun).sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)); });
      hazir.haber = true; ciz();
      setTimeout(function () { tamYukle().then(ciz); }, 1200);
    });
    al("data/analizler.json").then(analizCiz);
  });
})();
