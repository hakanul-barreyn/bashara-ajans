// Sayfa kodu: haber akışı tek sütunda; bölge haritası akışın içinde (6. haberden sonra) ayrı bir bölüm.
// Bir kartın üzerine gelince arkadaki haritada o haberin şehri parlar. Veri 5 dakikada bir yenilenir.
(function () {
  "use strict";
  const BOLGELER = ["Filistin", "Meşrik", "Körfez", "Mısır", "İran", "Yemen", "Mağrip", "Anadolu-Türkiye", "İsrail", "İsrail’de muhalif basın", "ABD", "İngiltere", "İspanya", "İtalya", "Almanya", "Fransa", "Asya ve diğer"];
  const TUR = { resmi: "devlet", grup: "bağlı", bagimsiz: "bağımsız", koop: "kooperatif", ozel: "özel", izle: "özel" };
  // Kartlarda yalnızca okura bir şey söyleyen sahiplik bilgisi gösterilir; ayrıntısı Kaynaklar sayfasında
  const ROZETLI = { resmi: "devlet", grup: "bağlı" };
  // rozet: okurun anlayacağı açıklama ("Hizbullah’ın yayın organı", "İran devletinin yayını")
  const rozetMetni = (k) => k.bagli ? k.bagli : k.tur === "resmi" ? (window.DIL === "en" ? "state media" : (k.ulke ? k.ulke + " devletinin yayını" : "devlet yayını")) : ROZETLI[k.tur];
  const DIL = { ar: "Arapça", en: "İngilizce", fr: "Fransızca", tr: "Türkçe", he: "İbranice", es: "İspanyolca", ca: "Katalanca", it: "İtalyanca", de: "Almanca" };
  const DUNYA = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json";
  const SAYFA = 30;
  const BAYRAK = '<svg viewBox="0 0 22 16" class="bayrak" role="img" aria-label="İsrail merkezli yayın"><title>İsrail merkezli yayın</title><rect x=".25" y=".25" width="21.5" height="15.5" rx="1.5" fill="#fff" stroke="#c9d1cc" stroke-width=".5"/><rect y="2" width="22" height="2.2" fill="#0038b8"/><rect y="11.8" width="22" height="2.2" fill="#0038b8"/><path d="M11 5.1l2.7 4.6H8.3zM11 10.9 8.3 6.3h5.4z" fill="none" stroke="#0038b8" stroke-width=".8"/></svg>';
  // Dil: içerik alanları seçilen dilden okunur; arayüz metinlerini site/dil.js çevirir
  const DL = window.DIL || "tr", YR = window.YEREL || "tr-TR";
  const BT = (h) => (DL === "tr" ? h.baslik_tr : h["baslik_" + DL]);
  const OZ = (h) => (DL === "tr" ? h.ozet_tr : h["ozet_" + DL]);
  // Türkçe yayınlarda özet yerine yayının kendi spotu (ilk paragrafı) olabilir: tırnak içinde, yayının sözü olarak gösterilir
  const OZP = (h, sinif) => (h.ozet_spot && DL === "tr" ? el("p", ((sinif || "") + " oz-spot").trim(), "“" + OZ(h) + "”") : el("p", sinif || null, OZ(h)));
  const OZY = (xs) => xs.map((h) => !h.ozet_spot && OZ(h)).find(Boolean);   // olay özeti yalnızca masanın özetinden (gündemdeki spotlu haberleri yapay zekâ yeniden özetler)
  const OB = (o) => (DL !== "tr" && o["baslik_" + DL]) || o.baslik;
  const ON = (o) => (DL !== "tr" && o["not_" + DL]) || o.not;
  const OY = (o, id) => (DL !== "tr" && (o["yorumlar_" + DL] || {})[id]) || (o.yorumlar || {})[id];
  const MARKA_AD = (window.MARKA && window.MARKA.ad) || "Alboroto";
  const BAYRAK_AE = '<svg viewBox="0 0 22 16" class="bayrak" role="img" aria-label="BAE yayını"><title>BAE yayını</title><rect width="22" height="16" rx="1.5" fill="#fff"/><path d="M6 0h14.5A1.5 1.5 0 0 1 22 1.5v3.8H6z" fill="#00732f"/><path d="M6 10.7h16v3.8a1.5 1.5 0 0 1-1.5 1.5H6z" fill="#000"/><path d="M1.5 0H6v16H1.5A1.5 1.5 0 0 1 0 14.5v-13A1.5 1.5 0 0 1 1.5 0z" fill="#c8102e"/><rect x=".25" y=".25" width="21.5" height="15.5" rx="1.5" fill="none" stroke="#c9d1cc" stroke-width=".5"/></svg>';
  // Birleşik Krallık: Londra'dan yayın yapan ve adı başka bir ülkeyi anan kurumlar için (Iran International gibi)
  const BAYRAK_GB = '<svg viewBox="0 0 22 16" class="bayrak" role="img" aria-label="Londra merkezli yayın"><title>Londra merkezli yayın (Birleşik Krallık)</title><rect width="22" height="16" rx="1.5" fill="#012169"/><path d="M0 0l22 16M22 0L0 16" stroke="#fff" stroke-width="3.2"/><path d="M0 0l22 16M22 0L0 16" stroke="#c8102e" stroke-width="1.3"/><path d="M11 0v16M0 8h22" stroke="#fff" stroke-width="5"/><path d="M11 0v16M0 8h22" stroke="#c8102e" stroke-width="3"/><rect x=".25" y=".25" width="21.5" height="15.5" rx="1.5" fill="none" stroke="#c9d1cc" stroke-width=".5"/></svg>';
  // Uyarı bayrağı: İsrail merkezli yayınlar (muhalif basın hariç) ve kaynaklar.json'da bayrak alanı olanlar
  const bayrakHTML = (k) => (window.ZBSHesap ? window.ZBSHesap.bayrak(k) : (k.bayrak === "ae" ? BAYRAK_AE : k.bayrak === "gb" ? BAYRAK_GB : (k.bolge === "İsrail" && !k.bayraksiz ? BAYRAK : "")));
  // ad + bayrak: akıştaki yayın adları
  const adB = (k) => { const b = el("b", null, k.ad); const f = bayrakHTML(k); if (f) b.insertAdjacentHTML("afterbegin", f); return b; };
  const AZ_HAREKET = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const KONULAR = ["Gazze", "Batı Şeria", "Kudüs", "Lübnan", "Suriye", "Yemen ve Kızıldeniz", "İran", "Irak", "Mısır", "Ürdün", "Mağrip", "Türkiye", "Körfez", "Göç", "Diplomasi ve müzakere", "İnsani durum", "Esirler ve tutuklular", "Uluslararası hukuk", "Protesto ve dayanışma", "Ekonomi ve boykot", "İsrail iç siyaseti", "Avrupa", "ABD"];
  let logolar = {};
  let kaynaklar = {}, haberler = [], guncellendi = null, gor = [], olaylar = [], olayHarita = {};
  let konu = null, olaySec = null, odakId = null;
  let bilinen = null; // önceki yüklemede görülen haber kimlikleri
  let haberIdx = {};
  let dogrulama = {};   // elle onaylı doğrulama etiketleri: {haberId: {tur, aciklama, kanit[]}}
  const DOG_AD = { yanlis: "❌ Yanlış çıktı", celiskili: "⚠️ Çelişkili iddia", dogrulanmamis: "🔍 Doğrulanmamış" };
  let sadeceAnaliz = false;
  let bolge = "Tümü", sehir = null, ara = "", kac = SAYFA, aktifId = null;
  const $ = (id) => document.getElementById(id);
  const renk = (ad) => getComputedStyle(document.documentElement).getPropertyValue(ad).trim();
  const tel = () => window.matchMedia("(max-width:820px)").matches;
  const sakla = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const oku = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  function el(t, c, x) { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function dk(iso) { return (Date.now() - new Date(iso).getTime()) / 60000; }
  function once(iso) {
    const d = dk(iso);
    if (!isFinite(d)) return "";
    if (d < 1) return "az önce";
    if (d < 60) return Math.round(d) + " dk önce";
    if (d < 1440) return Math.round(d / 60) + " sa önce";
    return Math.round(d / 1440) + " gün önce";
  }
  // Yayın simgesi: toplayıcının bulduğu logo, olmazsa DuckDuckGo simge servisi, o da yoksa baş harfler
function logoSira(k, lg, AK, w) {   // önce büyük (>=96 px) kendi logosu, sonra Google'ın 128 px simgesi, sonra küçük logo ve DuckDuckGo
    var host = ""; try { host = new URL(k.url).hostname; } catch (e) { /* adres yok */ }
    var g = host && "https://www.google.com/s2/favicons?domain=" + host + "&sz=128", ddg = host && "https://icons.duckduckgo.com/ip3/" + host + ".ico";
    var u = lg && lg.url, buyuk = u && ((lg.boy || 0) >= 96 || /\.svg(\?|$)/i.test(u));
    return [buyuk && AK(u, w), g && AK(g, w), u && !buyuk && AK(u, w), ddg && AK(ddg, w), k.bolge !== "İsrail" && ddg].filter(Boolean);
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
  function avatar(k, ek) {
    const a = el("div", "avatar " + k.tur + (ek ? " " + ek : ""), bas(k.ad));
    const AK = window.AKTAR || ((u) => u);
    // Önce aktarıcıdan; İsrail merkezli yayınlarda kaynağın kendi sunucusuna hiç gidilmez
    const kaynaklarim = logoSira(k, logolar[k.id], AK, 128);
    if (kaynaklarim.length) {
      const img = document.createElement("img"); img.alt = ""; img.loading = "lazy"; img.referrerPolicy = "no-referrer"; img.decoding = "async";
      logoYukle(img, kaynaklarim, () => a.classList.add("logolu"));
      a.appendChild(img);
    }
    return a;
  }
  function bas(ad) {
    const k = ad.replace(/^(The|Al|El|La|Le|Il|L’|Der|Die)[\s-]+/i, "").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/);
    return ((k[0] || "")[0] + ((k[1] || "")[0] || (k[0] || "")[1] || "")).toUpperCase();
  }

  // ---------------------------------------------------- arka plan haritası
  // Leaflet yok: bölgeyi eşdikdörtgen izdüşümle tek bir SVG'ye çizeriz. Harita sayfanın arkasında sabit durur;
  // haber gelen şehirler nokta olur, son bir saatte haber gelenler nabız gibi atar, üzerine gelinen kartın şehri parlar.
  const ZB = { bat: -24, dogu: 76, kuzey: 62, guney: 2, olcek: 10 };
  const zx = (lon) => (lon - ZB.bat) * ZB.olcek, zy = (lat) => (ZB.kuzey - lat) * ZB.olcek;
  const SABIT_ZEMIN = matchMedia("(max-width:820px),(hover:none)").matches;
  const zemin = $("zemin"), SVGNS = "http://www.w3.org/2000/svg";
  const HARITA_BOLUM = $("haritaBolum"), HARITA_SIRA = 6;   // harita bölümü akışta 6. haberden sonra durur
  const zEl = (t, at) => { const e = document.createElementNS(SVGNS, t); for (const k in at) e.setAttribute(k, at[k]); return e; };
  let zNoktalar = null, svgKara = () => {};
  function topojsonYukle() {
    if (window.topojson) return Promise.resolve();
    return new Promise((ok, red) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"; sc.onload = ok; sc.onerror = red; document.head.appendChild(sc); });
  }
  if (zemin) {
    // Bölüm haritası: Mağrip'ten Pakistan'a, Yemen'den Anadolu'ya
    zemin.setAttribute("viewBox", zx(-12) + " " + zy(45) + " " + (zx(70) - zx(-12)) + " " + (zy(10) - zy(45)));
    zemin.addEventListener("click", (e) => {
      const g = e.target.closest(".z-sehir"); if (!g) return;
      sehir = sehir === g.dataset.ad ? null : g.dataset.ad; kac = SAYFA; ciz(true);
      const sz = document.querySelector(".suzgec"); if (sz && sehir) sz.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    const kara = zEl("g", { class: "z-kara" }); zNoktalar = zEl("g", { class: "z-noktalar" });
    zemin.append(kara, zNoktalar);
    // Eski SVG dünya zemini yalnızca gerçek harita (MapLibre) yüklenemezse çizilir; açılışta hiçbir şey indirilmez
    svgKara = () => { if (svgKara.oldu) return; svgKara.oldu = true; topojsonYukle().then(() => fetch(DUNYA)).then((r) => r.json()).then((topo) => {
      const halka = (h) => {
        let xs = h.map((p) => p[0]);
        if (Math.max(...xs) < ZB.bat - 5 || Math.min(...xs) > ZB.dogu + 5) return "";
        const ys = h.map((p) => p[1]);
        if (Math.max(...ys) < ZB.guney - 5 || Math.min(...ys) > ZB.kuzey + 5) return "";
        return "M" + h.map((p) => zx(p[0]).toFixed(1) + "," + zy(p[1]).toFixed(1)).join("L") + "Z";
      };
      let d = "";
      topojson.feature(topo, topo.objects.countries).features.forEach((f) => {
        const g = f.geometry; if (!g) return;
        const poli = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
        poli.forEach((p) => p.forEach((h) => (d += halka(h))));
      });
      kara.appendChild(zEl("path", { d }));
    }).catch(() => {}); };
  }

  // Haritanın altındaki arşiv penceresi: geçmiş günlerin haberleri, haritada seçili şehre ve bölgeye göre süzülür
  const ARSIV_GUN = {}; let arsivDizin = null, arsivSecGun = null, arsivKutu = null;
  function arsivPencereKur() {
    if (arsivKutu || !HARITA_BOLUM) return;
    arsivKutu = el("div", "harita-arsiv");
    const bas = el("div", "ha-bas");
    bas.appendChild(el("h3", null, DL === "tr" ? "Arşiv" : "Archive"));
    bas.appendChild(el("span", "ha-ne", ""));
    const tum = el("a", "ha-tum", DL === "tr" ? "Tüm arşiv →" : "Full archive →"); tum.href = "arsiv.html"; bas.appendChild(tum);
    arsivKutu.appendChild(bas);
    arsivKutu.appendChild(el("div", "ha-gunler"));
    const liste = el("ol", "ha-liste"); liste.setAttribute("aria-live", "polite"); arsivKutu.appendChild(liste);
    HARITA_BOLUM.appendChild(arsivKutu);
    fetch("data/arsiv/dizin.json", { cache: "no-cache" }).then((r) => r.ok ? r.json() : []).then((d) => {
      arsivDizin = (d || []).slice(0, 14);
      const gunler = arsivKutu.querySelector(".ha-gunler");
      const AY = DL === "tr" ? ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"] : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      arsivDizin.forEach((g, i) => {
        const p = g.gun.split("-"), b = el("button", "ha-gun", +p[2] + " " + AY[+p[1] - 1]); b.type = "button"; b.dataset.gun = g.gun;
        b.onclick = () => { arsivSecGun = g.gun; arsivPencereCiz(); };
        gunler.appendChild(b);
        if (i === 0) arsivSecGun = g.gun;
      });
      arsivPencereCiz();
    }).catch(() => { arsivKutu.hidden = true; });
  }
  function arsivPencereCiz() {
    if (!arsivKutu || !arsivSecGun) return;
    arsivKutu.querySelectorAll(".ha-gun").forEach((b) => b.setAttribute("aria-pressed", b.dataset.gun === arsivSecGun));
    const ne = [bolge !== "Tümü" ? ((window.BOLGE_EN && DL === "en" && window.BOLGE_EN[bolge]) || bolge) : null, sehir].filter(Boolean).join(" · ");
    arsivKutu.querySelector(".ha-ne").textContent = ne ? (DL === "tr" ? "süzgeç: " : "filter: ") + ne : (DL === "tr" ? "bir şehre dokunun, liste süzülsün" : "tap a city to filter");
    const yaz = (gunluk) => {
      const liste = arsivKutu.querySelector(".ha-liste"); liste.innerHTML = "";
      const uygun = gunluk.filter((h) => {
        const k = kaynaklar[h.kaynak]; if (!k || k.silahli) return false;
        if (sehir && k.sehir !== sehir) return false;
        if (bolge !== "Tümü" && (k.kamp || k.bolge) !== bolge) return false;
        if (bolge === "Tümü" && (h.dil || k.dil) === "tr" && (k.bolge === "Anadolu-Türkiye" || k.grup === "Türkiye")) return false;   // akıştaki kural
        return true;
      }).sort((a, b) => (a.tarih < b.tarih ? 1 : -1)).slice(0, 60);
      if (!uygun.length) { liste.appendChild(el("li", "ha-bos", DL === "tr" ? "Bu gün için bu süzgeçte haber yok." : "No stories for this day and filter.")); return; }
      uygun.forEach((h) => {
        const li = el("li"), k = kaynaklar[h.kaynak];
        const t = new Date(h.tarih); li.appendChild(el("time", null, t.toTimeString().slice(0, 5)));
        const a = el("a", null, (DL === "tr" ? (h.ozet_spot ? null : h.ozet_tr) : h.ozet_en) || h.baslik_tr || h.baslik_orj || "");
        a.href = h.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.referrerPolicy = "no-referrer";
        if (!h.ozet_tr && !h.baslik_tr) a.dir = "auto";
        li.appendChild(a);
        li.appendChild(el("span", "ha-kim", k.ad + (k.sehir ? " · " + k.sehir : "")));
        liste.appendChild(li);
      });
    };
    if (ARSIV_GUN[arsivSecGun]) return yaz(ARSIV_GUN[arsivSecGun]);
    fetch("data/arsiv/" + arsivSecGun + ".json").then((r) => r.ok ? r.json() : []).then((d) => {
      ARSIV_GUN[arsivSecGun] = Array.isArray(d) ? d : (d.haberler || []); yaz(ARSIV_GUN[arsivSecGun]);
    }).catch(() => {});
  }
  function haritaCiz(liste) {
    if (!desteModu()) { arsivPencereKur(); arsivPencereCiz(); }
    const sayac = {};
    liste.forEach((h) => {
      const k = kaynaklar[h.kaynak]; if (!k || k.lat == null) return;
      const s = (sayac[k.sehir] = sayac[k.sehir] || { lat: k.lat, lon: k.lon, n: 0, taze: 0 });
      s.n++; if (dk(h.tarih) < 60) s.taze++;
    });
    const sirali = Object.entries(sayac).sort((a, b) => b[1].n - a[1].n);
    // Şehir seçici
    const sec = $("fSehirSec");
    if (sec) {
      sec.innerHTML = ""; sec.appendChild(new Option("Tüm şehirler", ""));
      const adlar = sirali.map(([ad]) => ad);
      if (sehir && !adlar.includes(sehir)) adlar.unshift(sehir);
      adlar.forEach((ad) => sec.appendChild(new Option(ad + (sayac[ad] ? " · " + sayac[ad].n : ""), ad)));
      sec.value = sehir || "";
    }
    mlVeriHazirla(sirali);
    if (!zNoktalar) return;
    zNoktalar.innerHTML = "";
    // Sessizlik halkaları: bölge basınının yazdığı ama İsrail ve Batı basınının hiç yazmadığı güncel olayların yerleri
    const DIS_K = new Set(["İsrail", "Batı"]);
    olaylar.forEach((o) => {
      const y = o.yer; if (!y || y.lon < ZB.bat || y.lon > ZB.dogu || y.lat < ZB.guney || y.lat > ZB.kuzey) return;
      const ks = o.haberler.map((i) => haberIdx[i] && kaynaklar[haberIdx[i].kaynak]).filter(Boolean);
      if (ks.length < 3 || ks.some((k) => DIS_K.has(kampAd(k)))) return;
      const g = zEl("g", { class: "z-sessiz" });
      g.appendChild(zEl("circle", { cx: zx(y.lon), cy: zy(y.lat), r: 14 }));
      g.appendChild(zEl("circle", { class: "z-sessiz-ic", cx: zx(y.lon), cy: zy(y.lat), r: 4 }));
      zNoktalar.appendChild(g);
    });
    // Telefonda zemin sabit: kaydırırken kartın şehri parlamaz, yalnızca seçilen şehir vurgulanır
    const aktif = !SABIT_ZEMIN && aktifId && haberIdx[aktifId];
    const aktifSehir = aktif && kaynaklar[aktif.kaynak] ? kaynaklar[aktif.kaynak].sehir : null;
    const etiketler = [];
    sirali.slice().reverse().forEach(([ad, s]) => {
      if (s.lon < ZB.bat || s.lon > ZB.dogu || s.lat < ZB.guney || s.lat > ZB.kuzey) return;
      const x = zx(s.lon), y = zy(s.lat), r = 3 + Math.sqrt(s.n) * 1.3;
      const vurgu = ad === sehir || ad === aktifSehir, buyuk = sirali.findIndex(([a]) => a === ad) < 12;
      const g = zEl("g", { class: "z-sehir" + (vurgu ? " vurgu" : "") + (s.taze ? " taze" : "") + (buyuk ? " buyuk" : ""), "data-ad": ad });
      const ti = zEl("title", {}); ti.textContent = ad + " · " + s.n + (window.DIL === "en" ? " stories" : " haber"); g.appendChild(ti);
      if (s.taze) g.appendChild(zEl("circle", { class: "z-nabiz", cx: x, cy: y, r: r }));
      g.appendChild(zEl("circle", { class: "z-nokta", cx: x, cy: y, r: r }));
      g.appendChild(zEl("circle", { class: "z-alan", cx: x, cy: y, r: Math.max(r, 7) }));
      if (vurgu || buyuk) etiketler.push({ ad, x, y, r, vurgu, n: s.n, g });
      zNoktalar.appendChild(g);
    });
    // Şehir adları çakışmasın: önce seçili, sonra en çok haber gelen; çakışan ad yazılmaz (noktanın üstüne gelince görünür)
    const kutular = [];
    etiketler.sort((a, b) => (b.vurgu - a.vurgu) || (b.n - a.n)).forEach((e) => {
      const w = e.ad.length * (e.vurgu ? 8.5 : 7) + 4, h = e.vurgu ? 17 : 14;
      for (const [dx, yon] of [[e.r + 5, "start"], [-(e.r + 5), "end"]]) {
        const x0 = yon === "start" ? e.x + dx : e.x + dx - w, k = { x0, x1: x0 + w, y0: e.y - h / 2 - 2, y1: e.y + h / 2 };
        if (kutular.some((b) => k.x0 < b.x1 && k.x1 > b.x0 && k.y0 < b.y1 && k.y1 > b.y0)) continue;
        kutular.push(k);
        const t = zEl("text", { x: e.x + dx, y: e.y + 4, "text-anchor": yon }); t.textContent = e.ad; e.g.appendChild(t);
        break;
      }
    });
  }

  // Ana sayfa haritası: haber sayfalarındaki gibi gerçek, yakınlaştırılabilir harita (MapLibre + OpenFreeMap).
  // Sınır çizgileri ve ülke adları kaldırılır; Filistin "kuşatma altında" adıyla yazılır. Yüklenemezse SVG zemin kalır.
  let ML = null, mlBasladi = false, mlSehir = { type: "FeatureCollection", features: [] }, mlSessiz = { type: "FeatureCollection", features: [] };
  function mlVeriHazirla(sirali) {
    const DIS_K = new Set(["İsrail", "Batı"]);
    mlSehir = { type: "FeatureCollection", features: sirali.map(([ad, s], i) => ({ type: "Feature",
      properties: { ad, n: s.n, taze: s.taze ? 1 : 0, buyuk: i < 14 ? 1 : 0, secili: ad === sehir ? 1 : 0 }, geometry: { type: "Point", coordinates: [s.lon, s.lat] } })) };
    mlSessiz = { type: "FeatureCollection", features: olaylar.filter((o) => {
      if (!o.yer) return false;
      const ks = o.haberler.map((i) => haberIdx[i] && kaynaklar[haberIdx[i].kaynak]).filter(Boolean);
      return ks.length >= 3 && !ks.some((k) => DIS_K.has(kampAd(k)));
    }).map((o) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [o.yer.lon, o.yer.lat] } })) };
    if (ML) { try { ML.getSource("sehir").setData(mlSehir); ML.getSource("sessiz").setData(mlSessiz); } catch (e) { /* stil henüz yüklenmedi */ } }
    else if (!mlBasladi && HARITA_BOLUM && !("IntersectionObserver" in window)) { mlBasladi = true; svgKara(); }
    else if (!mlBasladi && HARITA_BOLUM && !desteModu() && "IntersectionObserver" in window) {
      mlBasladi = true;
      const g = new IntersectionObserver((xs) => { if (xs.some((x) => x.isIntersecting)) { g.disconnect(); mlKur(); } }, { rootMargin: "600px" });
      g.observe(HARITA_BOLUM);
    }
  }
  function mlYukle() {
    if (window.maplibregl) return Promise.resolve(window.maplibregl);
    return new Promise((ok, red) => {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css"; document.head.appendChild(l);
      const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js";
      sc.onload = () => (window.maplibregl ? ok(window.maplibregl) : red()); sc.onerror = red; document.head.appendChild(sc);
      setTimeout(red, 15000);
    });
  }
  function mlKur() {
    if (!zemin) return;
    mlYukle().then((ml) => {
      const kutu = zemin.parentNode, kap = el("div", "ana-ml"); kutu.insertBefore(kap, zemin);
      const EN = window.DIL === "en";
      const m = new ml.Map({ container: kap, style: "https://tiles.openfreemap.org/styles/liberty", bounds: [[-10, 12], [64, 44]], attributionControl: { compact: true }, cooperativeGestures: true, dragRotate: false });
      m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      let tamam = false;
      m.on("error", () => { if (!tamam) { kap.remove(); svgKara(); } });
      m.on("load", () => {
        tamam = true;
        m.getStyle().layers.forEach((l) => { const sl = l["source-layer"]; if (sl === "boundary" || /boundary/.test(l.id) || (sl === "place" && /country|state/.test(l.id))) m.removeLayer(l.id); });
        m.addSource("sessiz", { type: "geojson", data: mlSessiz });
        m.addSource("sehir", { type: "geojson", data: mlSehir });
        m.addSource("filistin", { type: "geojson", data: { type: "Feature", properties: { ad: EN ? "BESIEGED PALESTINE" : "KUŞATMA ALTINDAKİ FİLİSTİN" }, geometry: { type: "Point", coordinates: [34.95, 31.75] } } });
        const r = ["+", 3, ["*", 1.4, ["sqrt", ["get", "n"]]]];
        m.addLayer({ id: "sessiz", type: "circle", source: "sessiz", paint: { "circle-radius": 13, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#c9302c", "circle-stroke-width": 2, "circle-stroke-opacity": 0.8 } });
        m.addLayer({ id: "sehir-taze", type: "circle", source: "sehir", filter: ["==", ["get", "taze"], 1], paint: { "circle-radius": ["+", r, 5], "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#1f7a52", "circle-stroke-width": 2, "circle-stroke-opacity": 0.7 } });
        m.addLayer({ id: "sehir", type: "circle", source: "sehir", paint: { "circle-radius": r, "circle-color": ["case", ["==", ["get", "secili"], 1], "#c9302c", "#1f7a52"], "circle-opacity": 0.6, "circle-stroke-color": "#fff", "circle-stroke-width": 1 } });
        m.addLayer({ id: "sehir-ad", type: "symbol", source: "sehir", filter: ["any", ["==", ["get", "buyuk"], 1], ["==", ["get", "secili"], 1]],
          layout: { "text-field": ["get", "ad"], "text-size": 11.5, "text-offset": [0, 1.1], "text-anchor": "top", "text-font": ["Noto Sans Bold"], "text-optional": true },
          paint: { "text-color": "#1d2421", "text-halo-color": "#fff", "text-halo-width": 1.4 } });
        m.addLayer({ id: "filistin", type: "symbol", source: "filistin", minzoom: 4.5,
          layout: { "text-field": ["get", "ad"], "text-size": 11, "text-font": ["Noto Sans Bold"], "text-letter-spacing": 0.08, "text-max-width": 9 },
          paint: { "text-color": "#c9302c", "text-halo-color": "#fff", "text-halo-width": 1.5 } });
        const pop = new ml.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
        m.on("mousemove", "sehir", (e) => { m.getCanvas().style.cursor = "pointer"; const p = e.features[0].properties; pop.setLngLat(e.lngLat).setText(p.ad + " · " + p.n + (EN ? " stories" : " haber")).addTo(m); });
        m.on("mouseleave", "sehir", () => { m.getCanvas().style.cursor = ""; pop.remove(); });
        m.on("click", "sehir", (e) => {
          const ad = e.features[0].properties.ad; sehir = sehir === ad ? null : ad; kac = SAYFA; ciz(true);
          const sz = document.querySelector(".suzgec"); if (sz && sehir && getComputedStyle(sz).display !== "none") sz.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        zemin.style.display = "none"; kutu.classList.add("ml-var"); ML = m;
      });
    }).catch(() => svgKara());
  }

  // ---------------------------------------------------- kartlar
  function suz() {
    const ilgili = $("fIlgili").checked, ozetli = $("fOzet").checked;
    return haberler.filter((h) => {
      const k = kaynaklar[h.kaynak]; if (!k || h.atla) return false;
      if (bolge !== "Tümü" && (k.kamp || k.bolge) !== bolge) return false;
      // Türk yayınlarının Türkçe haberleri yalnızca Türkiye seçilince (AA'nın İngilizce ve Arapça masaları gibi yabancı dildekiler kalır)
      if (bolge === "Tümü" && (h.dil || k.dil) === "tr" && (k.bolge === "Anadolu-Türkiye" || k.grup === "Türkiye")) return false;
      // Çevrilmemiş haber 2 saat çeviriyi bekler; sonra "çevrilmedi" etiketiyle görünür
      if (!BT(h) && (h.dil || k.dil) !== DL && Date.now() - Date.parse(h.eklendi || h.tarih) < 2 * 3600e3) return false;
      if (ilgili && !h.ilgili) return false;
      if (ozetli && !OZ(h)) return false;
      if (sadeceAnaliz && h.nitelik !== "analiz") return false;
      if (konu && !(h.etiket || []).includes(konu)) return false;
      if (ara) {
        const m = [h.baslik_tr, h.ozet_tr, BT(h), OZ(h), h.baslik_orj, k.ad, k.sehir, k.ulke].join(" ").toLocaleLowerCase("tr");
        if (!m.includes(ara)) return false;
      }
      return true;
    });
  }

  function eylem(metin, url, sinif) {
    const a = el("a", "eylem" + (sinif ? " " + sinif : ""), metin); a.href = url; a.target = "_blank"; a.rel = "noopener"; return a;
  }

  // Görseli olmayan haber: masaüstünde gizli; telefonda kartı dolduran, yayına özgü renkte kapak (logo ya da baş harfler)
  function renkTonu(ad) { let x = 0; for (const c of ad) x = (x * 31 + c.charCodeAt(0)) % 360; return x; }
  function yerTutucu(kutu, k) {
    kutu.innerHTML = ""; kutu.classList.add("yok");
    const y = el("div", "yer-tutucu yt-" + k.tur); y.style.setProperty("--yt", renkTonu(k.ad));
    y.appendChild(avatar(k, "yt-logo"));
    y.appendChild(el("b", null, k.ad));
    y.appendChild(el("span", null, k.sehir + (k.ulke && k.ulke !== k.sehir ? " · " + k.ulke : "")));
    kutu.appendChild(y);
  }

  // Görsel gösterilir mi: denetimden geçmiş (gorsel_ok) ve yayın için kapatılmamış (kaynaklar.json "gorsel_yok": telif şikâyetinde)
  function gorselIzin(h, k) { return !!(h && h.gorsel && h.gorsel_ok === true && !(k && k.gorsel_yok)); }
  function gorselCiz(h, k) {
    const kutu = el("div", "gorsel" + (k.hassas ? " hassas" : ""));
    // yalnızca şiddet ve müstehcenlik denetiminden geçmiş görseller gösterilir (gorsel_ok)
    if (gorselIzin(h, k)) {
      const img = document.createElement("img");
      img.loading = "lazy"; img.decoding = "async"; img.alt = ""; img.referrerPolicy = "no-referrer";
      img.src = (window.AKTAR || ((u) => u))(h.gorsel, 900);
      // Aktarıcı getiremezse: İsrail merkezli yayınlarda yer tutucu, diğerlerinde doğrudan kaynaktan bir kez dene
      let dogrudan = false;
      img.onerror = () => { if (!dogrudan && k.bolge !== "İsrail" && img.src !== h.gorsel) { dogrudan = true; img.src = h.gorsel; } else yerTutucu(kutu, k); };
      kutu.appendChild(img);
      kutu.appendChild(el("span", "kredi", "Görsel: " + k.ad));
      const ac = el("button", "ac", k.hassas ? "Sahadan görsel; ağır olabilir. Göstermek için dokun" : "Görseli göstermek için dokun"); ac.type = "button";
      ac.onclick = () => kutu.classList.add("acik");
      kutu.appendChild(ac);
    } else {
      yerTutucu(kutu, k);
    }
    return kutu;
  }

  // Her haberin kendi sayfası (h/<id>.html): paylaşıldığında önizlemede başlık, özet ve yayın adı görünür
  // okunur ad (h/<başlıktan-ad>.html) verildiyse o; yoksa kimlik (kimlikli adres okunur adrese yönlendirir)
  function sayfaYolu(h) { return "h/" + encodeURIComponent(h.sayfa || h.id) + ".html"; }
  function kalici(h) { return location.origin + location.pathname.replace(/[^/]*$/, "") + sayfaYolu(h); }
  function paylasDugme(h) {
    const kutu = el("span", "paylas");
    const b = el("button", "eylem", "Paylaş"); b.type = "button"; b.setAttribute("aria-expanded", "false");
    const menu = el("span", "paylas-menu"); menu.hidden = true;
    const url = kalici(h), metin = (BT(h) || h.baslik_orj) + " · " + kaynaklar[h.kaynak].ad;
    const bag = (l, u) => { const a = el("a", null, l); a.href = u; a.target = "_blank"; a.rel = "noopener"; menu.appendChild(a); };
    const kop = el("button", null, "Bağlantıyı kopyala"); kop.type = "button";
    kop.onclick = async () => { try { await navigator.clipboard.writeText(url); kop.textContent = "Kopyalandı"; } catch (e) { prompt("Bağlantı", url); } setTimeout(() => (kop.textContent = "Bağlantıyı kopyala"), 2000); };
    menu.appendChild(kop);
    bag("WhatsApp", "https://wa.me/?text=" + encodeURIComponent(metin + " " + url));
    bag("Telegram", "https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(metin));
    bag("X", "https://x.com/intent/post?text=" + encodeURIComponent(metin) + "&url=" + encodeURIComponent(url));
    b.onclick = async (e) => {
      e.stopPropagation();
      if (navigator.share && tel()) { try { await navigator.share({ title: metin, text: OZ(h) || "", url }); } catch (x) {} return; }
      menu.hidden = !menu.hidden; b.setAttribute("aria-expanded", String(!menu.hidden));
    };
    kutu.append(b, menu);
    return kutu;
  }

  // Olay sayfası ve paylaşılan haber görünümü adres çubuğuna (#o-…, #h-…) yazılır: tarayıcının geri tuşu akışa döner
  let icGezinti = false;
  function olayAc(id) {
    const o = olayHarita[id];
    if (!o || !o.haberler || !o.haberler[0]) { olaySec = id; ciz(true); return; }
    const icGit = () => { icGezinti = true; location.hash = "#o-" + o.haberler[0]; };
    // Olayın haber sayfası (siyah girişli, paylaşılabilir) hazırsa oraya git; henüz üretilmediyse sitedeki görünümü aç
    const adaylar = o.haberler.slice(0, 4);
    (async () => {
      for (const i of adaylar) {
        try { const r = await fetch("h/" + i + ".html", { method: "HEAD" }); if (r.ok) { location.href = "h/" + i + ".html"; return; } } catch (e) {}
      }
      icGit();
    })();
  }
  function akisaDon() {
    if (icGezinti && history.length > 1) { icGezinti = false; history.back(); return; }
    history.replaceState(null, "", location.pathname + location.search);
    olaySec = null; odakId = null; kac = SAYFA; ciz(true);
  }
  // Paylaşılan bir bağlantıyla dışarıdan gelindiyse (#h-…, #o-…) geçmişe önce ana sayfa yazılır: geri tuşu siteden çıkmaz, akışa döner
  if (/^#[ho]-/.test(location.hash) && !(document.referrer && new URL(document.referrer).origin === location.origin)) {
    const h0 = location.hash;
    history.replaceState(null, "", location.pathname + location.search);
    history.pushState(null, "", location.pathname + location.search + h0);
  }

  // ---------------------------------------------------- kapsama analizi (Ground News benzeri)
  const KAMP = { "Filistin": "Filistin", "Meşrik": "Arap dünyası", "Körfez": "Arap dünyası", "Mısır": "Arap dünyası", "Mağrip": "Arap dünyası",
    "İran": "İran", "Yemen": "Yemen", "Anadolu-Türkiye": "Türkiye", "İsrail": "İsrail", "ABD": "Batı", "İngiltere": "Batı",
    "İspanya": "Batı", "İtalya": "Batı", "Almanya": "Batı", "Fransa": "Batı", "Asya ve diğer": "Diğer" };
  const KAMP_RENK = { "Filistin": "#2b8a5e", "Arap dünyası": "#8cc2a8", "İran": "#c39a35", "Yemen": "#8f6a2a", "Türkiye": "#c9544e", "İsrail": "#4a72c4", "İsrail’de muhalif basın": "#8a7bc0", "Batı": "#9aa3ab", "Diğer": "#6b746f" };
  const TUR_GRUP = { resmi: "Devlet", grup: "Bağlı", bagimsiz: "Bağımsız", koop: "Bağımsız", ozel: "Özel", izle: "Özel" };
  const TUR_RENK = { "Devlet": "#c9544e", "Bağlı": "#8c8f8d", "Bağımsız": "#2b8a5e", "Özel": "#6d89a3" };
  const kampAd = (k) => k.kamp || KAMP[k.bolge] || "Diğer";
  const CIZGI = { ad: "Antiemperyalist / dekolonyal", ara: "Ara / ana akım", ik: "İsrail ve Batı ana akımı" };
  const CIZGI_RENK = { "Antiemperyalist / dekolonyal": "#2b8a5e", "Ara / ana akım": "#9aa3ab", "İsrail ve Batı ana akımı": "#c9544e" };
  const cizgiAd = (k) => CIZGI[k.cizgi] || CIZGI.ara;
  const BAKIS = { filistin: "Filistin bakışı", aktarim: "Aktarım", israil: "İsrail / ABD bakışı" };
  const BAKIS_RENK = { filistin: "#2b8a5e", aktarim: "#a7aeb3", israil: "#4a72c4" };
  const KAMP_SIRA = ["Filistin", "Arap dünyası", "Türkiye", "İran", "Yemen", "Batı", "İsrail", "İsrail’de muhalif basın", "Diğer"];

  // Bölge gruplarına göre bakış: her haber bir kare (sayı görünür kalsın), satırın sağında
  // grubun Filistin bakışından ortalama uzaklığı (0 = başlangıç noktası, 2 = İsrail / ABD bakışı).
  const UZAK = { filistin: 0, aktarim: 1, israil: 2 };
  function uzaklikMetni(u) {
    const t = u.toLocaleString(YR, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return t + (u < 0.5 ? " · başlangıçta" : u < 1.5 ? " · bir adım uzak" : " · en uzak");
  }
  function bakisMatrisi(o, kisa) {
    const b = o.bakislar || {};
    if (!Object.keys(b).length) return null;
    const satir = {};
    o.haberler.forEach((i) => {
      const h = haberIdx[i], k = h && kaynaklar[h.kaynak], v = b[i];
      if (!k || !v) return;
      const g = kampAd(k); satir[g] = satir[g] || { filistin: [], aktarim: [], israil: [], n: 0 };
      satir[g][v].push(k.ad + ": " + (h.baslik_orj || BT(h) || "")); satir[g].n++;
    });
    let gruplar = KAMP_SIRA.filter((g) => satir[g]);
    if (!gruplar.length) return null;
    if (kisa) gruplar = gruplar.sort((x, y) => satir[y].n - satir[x].n).slice(0, 4).sort((x, y) => KAMP_SIRA.indexOf(x) - KAMP_SIRA.indexOf(y));
    const kutu = el("div", "matris" + (kisa ? " kisa" : ""));
    if (!kisa) {
      const bas = el("div", "matris-bas");
      bas.appendChild(el("span", "dagilim-ad", "Denge: kim, kimin gözünden anlattı"));
      bas.appendChild(el("span", "matris-bas-sag", "Filistin bakışından uzaklık (0–2)"));
      kutu.appendChild(bas);
    }
    gruplar.forEach((g) => {
      const r = satir[g], sat = el("div", "matris-satir");
      const ad = el("span", "matris-ad"); const nk = el("i"); nk.style.background = KAMP_RENK[g]; ad.appendChild(nk); ad.append(g);
      ad.appendChild(el("small", null, r.n + " haber")); sat.appendChild(ad);
      const kare = el("div", "kareler"); kare.setAttribute("role", "img");
      kare.setAttribute("aria-label", g + ": " + ["filistin", "aktarim", "israil"].filter((v) => r[v].length).map((v) => r[v].length + " " + BAKIS[v]).join(", "));
      ["filistin", "aktarim", "israil"].forEach((v) => r[v].forEach((t) => { const i = el("i"); i.style.background = BAKIS_RENK[v]; i.title = BAKIS[v] + " · " + t; kare.appendChild(i); }));
      sat.appendChild(kare);
      const u = (r.aktarim.length + 2 * r.israil.length) / r.n;
      const um = el("span", "uzaklik"); um.style.color = u < 0.5 ? BAKIS_RENK.filistin : u < 1.5 ? "" : BAKIS_RENK.israil;
      um.textContent = kisa ? u.toLocaleString(YR, { maximumFractionDigits: 1 }) : uzaklikMetni(u);
      um.title = "Filistin bakışından ortalama uzaklık: 0 başlangıç noktası, 1 aktarım, 2 İsrail / ABD bakışı";
      sat.appendChild(um); kutu.appendChild(sat);
    });
    const ef = el("div", "dagilim-efsane");
    Object.entries(BAKIS).forEach(([v, l]) => { const x = el("span"); const nk = el("i"); nk.style.background = BAKIS_RENK[v]; x.appendChild(nk); x.append(UZAK[v] + " · " + l); ef.appendChild(x); });
    if (!kisa) ef.appendChild(el("span", "ef-not", "Her kare bir haber; üzerine gelince yayını ve başlığı görürsün."));
    kutu.appendChild(ef);
    if (!kisa) {
      const n = el("p", "olay-uyari"); n.append("Ölçeğin başlangıç noktası Filistin bakışıdır; aktarım bir adım, İsrail / ABD bakışı en uzak basamaktır. ");
      const a = el("a", null, "Bakış ölçeği nasıl işliyor"); a.href = "hakkimizda.html#bakis"; n.appendChild(a); kutu.appendChild(n);
    }
    return kutu;
  }

  function kapsamaK(ids) {
    const kamp = {}, tur = {}, cizgi = {}; let n = 0;
    ids.forEach((id) => { const k = kaynaklar[id]; if (!k) return; n++; const a = kampAd(k); kamp[a] = (kamp[a] || 0) + 1; const t = TUR_GRUP[k.tur] || "Özel"; tur[t] = (tur[t] || 0) + 1; const c = cizgiAd(k); cizgi[c] = (cizgi[c] || 0) + 1; });
    return { kamp, tur, cizgi, toplam: n };
  }
  let gundemArsiv = null;
  // Telefonda arama ve süzgeç alttaki düğmeden açılan bir panelde: akışın tam ekran kaymasını bölmesin
  (function () {
    const ac = $("suzgecAc"), kap = $("suzgecKapat"); if (!ac) return;
    const ayarla = (acik) => { document.body.classList.toggle("suzgec-acik", acik); ac.setAttribute("aria-expanded", String(acik)); if (acik) setTimeout(() => { const f = $("fAra"); if (f && matchMedia("(min-width:701px)").matches === false) f.focus({ preventScroll: true }); }, 50); };
    ac.onclick = () => ayarla(!document.body.classList.contains("suzgec-acik"));
    if (kap) kap.onclick = () => ayarla(false);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") ayarla(false); });
    // bir süzgeç seçilince panel kapanır ve akış başa döner
    document.addEventListener("click", (e) => { if (document.body.classList.contains("suzgec-acik") && e.target.closest && !e.target.closest("#suzgec, #suzgecAc")) { e.preventDefault(); e.stopPropagation(); ayarla(false); return; } if (document.body.classList.contains("suzgec-acik") && e.target.closest && e.target.closest("#suzgec .cip, #suzgec .sehir-cip")) setTimeout(() => ayarla(false), 120); }, true);
    const f = $("fAra"); if (f) f.addEventListener("keydown", (e) => { if (e.key === "Enter") { f.blur(); ayarla(false); } });
  })();
  // Günlük görseller (uydu, Gazze fotoğrafları): gorsel dalından, günde bir
  let GAZZE_FOTO = [], UYDU = null;
  const gunT = Math.floor(Date.now() / 36e5);
  fetch("data/gorsel/gazze-foto.json?t=" + gunT).then((r) => r.json()).then((d) => { GAZZE_FOTO = (d.fotolar || []).filter((f) => f.url); }).catch(() => {});
  fetch("data/gorsel/uydu/uydu.json?t=" + gunT).then((r) => r.json()).then((d) => { if (d && d.tarih) UYDU = d; }).catch(() => {});
  // özel kartlar için paylaş: telefonda paylaşım menüsü, yoksa bağlantıyı kopyala
  function kartPaylas(baslik, url) {
    const b = el("button", "kart-paylas", "Paylaş"); b.type = "button";
    b.onclick = async (e) => {
      e.preventDefault(); e.stopPropagation();
      if (navigator.share) { try { await navigator.share({ title: baslik, url }); } catch (x) {} return; }
      try { await navigator.clipboard.writeText(url); b.textContent = "Kopyalandı ✓"; } catch (x) { prompt("Bağlantı", url); }
      setTimeout(() => (b.textContent = "Paylaş"), 2000);
    };
    return b;
  }
  function fotoKart() {
    if (!GAZZE_FOTO.length) return null;
    const EN = window.DIL === "en", k = el("section", "ozel-kart foto-kart"); k.setAttribute("aria-label", EN ? "Photos from Gaza" : "Gazze'den fotoğraflar");
    const ust = el("div", "ok-ust"); ust.append(el("span", "ok-etiket", EN ? "From Gaza · destruction" : "Gazze'den · yıkım"), el("span", "ok-sira"));
    const sahne = el("div", "ok-sahne");
    GAZZE_FOTO.forEach((f, i) => {
      const fig = el("figure", "ok-foto"); const im = el("img"); im.src = f.url; im.alt = (EN ? f.aciklama_en : f.aciklama) || (EN ? "Destruction in Gaza" : "Gazze'de yıkım");
      im.loading = i ? "lazy" : "eager"; im.decoding = "async"; im.onerror = () => fig.remove();
      const fc = el("figcaption"); const ac = EN ? f.aciklama_en : f.aciklama; if (ac) fc.appendChild(el("span", null, ac + (f.yil ? " · " + f.yil : "")));
      const a = el("a", null, f.atif); a.href = f.sayfa; a.target = "_blank"; a.rel = "noopener"; a.onclick = (e) => e.stopPropagation(); fc.appendChild(a);
      fig.append(im, fc); sahne.appendChild(fig);
    });
    const sira = ust.querySelector(".ok-sira");
    const say = () => { const i = Math.round(sahne.scrollLeft / Math.max(1, sahne.clientWidth)); sira.textContent = (i + 1) + " / " + sahne.children.length; };
    sahne.addEventListener("scroll", () => requestAnimationFrame(say), { passive: true });
    const git = (d) => sahne.scrollBy({ left: d * sahne.clientWidth, behavior: "smooth" });
    const geri = el("button", "ok-ok ok-geri", "‹"), ileri = el("button", "ok-ok ok-ileri", "›");
    geri.type = ileri.type = "button"; geri.setAttribute("aria-label", EN ? "Previous" : "Önceki"); ileri.setAttribute("aria-label", EN ? "Next" : "Sonraki");
    geri.onclick = (e) => { e.stopPropagation(); git(-1); }; ileri.onclick = (e) => { e.stopPropagation(); git(1); };
    const alt = el("div", "ok-alt");
    alt.append(el("span", null, EN ? "Openly licensed photos from Wikimedia Commons, checked to show no people and no violence." : "Wikimedia Commons'tan açık lisanslı fotoğraflar; insan ve şiddet görüntüsü içermediği denetlendi."),
      kartPaylas(EN ? "Photos from Gaza" : "Gazze'den fotoğraflar", location.origin + location.pathname));
    k.append(ust, sahne, geri, ileri, alt); setTimeout(say, 0);
    return k;
  }
  // Uydudan Gazze: bölgeler kaydırmayla değil üstteki sekmelerle değişir (kart içinde yatay kaydırma yok, dokunuşlar çakışmaz).
  // Karşılaştırmada iki yol var: alttaki "Savaştan önce / Bugün" düğmeleri ya da resmin üstünde parmağı sağa sola kaydırmak.
  // Kart ilk kez göründüğünde perde bir kez kendi kendine gidip gelir ki okur sürüklenebildiğini görsün.
  let uyduGosterildi = false;
  function uyduKart() {
    if (!UYDU) return null;
    const EN = window.DIL === "en", K = "data/gorsel/uydu/", k = el("section", "ozel-kart uydu-kart");
    const tY = (g) => new Date(g + "T12:00:00Z").toLocaleDateString(EN ? "en-GB" : "tr-TR", { day: "numeric", month: "long", year: "numeric" });
    const simdiY = tY(UYDU.tarih), onceY = UYDU.once ? tY(UYDU.once) : null;
    k.setAttribute("aria-label", EN ? "Gaza from space" : "Uydudan Gazze");
    const ust = el("div", "ok-ust"); ust.append(el("span", "ok-etiket", EN ? "Gaza from space" : "Uydudan Gazze"), el("span", "ok-sira", simdiY));
    const resim = (src, alt) => { const im = el("img"); im.src = K + src + "?t=" + gunT; im.alt = alt; im.decoding = "async"; im.loading = "lazy"; im.draggable = false; return im; };
    const bolgeler = [{ ad: EN ? "Whole Strip" : "Tüm Gazze", genel: true }].concat((UYDU.galeri || []).map((g) => ({ ad: EN ? g.ad_en : g.ad, g })));
    const sekme = el("div", "uk-sekmeler"); sekme.setAttribute("role", "tablist");
    const sahne = el("div", "uk-sahne"), alt = el("p", "uk-alt");
    const stopla = (e) => e.stopPropagation();
    let demoYap = null;
    const goster = (i) => {
      [...sekme.children].forEach((b, j) => b.setAttribute("aria-selected", String(i === j)));
      sahne.innerHTML = ""; demoYap = null;
      const B = bolgeler[i];
      if (B.genel) {
        const a0 = el("a", "uydu-resim"); a0.href = K + "gazze.jpg"; a0.target = "_blank"; a0.rel = "noopener"; a0.onclick = stopla;
        a0.appendChild(resim("gazze-kucuk.jpg", (EN ? "The Gaza Strip from space, " : "Uydudan Gazze Şeridi, ") + simdiY));
        sahne.appendChild(a0);
        alt.textContent = EN ? "The whole Gaza Strip · tap for full size. Pick an area above to compare it with before the war." : "Bütün Gazze Şeridi · büyük hali için dokun. Savaş öncesiyle karşılaştırmak için yukarıdan bir bölge seç.";
        return;
      }
      const g = B.g, kutu = el("div", "uk-kutu");
      const bugun = resim(g.simdi, B.ad + ", " + simdiY); bugun.className = "uk-bugun"; kutu.appendChild(bugun);
      if (!(g.once && onceY)) { sahne.appendChild(kutu); alt.textContent = B.ad + " · " + simdiY; return; }
      const eski = resim(g.once, B.ad + ", " + onceY); eski.className = "uk-once"; kutu.appendChild(eski);
      const cizgi = el("span", "uk-cizgi"); cizgi.appendChild(el("span", "uk-tutamak", EN ? "drag" : "sürükle")); kutu.appendChild(cizgi);
      kutu.append(el("span", "uk-etk uk-etk-sol", onceY), el("span", "uk-etk uk-etk-sag", simdiY));
      let deger = 50, bas = null;
      const dugmeler = el("div", "uk-secici");
      const ayar = (v, yumusak) => {
        deger = Math.max(0, Math.min(100, v)); kutu.classList.toggle("uk-yumusak", !!yumusak); kutu.style.setProperty("--uk", deger + "%");
        kutu.setAttribute("aria-valuenow", String(Math.round(deger))); kutu.classList.toggle("uk-kenar", deger < 12 || deger > 88);
        [...dugmeler.children].forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.v === "100" && deger > 97) || (b.dataset.v === "0" && deger < 3))));
      };
      const oran = (x) => { const r = kutu.getBoundingClientRect(); return ((x - r.left) / Math.max(1, r.width)) * 100; };
      // yalnızca yatay hareket perdeyi taşır; dikey hareket sayfaya kalır (touch-action: pan-y)
      kutu.addEventListener("pointerdown", (e) => { e.stopPropagation(); bas = { x: e.clientX, y: e.clientY, id: e.pointerId, surukle: false }; });
      kutu.addEventListener("pointermove", (e) => {
        if (!bas || e.pointerId !== bas.id) return;
        if (!bas.surukle) { if (Math.abs(e.clientX - bas.x) < 6) return; bas.surukle = true; kutu.classList.add("uk-surukleniyor"); try { kutu.setPointerCapture(e.pointerId); } catch (x) {} }
        e.preventDefault(); ayar(oran(e.clientX));
      });
      const bit = () => { bas = null; kutu.classList.remove("uk-surukleniyor"); };
      kutu.addEventListener("pointerup", bit); kutu.addEventListener("pointercancel", bit); kutu.addEventListener("click", stopla);
      kutu.tabIndex = 0; kutu.setAttribute("role", "slider"); kutu.setAttribute("aria-valuemin", "0"); kutu.setAttribute("aria-valuemax", "100");
      kutu.setAttribute("aria-label", EN ? "Before the war (left) and today (right)" : "Savaştan önce (sol) ve bugün (sağ)");
      kutu.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); ayar(deger + (e.key === "ArrowRight" ? 5 : -5)); } });
      [["100", EN ? "Before the war" : "Savaştan önce"], ["0", EN ? "Today" : "Bugün"]].forEach(([v, ad]) => {
        const b = el("button", null, ad); b.type = "button"; b.dataset.v = v;
        b.addEventListener("pointerdown", stopla); b.onclick = (e) => { e.stopPropagation(); ayar(deger > 97 && v === "100" || deger < 3 && v === "0" ? 50 : +v, true); };
        dugmeler.appendChild(b);
      });
      ayar(50);
      sahne.append(kutu, dugmeler);
      alt.textContent = (EN ? "Slide your finger across the image, or use the buttons. " : "Parmağını resmin üstünde sağa sola kaydır ya da düğmelere dokun. ") + B.ad + " · " + onceY + (EN ? " and " : " ve ") + simdiY;
      demoYap = () => {
        if (uyduGosterildi || AZ_HAREKET) return; uyduGosterildi = true;
        kutu.classList.add("uk-demo"); setTimeout(() => kutu.classList.remove("uk-demo"), 2600);
      };
    };
    bolgeler.forEach((B, i) => {
      const b = el("button", "uk-sekme", B.ad.split(",")[0].split(" ve ")[0].trim()); b.type = "button"; b.setAttribute("role", "tab"); b.title = B.ad;
      b.addEventListener("pointerdown", stopla); b.onclick = (e) => { e.stopPropagation(); goster(i); if (demoYap) demoYap(); };
      sekme.appendChild(b);
    });
    // ilk açılışta karşılaştırmalı ilk bölge (varsa)
    goster(bolgeler.length > 1 ? 1 : 0);
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((xs) => { if (xs.some((x) => x.isIntersecting && x.intersectionRatio > 0.6)) { if (demoYap) demoYap(); io.disconnect(); } }, { threshold: [0.6] });
      io.observe(k);
    }
    const son = el("div", "ok-alt");
    son.append(el("span", null, (EN ? "Low-cloud Sentinel-2 images (10 m). " : "Bulutsuz Sentinel-2 görüntüleri (10 m). ") + UYDU.atif),
      kartPaylas(EN ? "Gaza from space, " + simdiY : "Uydudan Gazze, " + simdiY, new URL(K + "gazze.jpg", location.href).href));
    k.append(ust, sekme, sahne, alt, son);
    return k;
  }
  // kendi haber metinlerimiz (data/yazi): hangi gündem olayının metni varsa slaytta "Haberi oku" çıkar
  let yaziVar = new Set();
  fetch("data/yazi/dizin.json?t=" + Math.floor(Date.now() / 3e5)).then((r) => (r.ok ? r.json() : {})).then((d) => {
    yaziVar = new Set(Object.values(d || {}));
    if (yaziVar.size && $("gundem") && $("gundem").children.length) gundemCiz();
  }).catch(() => {});
  fetch("data/gundem.json?t=" + Math.floor(Date.now() / 3e5)).then((r) => r.json()).then((d) => { gundemArsiv = d.olaylar || []; if (Object.keys(kaynaklar).length && olaylar.length + gundemArsiv.length) gundemCiz(); }).catch(() => {});
  function kapsama(o) {
    const ks = new Map();
    o.haberler.forEach((i) => { const h = haberIdx[i]; const k = h && kaynaklar[h.kaynak]; if (k && !ks.has(k.id)) ks.set(k.id, k); });
    const kamp = {}, tur = {}, cizgi = {};
    ks.forEach((k) => { const a = kampAd(k); kamp[a] = (kamp[a] || 0) + 1; const t = TUR_GRUP[k.tur] || "Özel"; tur[t] = (tur[t] || 0) + 1; const c = cizgiAd(k); cizgi[c] = (cizgi[c] || 0) + 1; });
    return { kamp, tur, cizgi, toplam: ks.size };
  }

  function korNokta(kp) {
    if (kp.toplam < 3) return null;
    const ad = kp.cizgi[CIZGI.ad] || 0, ik = kp.cizgi[CIZGI.ik] || 0;
    if (ik / kp.toplam >= 0.6) return "Kör nokta: bu olayı ağırlıkla İsrail ve Batı ana akımı yazdı (%" + Math.round((100 * ik) / kp.toplam) + ").";
    if (ad / kp.toplam >= 0.6) return "Kör nokta: bu olayı ağırlıkla antiemperyalist çizgideki yayınlar yazdı; ana akım yayınlar az yazdı (%" + Math.round((100 * ad) / kp.toplam) + ").";
    const en = Object.entries(kp.kamp).sort((a, b) => b[1] - a[1])[0];
    const arap = (kp.kamp["Filistin"] || 0) + (kp.kamp["Arap dünyası"] || 0);
    const bati = (kp.kamp["Batı"] || 0) + (kp.kamp["İsrail"] || 0);
    if (en && en[1] / kp.toplam >= 0.7) return "Kör nokta: kaynakların %" + Math.round((100 * en[1]) / kp.toplam) + "’i " + en[0] + " basınından.";
    if (!arap && bati) return "Kör nokta: İzlediğimiz Filistin ve Arap yayınlarında bu olay yok.";
    if (!bati && arap) return "Kör nokta: İzlediğimiz Batı ve İsrail yayınlarında bu olay yok.";
    return null;
  }

  function cubuk(dagilim, renkler, toplam, baslik) {
    const kutu = el("div", "dagilim");
    if (baslik) kutu.appendChild(el("span", "dagilim-ad", baslik));
    const bar = el("div", "dagilim-cubuk"); bar.setAttribute("role", "img");
    const sirali = Object.entries(dagilim).sort((a, b) => b[1] - a[1]);
    bar.setAttribute("aria-label", sirali.map(([a, n]) => a + " " + n).join(", "));
    sirali.forEach(([a, n]) => { const i = el("i"); i.style.width = (100 * n) / toplam + "%"; i.style.background = renkler[a] || "#777"; i.title = a + ": " + n + " kaynak"; bar.appendChild(i); });
    kutu.appendChild(bar);
    const ef = el("div", "dagilim-efsane");
    sirali.forEach(([a, n]) => { const x = el("span"); const nk = el("i"); nk.style.background = renkler[a] || "#777"; x.appendChild(nk); x.append(a + " " + Math.round((100 * n) / toplam) + "%"); ef.appendChild(x); });
    kutu.appendChild(ef);
    return kutu;
  }

  // ---------------------------------------------------- manşet slaytları
  let slaytZaman = null, slaytNo = 0;
  // Enine kartlar: en az üç yayının yazdığı, çevrilmiş ve kendi haber metnimiz olan olaylar, yan yana dikey kartlar (masaüstü)
  function enineCiz(liste) {
    const kutu = $("enine"); if (!kutu) return;
    kutu.innerHTML = "";
    const en = window.DIL === "en";
    const uygun = liste.filter((o) => {
      const kp = o.arsiv ? kapsamaK(o.kaynaklar) : kapsama(o);
      if ((kp.toplam || 0) < 3 || !yaziVar.has(o.id)) return false;
      const hs = (o.haberler || []).map((i) => haberIdx[i]).filter(Boolean);
      return hs.every((h) => BT(h) || (h.dil || (kaynaklar[h.kaynak] || {}).dil) === DL);
    }).slice(0, 12);
    kutu.hidden = uygun.length < 3;
    if (kutu.hidden) return;
    const bh = el("h2", "bolum", en ? "Compared stories" : "Karşılaştırmalı haberler");
    bh.appendChild(el("span", "bolum-ek", en ? " · three or more outlets, translated, with our own report" : " · en az üç yayın, çevrilmiş, kendi haber metnimizle"));
    kutu.appendChild(bh);
    const raf = el("div", "enine-raf"); raf.setAttribute("role", "list");
    uygun.forEach((o) => {
      const kp = o.arsiv ? kapsamaK(o.kaynaklar) : kapsama(o);
      const a = el("a", "enine-kart"); a.href = "haber.html?o=" + encodeURIComponent(o.id); a.setAttribute("role", "listitem");
      const gd = o.arsiv ? o : (gundemArsiv || []).find((x) => x.id === o.id);
      if (gd && gd.gorsel && gd.gorsel_atif) { const im = document.createElement("img"); im.src = (window.AKTAR || ((u) => u))(gd.gorsel, 480); im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer"; if (gd.odak) im.style.objectPosition = gd.odak; im.onerror = () => { im.remove(); a.classList.add("gorselsiz"); }; a.appendChild(im); }
      else a.classList.add("gorselsiz");
      if (gd && gd.yer_ad) a.appendChild(el("span", "enine-yer", gd.yer_ad));
      a.appendChild(el("span", "enine-say", kp.toplam + (en ? " outlets" : " yayın")));
      const alt = el("span", "enine-alt"); alt.appendChild(el("b", null, OB(o))); alt.appendChild(el("span", "enine-zaman", once(o.son)));
      a.appendChild(alt);
      raf.appendChild(a);
    });
    kutu.appendChild(raf);
  }
  function gundemCiz() {
    const kutu = $("gundem"); kutu.innerHTML = "";
    clearInterval(slaytZaman);
    // canlı olaylar önce, sonra son 30 günün arşivinden en yeni karşılaştırmalar: toplam en son 20
    const liste = olaylar.filter((o) => o.haberler.filter((i) => haberIdx[i]).length >= 2);
    const gorulen = new Set(liste.flatMap((o) => o.haberler));
    (gundemArsiv || []).forEach((a) => { if (liste.length < 20 && !liste.some((o) => o.id === a.id) && !a.haberler.some((i) => gorulen.has(i))) { liste.push(Object.assign({ arsiv: true }, a)); a.haberler.forEach((i) => gorulen.add(i)); } });
    liste.splice(20);
    try { enineCiz(olaySec ? [] : liste); } catch (e) { /* enine şerit isteğe bağlı */ }
    kutu.hidden = !liste.length || !!olaySec;
    if (!liste.length || olaySec) return;
    const ust = el("div", "slayt-ust");
    const bh = el("h2", "bolum", "Gündem"); bh.appendChild(el("span", "bolum-ek", " · birden fazla kaynağın yazdığı olaylar")); ust.appendChild(bh);
    kutu.appendChild(ust);
    const cerceve = el("div", "slayt-cerceve");
    const iz = el("div", "slaytlar"); iz.setAttribute("aria-roledescription", "slayt gösterisi");
    const OK = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7") + '"/></svg>';
    const geri = el("button", "slayt-ok geri"), ileri = el("button", "slayt-ok ileri");
    geri.type = ileri.type = "button"; geri.innerHTML = OK(-1); ileri.innerHTML = OK(1);
    geri.setAttribute("aria-label", "Önceki olay"); ileri.setAttribute("aria-label", "Sonraki olay");
    liste.forEach((o, n) => {
      const kp = o.arsiv ? kapsamaK(o.kaynaklar) : kapsama(o);
      const sl = el("article", "slayt"); sl.setAttribute("aria-label", (n + 1) + " / " + liste.length);
      // denetlenmiş görsel (gorsel_denetim.py): yazı grafikleri atlanır, odak noktası kafaları kesmemek için
      const gd = o.arsiv ? o : (gundemArsiv || []).find((a) => a.id === o.id);
      const gh = gd && "adaylar" in gd ? (gd.gorsel && gd.gorsel_atif ? { gorsel: gd.gorsel, atif: gd.gorsel_atif, sayfa: gd.gorsel_sayfa, odak: gd.odak } : null)
        : null;   // Gündem'de yalnızca denetlenmiş, açık lisanslı ve habere uygun görsel; yoksa görselsiz
      const arka = el("div", "slayt-arka");
      if (gh) { const img = document.createElement("img"); img.src = (window.AKTAR || ((u) => u))(gh.gorsel, 1400); img.alt = ""; img.loading = n ? "lazy" : "eager"; img.referrerPolicy = "no-referrer"; img.style.objectPosition = gh.odak || "50% 25%"; img.onerror = () => img.remove(); arka.appendChild(img);
        if (gh.atif) { const kr = el("a", "kredi", (window.DIL === "en" ? "Photo: " : "Fotoğraf: ") + gh.atif); if (gh.sayfa) { kr.href = gh.sayfa; kr.target = "_blank"; kr.rel = "noopener"; } arka.appendChild(kr); }
        else arka.appendChild(el("span", "kredi", "Görsel: " + kaynaklar[gh.kaynak].ad)); }
      sl.appendChild(arka);
      const ic = el("div", "slayt-ic");
      ic.appendChild(el("span", "slayt-sayi", (n + 1) + " / " + liste.length + " · " + kp.toplam + " kaynak · son " + once(o.son)));
      ic.appendChild(el("h3", null, OB(o)));
      if (ON(o)) ic.appendChild(el("p", null, ON(o).length > 220 ? ON(o).slice(0, 217) + "…" : ON(o)));
      // Sade özet: kaç bölge yayını, kaç İsrail/Batı yayını yazdı (ayrıntılar haber sayfasında)
      const kk = kp.kamp || {}, en = window.DIL === "en";
      const bolgeN = ["Filistin", "Arap dünyası", "İran", "Yemen", "Türkiye"].reduce((t, x) => t + (kk[x] || 0), 0);
      const disN = ["İsrail", "Batı"].reduce((t, x) => t + (kk[x] || 0), 0);
      const sat = el("p", "slayt-kim");
      sat.appendChild(el("b", null, (en ? "Regional press " : "Bölge basını ") + bolgeN));
      sat.appendChild(document.createTextNode(" · "));
      sat.appendChild(el("b", null, (en ? "Israeli & Western press " : "İsrail ve Batı basını ") + disN));
      if (!disN && bolgeN >= 3) sat.appendChild(el("span", "slayt-sessiz", en ? "Not in the Israeli and Western outlets we can read" : "İzlediğimiz İsrail ve Batı yayınlarında yok"));
      ic.appendChild(sat);
      // tek düğme: haber sayfası önce haberi anlatır, kim nasıl yazdı altında
      const b = el("a", "slayt-dugme slayt-haber", en ? "Read the story →" : "Haberi oku →"); b.href = "haber.html?o=" + encodeURIComponent(o.id);
      ic.appendChild(b);
      sl.appendChild(ic);
      iz.appendChild(sl);
    });
    cerceve.append(iz, geri, ileri);
    kutu.appendChild(cerceve);
    const noktalar = el("div", "slayt-noktalar"); noktalar.setAttribute("role", "tablist");
    liste.forEach((o, n) => {
      const d = el("button"); d.type = "button"; d.setAttribute("role", "tab");
      d.setAttribute("aria-label", (n + 1) + ". olay: " + OB(o)); d.title = OB(o);
      d.appendChild(el("span", "nokta-ic"));
      d.addEventListener("click", () => git(n, true));
      noktalar.appendChild(d);
    });
    kutu.appendChild(noktalar);
    const isaretle = () => {
      [...noktalar.children].forEach((d, j) => d.setAttribute("aria-current", j === slaytNo));
      geri.disabled = false; ileri.disabled = false;
    };
    let kendim = 0; // kendi kaydırmamız sürerken kaydırma olayı seçimi geri almasın
    const git = (n, el_) => {
      slaytNo = (n + liste.length) % liste.length;
      kendim = Date.now();
      iz.scrollTo({ left: slaytNo * iz.clientWidth, behavior: AZ_HAREKET ? "auto" : "smooth" });
      isaretle();
      if (el_) yeniden();
    };
    geri.onclick = () => git(slaytNo - 1, true); ileri.onclick = () => git(slaytNo + 1, true);
    iz.addEventListener("scroll", () => {
      if (Date.now() - kendim < 700) return;
      const n = Math.round(iz.scrollLeft / Math.max(1, iz.clientWidth));
      if (n !== slaytNo && n >= 0 && n < liste.length) { slaytNo = n; isaretle(); }
    }, { passive: true });
    kutu.onkeydown = (e) => { if (e.key === "ArrowLeft") { e.stopPropagation(); git(slaytNo - 1, true); } if (e.key === "ArrowRight") { e.stopPropagation(); git(slaytNo + 1, true); } };
    let dur = false;
    kutu.addEventListener("mouseenter", () => (dur = true)); kutu.addEventListener("mouseleave", () => (dur = false));
    kutu.addEventListener("focusin", () => (dur = true)); kutu.addEventListener("focusout", () => (dur = false));
    const yeniden = () => { clearInterval(slaytZaman); if (!AZ_HAREKET && liste.length > 1) slaytZaman = setInterval(() => { if (!dur && !document.hidden) git(slaytNo + 1); }, 7000); };
    slaytNo = Math.min(slaytNo, liste.length - 1);
    requestAnimationFrame(() => { iz.scrollLeft = slaytNo * iz.clientWidth; isaretle(); });
    yeniden();
  }

  // ---------------------------------------------------- analizler: haberin aktarımından çok yorum ve inceleme
  // Sabit yerler: 1. Yakın Doğu Haber, 2. Haaretz, 3. Al-Akhbar (Arapça ya da İngilizce), her birinin en yeni analizi
  // (son 72 saatte yoksa son 14 günün en yenisi; hiç analiz yoksa bölgeyle ilgili en yeni yazısı). Kalan yerlerde her yayından en çok bir analiz.
  const ANALIZ_SABIT = [[71], [19], [1, 2]];
  function analizCiz() {
    const kutu = $("analizler"); kutu.innerHTML = "";
    const uygun = (h, gun) => h.nitelik === "analiz" && h.ilgili && !h.atla && kaynaklar[h.kaynak] && dk(h.tarih) < gun * 24 * 60
      && (bolge === "Tümü" || (kaynaklar[h.kaynak].kamp || kaynaklar[h.kaynak].bolge) === bolge);
    const sira = (a, b) => (!!OZ(b) - !!OZ(a)) || (a.tarih < b.tarih ? 1 : -1);
    const sabitId = new Set(ANALIZ_SABIT.flat());
    const liste = [];
    ANALIZ_SABIT.forEach((idler) => {
      const aday = haberler.filter((h) => idler.includes(+h.kaynak));
      // Yayının analiz olarak işaretlenmiş yazısı yoksa bölgeyle ilgili en yeni yazısı: yer hep o yayına ayrılı kalır
      const ilgiliSon = (x) => x.ilgili && !x.atla && kaynaklar[x.kaynak] && dk(x.tarih) < 3 * 24 * 60;
      const h = aday.filter((x) => uygun(x, 3)).sort(sira)[0] || aday.filter((x) => uygun(x, 14)).sort((a, b) => (a.tarih < b.tarih ? 1 : -1))[0]
        || aday.filter(ilgiliSon).sort(sira)[0];
      if (h) liste.push(h);
    });
    const gorulen = new Set();
    haberler.filter((h) => uygun(h, 3) && !sabitId.has(+h.kaynak))
      .sort((a, b) => (!!kaynaklar[b.kaynak].oncelik - !!kaynaklar[a.kaynak].oncelik) || sira(a, b))
      .forEach((h) => { if (liste.length < 12 && !gorulen.has(h.kaynak)) { gorulen.add(h.kaynak); liste.push(h); } });
    kutu.hidden = !liste.length || !!olaySec || sadeceAnaliz;
    if (kutu.hidden) return;
    const ust = el("div", "slayt-ust");
    const bh = el("h2", "bolum", "Analizler"); bh.appendChild(el("span", "bolum-ek", " · olayların ötesine bakan yazılar")); ust.appendChild(bh);
    const tum = el("button", "kapat-olay", "Tümünü gör →"); tum.type = "button"; tum.onclick = () => { $("fAnaliz").checked = true; sadeceAnaliz = true; kac = SAYFA; ciz(true); };
    ust.appendChild(tum); kutu.appendChild(ust);
    const iz = el("div", "analiz-serit");
    liste.forEach((h) => {
      const k = kaynaklar[h.kaynak];
      const a = el("article", "analiz-kart" + (k.oncelik ? " oncelikli" : ""));
      const u = el("div", "kart-ust"); u.appendChild(avatar(k));
      const kim = el("div", "kim"); kim.appendChild(el("span", "ad", k.ad)); kim.appendChild(el("span", "yer", k.sehir + " · " + once(h.tarih))); u.appendChild(kim);
      a.appendChild(u);
      if (BT(h)) a.appendChild(el("h3", null, BT(h)));
      else { const b = el("h3", "orj", h.baslik_orj); b.dir = "auto"; b.lang = k.dil; a.appendChild(b); }
      if (OZ(h)) a.appendChild(OZP(h));
      else a.appendChild(el("p", "cevirisiz", "Türkçe özet sırada"));
      const e = el("div", "eylemler");
      const git = el("a", "eylem ana", "Yazıyı oku ↗"); git.href = h.url; git.target = "_blank"; git.rel = "noopener"; e.appendChild(git);
      a.appendChild(e);
      // Kartın herhangi bir yerine tıklamak yazıyı kaynağında açar (sürükleme sonrası tıklama yutulur)
      a.addEventListener("click", (ev) => { if (!ev.target.closest("a") && /^https?:\/\//.test(h.url)) window.open(h.url, "_blank", "noopener"); });
      iz.appendChild(a);
    });
    kutu.appendChild(iz);
    surukle(iz);
  }

  // Yatay şeridi fareyle kartın gövdesinden tutup kaydırma (dokunmatikte tarayıcı zaten kaydırır).
  // Sürükleme olduysa ardından gelen tıklama yutulur: kart açılmaz, bağlantı açılmaz.
  function surukle(iz) {
    let x0 = 0, s0 = 0, basili = false, kaydi = false;
    iz.addEventListener("dragstart", (e) => e.preventDefault());
    iz.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      basili = true; kaydi = false; x0 = e.clientX; s0 = iz.scrollLeft;
    });
    iz.addEventListener("pointermove", (e) => {
      if (!basili) return;
      const dx = e.clientX - x0;
      if (!kaydi && Math.abs(dx) > 5) { kaydi = true; iz.classList.add("suruk"); try { iz.setPointerCapture(e.pointerId); } catch (_) {} }
      if (kaydi) { iz.scrollLeft = s0 - dx; e.preventDefault(); }
    });
    const birak = () => {
      if (!basili) return; basili = false;
      if (kaydi) {
        iz.classList.remove("suruk");
        const yut = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
        iz.addEventListener("click", yut, { capture: true, once: true });
        setTimeout(() => iz.removeEventListener("click", yut, { capture: true }), 50);
      }
    };
    iz.addEventListener("pointerup", birak);
    iz.addEventListener("pointercancel", birak);
    iz.addEventListener("lostpointercapture", birak);
  }

  // ---------------------------------------------------- olay ayrıntısı: kim nasıl yazdı
  function olayAyrinti(o) {
    const b = el("div", "olay-baslik");
    const kp = kapsama(o);
    const ust = el("div", "olay-ust");
    ust.appendChild(el("span", "olay-sayi", kp.toplam + " kaynak · " + o.haberler.length + " haber"));
    const kap = el("button", "kapat-olay", "Akışa dön ✕"); kap.type = "button"; kap.onclick = akisaDon;
    ust.appendChild(kap); b.appendChild(ust);
    b.appendChild(el("h2", null, OB(o)));
    const ilkH = haberIdx[o.haberler[o.haberler.length - 1]];
    // Gecikme: İsrail ve Batı basınının ilk haberi bölge basınının ilk haberinden ne kadar sonra geldi?
    {
      const DIS_K = new Set(["İsrail", "Batı"]), IC_K = new Set(["Filistin", "Arap dünyası", "İran", "Yemen", "Türkiye"]);
      let ic = null, ds = null;
      o.haberler.forEach((i) => { const h = haberIdx[i], k = h && kaynaklar[h.kaynak]; if (!k) return; const t = Date.parse(h.tarih), c = kampAd(k);
        if (IC_K.has(c) && (ic == null || t < ic)) ic = t; if (DIS_K.has(c) && (ds == null || t < ds)) ds = t; });
      let metin = null;
      if (ic != null && ds == null) metin = "İzlediğimiz İsrail ve Batı yayınlarında bu olay henüz yok.";
      else if (ic != null && ds != null) { const sa = (ds - ic) / 36e5;
        metin = Math.abs(sa) < 0.25 ? "İki taraf da aynı saatlerde yazdı." : sa > 0 ? "İsrail ve Batı basını " + (sa < 1 ? Math.round(sa * 60) + " dakika" : sa.toLocaleString(YR, { maximumFractionDigits: 1 }) + " saat") + " sonra yazdı."
          : "İsrail ve Batı basını bölge basınından " + (-sa < 1 ? Math.round(-sa * 60) + " dakika" : (-sa).toLocaleString(YR, { maximumFractionDigits: 1 }) + " saat") + " önce yazdı."; }
      if (metin) b.appendChild(el("p", "ilk-haber gecikme", "⏱ " + metin));
    }
    if (ilkH && kaynaklar[ilkH.kaynak]) b.appendChild(el("p", "ilk-haber", "İlk yazan: " + kaynaklar[ilkH.kaynak].ad + " · " + new Date(ilkH.tarih).toLocaleString(YR, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })));
    const mat = bakisMatrisi(o, false); if (mat) b.appendChild(mat);
    // Anlatım farkları: yayınların genel çizgisi değil, bu haberde ne yaptıkları (dayanak, fail, bağlam, rakam, kelime)
    const an = o.anlatim || {};
    const anIds = o.haberler.filter((i) => an[i] && haberIdx[i] && kaynaklar[haberIdx[i].kaynak]);
    if (anIds.length >= 2) {
      const kutu = el("div", "anlatim");
      kutu.appendChild(el("h3", null, "Anlatım farkları"));
      if (o.fark === false) kutu.appendChild(el("p", "anlatim-ozet", "Fark yok. " + (o.ortak || "Yayınlar olayı aynı dayanakla ve benzer dille veriyor.")));
      else {
        const say = (f) => anIds.filter(f).length, ad = (i) => kaynaklar[haberIdx[i].kaynak].ad;
        const satir = [];
        const acik = say((i) => an[i].fail === "acik"), edil = say((i) => an[i].fail === "edilgen");
        if (acik && edil) satir.push(["Fail", acik + " yayın faili açıkça yazdı; " + edil + " yayın edilgen dil kullandı (" + anIds.filter((i) => an[i].fail === "edilgen").map(ad).join(", ") + ")."]);
        else if (edil) satir.push(["Fail", "Bütün yayınlar edilgen dil kullandı: faili yazan yok."]);
        const dy = {}; anIds.forEach((i) => { const d = an[i].dayanak; if (d) (dy[d] = dy[d] || []).push(ad(i)); });
        const dk = Object.keys(dy); if (dk.length) satir.push(["Dayanak", dk.length === 1 ? "Hepsi: " + dk[0] + "." : dk.map((d) => d + " (" + dy[d].length + ")").join(" · ")]);
        const bg = say((i) => an[i].baglam === true); if (bg && bg < anIds.length) satir.push(["Bağlam", anIds.length + " yayından " + bg + " tanesi işgal, abluka ya da öncesi gibi bir bağlam verdi."]);
        const grupla = (alan) => { const g = {}; anIds.forEach((i) => { const v = an[i][alan]; if (!v) return; g[v] = g[v] || []; if (!g[v].includes(ad(i))) g[v].push(ad(i)); }); return g; };
        const yaz2 = (g, t) => Object.entries(g).map(([d, v]) => (t ? "“" + d + "”" : d) + ": " + v.slice(0, 3).join(", ") + (v.length > 3 ? " +" + (v.length - 3) : "")).join(" · ");
        const rk = Object.fromEntries(Object.entries(grupla("rakam")).filter(([d]) => /\p{L}/u.test(d))), rkS = Object.keys(rk).length; if (rkS) satir.push(["Rakam", rkS === 1 ? "Hepsi aynı rakamı verdi: " + Object.keys(rk)[0] + "." : yaz2(rk, false)]);
        const kl = Object.fromEntries(Object.entries(grupla("kelime")).sort((a, b) => b[1].length - a[1].length).slice(0, 4)); if (Object.keys(kl).length > 1) satir.push(["Kelime", yaz2(kl, true)]);
        if (o.ortak) kutu.appendChild(el("p", "anlatim-ozet", o.ortak));
        const dl = el("dl", "anlatim-liste");
        satir.forEach(([b2, t]) => { dl.appendChild(el("dt", null, b2)); dl.appendChild(el("dd", null, t)); });
        if (satir.length) kutu.appendChild(dl);
        else kutu.appendChild(el("p", "anlatim-ozet", "Dayanak, fail, bağlam ve rakam bakımından belirgin bir fark yok."));
      }
      b.appendChild(kutu);
    }
    if (ON(o)) { const n = el("p", "cerceve"); n.appendChild(el("b", null, "Kaynaklar nasıl anlattı: ")); n.append(ON(o)); b.appendChild(n); }
    // kaynak kaynak liste, bölge grubuna göre
    const gruplar = {};
    o.haberler.forEach((i) => { const h = haberIdx[i]; const k = h && kaynaklar[h.kaynak]; if (!k) return; (gruplar[kampAd(k)] = gruplar[kampAd(k)] || []).push(h); });
    Object.keys(KAMP_RENK).concat(Object.keys(gruplar).filter((g) => !KAMP_RENK[g])).filter((g) => gruplar[g]).forEach((g) => {
      const sec = el("section", "kim-grup");
      const hb = el("h3"); const nk = el("i"); nk.style.background = KAMP_RENK[g] || "#8d969e"; hb.appendChild(nk); hb.append(g); sec.appendChild(hb);
      gruplar[g].forEach((h) => {
        const k = kaynaklar[h.kaynak];
        const r = el("div", "kim-satir");
        const a = avatar(k); r.appendChild(a);
        const ic = el("div", "kim-ic");
        const ad = el("div", "kim-ad"); if (bayrakHTML(k)) ad.insertAdjacentHTML("afterbegin", bayrakHTML(k)); ad.append(k.ad); if (ROZETLI[k.tur] || k.bagli) ad.appendChild(el("span", "rozet sahip", rozetMetni(k))); ad.appendChild(el("span", "kim-bolge", kampAd(k))); ic.appendChild(ad);
        ic.appendChild(el("div", "kim-baslik", BT(h) || h.baslik_orj));
        if (BT(h) && h.baslik_orj) { const oz = el("div", "kim-ozgun", h.baslik_orj); oz.dir = "auto"; oz.lang = k.dil; ic.appendChild(oz); }
        const bv = o.bakislar && o.bakislar[h.id];
        if (bv) { const c = el("span", "bakis-cip", BAKIS[bv]); c.style.background = BAKIS_RENK[bv]; ad.appendChild(c); }
        const y = OY(o, h.id); if (y) ic.appendChild(el("div", "kim-yorum", y));
        const a2 = an[h.id];
        if (a2) {
          const cp = el("div", "anlatim-cipler");
          if (a2.dayanak) cp.appendChild(el("span", null, "Dayanak: " + a2.dayanak));
          if (a2.fail === "acik") cp.appendChild(el("span", "iyi", "Fail açık"));
          if (a2.fail === "edilgen") cp.appendChild(el("span", "kotu", "Edilgen dil"));
          if (a2.baglam === true) cp.appendChild(el("span", "iyi", "Bağlam var"));
          if (a2.rakam) cp.appendChild(el("span", null, a2.rakam));
          if (a2.kelime) { const kw = el("span", null, "“" + a2.kelime + "”"); kw.dir = "auto"; cp.appendChild(kw); }
          ic.appendChild(cp);
        }
        const l = el("a", "kim-bag", (h.gnews ? "Kaynağa git (Google Haberler üzerinden)" : "Kaynağa git") + " ↗"); l.href = h.url; l.target = "_blank"; l.rel = "noopener"; ic.appendChild(l);
        r.appendChild(ic); sec.appendChild(r);
      });
      b.appendChild(sec);
    });
    b.appendChild(el("p", "olay-uyari", "Çerçeve notu, anlatım farkları ve kaynak betimlemeleri başlıklar ve özetler karşılaştırılarak yapay zekâyla çıkarılır; haberlerin tamamı için kaynaklara git. Yayınların genel çizgisi Kaynaklar sayfasında."));
    return b;
  }

  // Son haberler: tek tek, tam cümleyle; her biri yukarıdan aşağı devrilerek gelir. Okları ve kendiliğinden geçişi var.
  let seritZaman = null;
  function seritCiz() {
    const sd = (h) => kaynaklar[h.kaynak] && kaynaklar[h.kaynak].son_dakika;
    const son = [...haberler.filter((h) => sd(h) && !h.atla && dk(h.tarih) < 180).slice(0, 8),
                 ...haberler.filter((h) => !sd(h) && h.ilgili && !h.atla && dk(h.tarih) < 90)].slice(0, 16);
    const s = $("serit"); s.hidden = !son.length;
    const ic = $("seritIc"); ic.innerHTML = "";
    clearInterval(seritZaman);
    if (!son.length) { document.documentElement.style.setProperty("--serit", "0px"); return; }
    // tek cümle: masanın özeti varsa ilk cümlesi (yayının kendi spotu değil), yoksa başlık
    const cumle = (h) => {
      const oz = !h.ozet_spot && OZ(h);
      const ilk = oz ? String(oz).split(/(?<=[.!?])\s+/)[0] : "";
      return (ilk && ilk.length >= 40 && ilk.length <= 240) ? ilk : (BT(h) || h.baslik_orj);
    };
    const ogeler = son.map((h) => {
      const a = el("a", "serit-oge"); a.href = "#h-" + h.id;
      const ust = el("span", "serit-kim");
      ust.appendChild(el("b", null, kaynaklar[h.kaynak] ? kaynaklar[h.kaynak].ad : ""));
      ust.appendChild(el("time", null, once(h.tarih)));
      a.appendChild(ust);
      const t = el("span", "serit-cumle", cumle(h)); if (!BT(h) && !OZ(h)) t.dir = "auto"; a.appendChild(t);
      return a;
    });
    let i = 0;
    const sira = el("span", "serit-sira");
    const goster = (yeni, yon) => {
      const eski = ic.querySelector(".serit-oge.on");
      const o = ogeler[yeni];
      o.classList.remove("cik", "gir", "gir-yukari"); o.classList.add("on", yon < 0 ? "gir-yukari" : "gir");
      ic.appendChild(o);
      if (eski && eski !== o) { eski.classList.remove("on", "gir", "gir-yukari"); eski.classList.add(yon < 0 ? "cik-yukari" : "cik"); setTimeout(() => eski.remove(), 600); }
      sira.textContent = (yeni + 1) + " / " + ogeler.length;
      i = yeni;
    };
    const ileri = (d) => goster((i + d + ogeler.length) % ogeler.length, d);
    const dug = s.querySelector(".serit-dugmeler") || (() => {
      const k = el("div", "serit-dugmeler");
      const g = el("button", "serit-geri", "↑"); g.type = "button"; g.setAttribute("aria-label", DL === "tr" ? "Önceki haber" : "Previous");
      const n = el("button", "serit-ileri", "↓"); n.type = "button"; n.setAttribute("aria-label", DL === "tr" ? "Sonraki haber" : "Next");
      k.appendChild(g); k.appendChild(sira); k.appendChild(n); s.appendChild(k); return k;
    })();
    if (!dug.contains(sira)) dug.replaceChild(sira, dug.querySelector(".serit-sira"));
    dug.querySelector(".serit-geri").onclick = () => { ileri(-1); basla(); };
    dug.querySelector(".serit-ileri").onclick = () => { ileri(1); basla(); };
    let dur = false;
    s.onmouseenter = s.onfocusin = () => { dur = true; };
    s.onmouseleave = s.onfocusout = () => { dur = false; };
    const basla = () => { clearInterval(seritZaman); if (ogeler.length > 1) seritZaman = setInterval(() => { if (!dur && !document.hidden) ileri(1); }, 6500); };
    goster(0, 1); basla();
    document.documentElement.style.setProperty("--serit", s.offsetHeight + "px");
  }

  function haberCiz(h) {
    const k = kaynaklar[h.kaynak];
    const kart = el("article", "haber"); kart.dataset.id = h.id;
    kart.appendChild(gorselCiz(h, k));
    const g = el("div", "govde");
    const ust = el("div", "kart-ust");
    ust.appendChild(avatar(k));
    const kim = el("div", "kim");
    const adEl = el("a", "ad", k.ad); adEl.href = window.ZBSHesap ? window.ZBSHesap.profil(k.id) : "#";
    if (bayrakHTML(k)) adEl.insertAdjacentHTML("afterbegin", bayrakHTML(k));
    kim.appendChild(adEl);
    const yer = el("span", "yer", k.sehir + " · ");
    const z = el("time", null, once(h.tarih)); z.dateTime = h.tarih; z.title = new Date(h.tarih).toLocaleString(YR); yer.appendChild(z);
    kim.appendChild(yer); ust.appendChild(kim);
    const roz = el("div", "rozetler");
    if (dk(h.tarih) < 30 && !k.son_dakika) roz.appendChild(el("span", "rozet yeni", "YENİ"));
    if (k.resmi_grup) roz.appendChild(el("span", "rozet aciklama", k.resmi_grup + " açıklaması"));
    if (k.son_dakika && dk(h.tarih) < 120) roz.appendChild(el("span", "rozet yeni", "SON DAKİKA"));
    if (h.nitelik === "analiz") roz.appendChild(el("span", "rozet analiz", "Analiz"));
    if (h.telegram) roz.appendChild(el("span", "rozet tg", /instagram\.com/.test(h.url) ? "Instagram" : "Telegram"));
    if (ROZETLI[k.tur] || k.bagli) roz.appendChild(el("span", "rozet sahip", rozetMetni(k)));
    ust.appendChild(roz);
    g.appendChild(ust);
    const dg = dogrulama[h.id];
    if (dg && DOG_AD[dg.tur]) {
      const d = el("div", "dogrulama " + dg.tur);
      d.appendChild(el("b", null, DOG_AD[dg.tur]));
      if (dg.aciklama) d.appendChild(el("span", null, dg.aciklama));
      (dg.kanit || []).forEach((u, i) => {
        if (!/^https?:\/\//.test(u)) return;
        const a = el("a", null, (i ? "Kanıt " + (i + 1) : "Kanıt") + " ↗"); a.href = u; a.target = "_blank"; a.rel = "noopener nofollow";
        a.addEventListener("click", (e) => e.stopPropagation()); d.appendChild(a);
      });
      g.appendChild(d);
    }
    if (BT(h)) {
      g.appendChild(el("h2", null, BT(h)));
      if (OZ(h)) g.appendChild(OZP(h));
      if (h.ceviri_tr && DL === "tr") {
        const d = document.createElement("details"); d.className = "ceviri";
        d.appendChild(el("summary", null, "Açıklamanın tam çevirisi"));
        // [[ATLANDI: …]] : çevrilmeyen cümle; kapalı bir kutuda, dokununca özgün dilinde açılır
        h.ceviri_tr.split(/\n+/).forEach((par) => {
          if (!par.trim()) return;
          const p = el("p");
          par.split(/(\[\[ATLANDI:[\s\S]*?\]\]|\[sivillere şiddet çağrısı içeren bölüm çevrilmedi\])/).forEach((x) => {
            const m = /^\[\[ATLANDI:([\s\S]*?)\]\]$/.exec(x);
            if (m || x.startsWith("[sivillere")) {
              const b = el("button", "atlandi"); b.type = "button";
              b.appendChild(el("span", "atlandi-ust", "Çevrilmedi: sivillere şiddet çağrısı içeriyor" + (m ? " · özgün metni görmek için dokun" : "")));
              if (m) { const o = el("span", "atlandi-ozgun", m[1].trim()); o.dir = "auto"; b.appendChild(o); }
              b.onclick = (e) => { e.stopPropagation(); if (m) b.classList.toggle("acik"); };
              p.appendChild(b);
            } else if (x) p.append(x);
          });
          d.appendChild(p);
        });
        d.appendChild(el("p", "ceviri-not", (k.resmi_grup || k.ad) + "’nin kendi metninin yapay zekâ ile yapılmış çevirisi. Silah taşımayan sivillerin öldürülmesine çağıran ya da bunu kutlayan cümleler çevrilmez; kapalı kutuda özgün dilinde durur."));
        d.addEventListener("click", (e) => e.stopPropagation());
        g.appendChild(d);
      }
    } else {
      const b = el("h2", "orj", h.baslik_orj); b.dir = "auto"; b.lang = k.dil; g.appendChild(b);
      g.appendChild(el("span", "cevirisiz", (DIL[k.dil] || k.dil) + " · " + (DL === "en" ? "not translated" : "çevrilmedi")));
    }
    if (h.etiket && h.etiket.length) {
      const et = el("div", "etiketler");
      h.etiket.forEach((t) => { const b = el("button", "etiket", "#" + t); b.type = "button"; b.onclick = () => { konu = t; kac = SAYFA; ciz(true); }; et.appendChild(b); });
      g.appendChild(et);
    }
    const o = h.olay && olayHarita[h.olay];
    const ey = el("div", "eylemler");
    // Telegram duyurusu yayının sitesindeki habere bağlandıysa önce site bağlantısı
    const web = h.web && /^https?:\/\//.test(h.web.url) ? h.web.url : null;
    if (web) {
      ey.appendChild(eylem(k.ad + " sitesinde oku ↗", web, "ana"));
      ey.appendChild(eylem("Telegram duyurusu ↗", h.url));
    } else ey.appendChild(eylem(h.telegram ? "Telegram’da aç ↗" : h.gnews ? "Kaynağa git (Google Haberler üzerinden) ↗" : "Kaynağa git ↗", h.url, "ana"));
    if (!h.gnews) {
      if (h.arsiv) ey.appendChild(eylem("Arşivlendi ✓", h.arsiv, "arsivli"));
      else ey.appendChild(eylem("Wayback’e kaydet", "https://web.archive.org/save/" + (web || h.url)));
    }
    ey.appendChild(paylasDugme(h));
    if (window.ZBSHesap) { const hb = el("a", "eylem hata-bildir", "Hata bildir"); hb.href = window.ZBSHesap.hataBildir(h, k.ad); hb.title = "Bu haberde bir yanlış mı var? Bize yaz"; ey.appendChild(hb); }
    g.appendChild(ey);
    // süren bir dosyanın parçasıysa: "Dosya: İran-ABD savaşı › Hürmüz" (site/dosya-serit.js)
    const dsat = window.DosyaSatir && window.DosyaSatir.satir([h]); if (dsat) g.appendChild(dsat);
    // Kartın en altında kendi haber sayfamıza giden geniş düğme (kim nasıl yazdı, karşılaştırma, grafikler)
    const sb = el("a", "kart-sayfa"); sb.href = sayfaYolu(h);
    if (o && o.kaynak_sayisi > 1) {
      sb.classList.add("olayli");
      sb.appendChild(el("b", null, "Kim nasıl yazdı"));
      sb.appendChild(el("span", null, o.kaynak_sayisi + " yayının karşılaştırması · Alboroto analizi"));
    } else {
      sb.appendChild(el("b", null, "Alboroto sayfasında oku"));
      sb.appendChild(el("span", null, "Özet, bağlam ve kaynak bilgisi"));
    }
    sb.appendChild(el("i", null, "→"));
    g.appendChild(sb);
    kart.appendChild(g);
    // Kartın gövdesine dokunmak haberi kaynağında açar (analiz kartlarıyla aynı); metin seçerken açılmaz
    kart.addEventListener("click", (e) => {
      if (e.target.closest("a,button,details,summary,input,label")) return;
      if (String(window.getSelection && window.getSelection()).trim()) return;
      aktifEt(h.id, true);
      if (/^https?:\/\//.test(h.url)) window.open(h.url, "_blank", "noopener");
    });
    let ust_ = null;
    kart.addEventListener("mouseenter", () => { clearTimeout(ust_); ust_ = setTimeout(() => aktifEt(h.id), 350); });
    kart.addEventListener("mouseleave", () => clearTimeout(ust_));
    return kart;
  }

  // ---------------------------------------------------- etkin kart ve harita takibi
  function aktifEt(id, zorla) {
    if (id === aktifId && !zorla) return;
    aktifId = id;
    document.querySelectorAll(".haber.aktif").forEach((x) => x.classList.remove("aktif"));
    const kart = document.querySelector('.haber[data-id="' + id + '"]'); if (kart) kart.classList.add("aktif");
    const h = haberler.find((x) => x.id === id); const k = h && kaynaklar[h.kaynak];
    if (k && !SABIT_ZEMIN) haritaCiz(suz());
  }

  let sonGozcu = null;
  function sonrakiYukle() {
    if (sonGozcu) sonGozcu.disconnect();
    const son = $("akis").querySelector(".nota-son");
    if (!son || !("IntersectionObserver" in window)) return;
    sonGozcu = new IntersectionObserver((g) => { if (g[0].isIntersecting) { kac += SAYFA; ciz(false, true); } }, { rootMargin: "600px" });
    sonGozcu.observe(son);
  }

  // Ekranın altında kalan kartlar, kaydırıp görünür olunca yumuşakça yukarı kayarak gelsin
  let belirtici = null;
  function belirt() {
    if (AZ_HAREKET || !("IntersectionObserver" in window)) return;
    if (belirtici) belirtici.disconnect();
    belirtici = new IntersectionObserver((g) => g.forEach((x) => {
      if (x.isIntersecting) { x.target.classList.add("gir"); x.target.classList.remove("bekle"); belirtici.unobserve(x.target); }
    }), { rootMargin: "0px 0px -40px 0px" });
    const alt = window.innerHeight;
    document.querySelectorAll("#akis .haber:not(.goruldu)").forEach((k) => {
      k.classList.add("goruldu");
      if (k.getBoundingClientRect().top > alt) { k.classList.add("bekle"); belirtici.observe(k); }
    });
  }

  // Telefonda Instagram gönderisi gibi: aynı yayının aynı saat dilimindeki haberleri tek gönderide, sağa kaydırarak.
  // Analizler 6 saatlik dilimlerde ayrı bir "Analiz ve görüş" gönderisinde. Masaüstünde akış olduğu gibi kalır.
  const GRUP = { haberDk: 60, analizSaat: 6 };
  const telefon = () => window.matchMedia("(max-width:700px)").matches;
  function grupla(xs) {
    const birim = [], yer = {};
    xs.forEach((h) => {
      const t = Date.parse(h.tarih);
      const anahtar = h.nitelik === "analiz" ? "a:" + Math.floor(t / (GRUP.analizSaat * 36e5)) : h.kaynak + ":" + Math.floor(t / (GRUP.haberDk * 6e4));
      if (anahtar in yer) birim[yer[anahtar]].push(h); else { yer[anahtar] = birim.length; birim.push([h]); }
    });
    return birim;
  }
  function saatAraligi(xs, saat) {
    const t = Math.floor(Date.parse(xs[0].tarih) / (saat * 36e5)) * saat * 36e5, f = (x) => new Date(x).toLocaleTimeString(YR, { hour: "2-digit", minute: "2-digit" });
    return f(t) + "–" + f(t + saat * 36e5);
  }
  function grupKart(xs) {
    const EN = window.DIL === "en", analiz = xs[0].nitelik === "analiz", k0 = kaynaklar[xs[0].kaynak];
    const g = el("section", "grup-kart" + (analiz ? " grup-analiz" : "")); g.setAttribute("aria-roledescription", "carousel");
    const ust = el("div", "gk-ust");
    if (analiz) ust.append(el("span", "gk-etiket", EN ? "Analysis & opinion" : "Analiz ve görüş"), el("span", "gk-ara", saatAraligi(xs, GRUP.analizSaat) + " · " + xs.length + (EN ? " pieces" : " yazı")));
    else ust.append(el("span", "gk-etiket", k0.ad), el("span", "gk-ara", saatAraligi(xs, GRUP.haberDk / 60) + " · " + xs.length + (EN ? " stories" : " haber")));
    const sahne = el("div", "gk-sahne");
    xs.forEach((h) => { const a = haberCiz(h); if (bilinen && !bilinen.has(h.id)) a.classList.add("taze"); sahne.appendChild(a); });
    const noktalar = el("div", "gk-noktalar"); xs.forEach((_, i) => noktalar.appendChild(el("i", i ? "" : "on")));
    sahne.addEventListener("scroll", () => requestAnimationFrame(() => {
      const i = Math.round(sahne.scrollLeft / Math.max(1, sahne.clientWidth));
      [...noktalar.children].forEach((n, j) => n.classList.toggle("on", j === i));
    }), { passive: true });
    ust.appendChild(noktalar); g.append(ust, sahne);
    return g;
  }

  // Haberlerin arasında tutuklu hekim kartı: Dr. Hüsam Ebu Safiye (27 Aralık 2024'ten bu yana)
  function sayacKartDis() {
    const EN = window.DIL === "en";
    const a = el("a", "sayac-kart"); a.href = "ebu-safiye.html";
    a.append(el("span", "sk-ust", EN ? "Detained doctor · since 27 December 2024" : "Tutuklu hekim · 27 Aralık 2024'ten beri"), el("strong", null, EN ? "Dr. Hussam Abu Safiya" : "Dr. Hüsam Ebu Safiye"),
      el("span", "sk-alt", EN ? "Director of Kamal Adwan Hospital. No charge, no trial, tortured." : "Kemal Advan Hastanesi Başhekimi. Suçlama yok, yargılama yok, işkence var."),
      el("i", null, EN ? "His story →" : "Hikâyesi →"), kartPaylas(EN ? "Dr. Hussam Abu Safiya" : "Dr. Hüsam Ebu Safiye", new URL("ebu-safiye.html", location.href).href));
    return a;
  }
  // ---------------------------------------------------- telefon destesi (site/deste.js)
  // Her birim tam bir ekran: dikey kaydırma sonraki konu, yatay kaydırma aynı konunun içi. Deste son 24 saatle sınırlı ve
  // biter; her 12 konuda bir durak kartı gelir. Sıra olay önemi, güncellik ve yayın çeşitliliğiyle kurulur.
  const desteAcik = true; let desteImza = null, desteYeni = 0, kismiVeri = false, desteKismi = false;
  const desteModu = () => telefon() && desteAcik && !!window.ZBSDeste;
  function birim(tur, ek) { const b = el("section", "birim birim-" + tur + (ek ? " " + ek : "")); b.dataset.tur = tur; return b; }
  function birimUst(etiket, sag) { const u = el("div", "b-ust"); u.append(el("span", "b-etiket", etiket)); if (sag) u.append(el("span", "b-sag", sag)); return u; }
  function baslikSec(h) { return BT(h) || h.baslik_en || h.baslik_orj; }
  function saatYaz(t) { return new Date(t).toLocaleTimeString(YR, { hour: "2-digit", minute: "2-digit" }); }
  function yatay(sayfalar, sinif) {
    const s = el("div", "b-sahne" + (sinif ? " " + sinif : "")); sayfalar.forEach((p) => s.appendChild(p));
    const n = el("div", "b-noktalar"); sayfalar.forEach((_, i) => n.appendChild(el("i", i ? "" : "on")));
    s.addEventListener("scroll", () => requestAnimationFrame(() => {
      const i = Math.round(s.scrollLeft / Math.max(1, s.clientWidth)); [...n.children].forEach((x, j) => x.classList.toggle("on", j === i));
    }), { passive: true });
    return [s, sayfalar.length > 1 ? n : el("div", "b-noktalar")];
  }
  function satir(h, buyuk) {
    const k = kaynaklar[h.kaynak], a = el("a", "b-satir" + (buyuk ? " buyuk" : ""));
    a.href = h.web && /^https?:\/\//.test(h.web.url) ? h.web.url : h.url; a.target = "_blank"; a.rel = "noopener nofollow";
    const ust = el("span", "bs-kim"); ust.appendChild(avatar(k, "kucuk"));
    const ad = el("b", null, k.ad); if (bayrakHTML(k)) ad.insertAdjacentHTML("afterbegin", bayrakHTML(k)); ust.appendChild(ad);
    ust.appendChild(el("span", "bs-kamp", kampAd(k))); ust.appendChild(el("time", null, saatYaz(h.tarih)));
    const t = el("span", "bs-baslik", baslikSec(h)); if (!BT(h)) t.dir = "auto";
    a.append(ust, t);
    if (BT(h) && h.baslik_orj && h.baslik_orj !== BT(h)) { const o = el("span", "bs-orj", h.baslik_orj); o.dir = "auto"; o.lang = k.dil; a.appendChild(o); }
    return a;
  }
  function kampSeridi(xs) {
    // kamp başına yayın sayısı (aynı yayının birden çok haberi bir sayılır)
    const kamplar = {}, gorulen = new Set();
    xs.forEach((h) => { if (gorulen.has(h.kaynak)) return; gorulen.add(h.kaynak); const a = kampAd(kaynaklar[h.kaynak]); kamplar[a] = (kamplar[a] || 0) + 1; });
    const top = Object.values(kamplar).reduce((a, b) => a + b, 0), s = el("div", "b-kamplar");
    const cub = el("div", "bk-cubuk"), et = el("div", "bk-etiketler");
    Object.entries(kamplar).sort((a, b) => KAMP_SIRA.indexOf(a[0]) - KAMP_SIRA.indexOf(b[0])).forEach(([ad, n]) => {
      const p = el("i"); p.style.flex = String(n); p.style.background = KAMP_RENK[ad] || "#6b746f"; p.title = ad + ": " + n; cub.appendChild(p);
      const e = el("span"); const d = el("i"); d.style.background = KAMP_RENK[ad] || "#6b746f"; e.append(d, ad + " " + n); et.appendChild(e);
    });
    s.append(cub, et); s.setAttribute("aria-label", top + " haber, " + Object.keys(kamplar).length + " kamp");
    return s;
  }
  // kapak: masaüstündeki gündem slaytı gibi; günün ana hikâyeleri yan yana, dokununca o hikâyenin kartına iner
  const hikayeYeri = new Map();
  function kampSay(xs) {
    const kk = {}, gor_ = new Set();
    xs.forEach((h) => { if (gor_.has(h.kaynak)) return; gor_.add(h.kaynak); const a = kampAd(kaynaklar[h.kaynak]); kk[a] = (kk[a] || 0) + 1; });
    const bolge = ["Filistin", "Arap dünyası", "İran", "Yemen", "Türkiye"].reduce((t, x) => t + (kk[x] || 0), 0);
    const dis = ["İsrail", "İsrail’de muhalif basın", "Batı"].reduce((t, x) => t + (kk[x] || 0), 0);
    return { kk, bolge, dis };
  }
  function kapakBirim(b, sayi) {
    const EN = window.DIL === "en", u = birim("kapak"), t = new Date();
    u.appendChild(birimUst(EN ? "Today's file" : "Bugünün dosyası", t.toLocaleDateString(YR, { day: "numeric", month: "long", weekday: "long" })));
    const bas = el("div", "kp-bas");
    bas.appendChild(el("p", "kp-sayi", (EN ? "Last 24 hours · " : "Son 24 saat · ") + sayi.haber.toLocaleString(YR) + (EN ? " stories from " : " haber, ") + sayi.yayin + (EN ? " outlets" : " yayından")));
    const son = oku("zbs-deste-son"), simdi = Date.now();
    if (son && +son < simdi - 30 * 6e4) {
      const yeni = gor.filter((h) => Date.parse(h.eklendi || h.tarih) > +son).length;
      if (yeni) bas.appendChild(el("p", "kp-yeni", (EN ? yeni + " new since your last visit" : "Son ziyaretinden bu yana " + yeni.toLocaleString(YR) + " yeni haber")));
    }
    sakla("zbs-deste-son", String(simdi));
    u.appendChild(bas);
    const n = b.hikayeler.length;
    const sayfalar = b.hikayeler.map((x, i) => {
      const xs = x.haberler, sl = el("article", "b-sayfa kp-slayt");
      // görsel: gündemin denetlenmiş açık lisanslı görseli, yoksa haberlerden denetimden geçmiş ilk görsel
      const o = x.olay || {}, hg = xs.find((h) => h.gorsel && h.gorsel_ok === true);
      const src = o.gorsel && o.gorsel_atif ? o.gorsel : hg ? hg.gorsel : null;
      const arka = el("div", "kp-arka");
      if (src) {
        const img = document.createElement("img"); img.src = (window.AKTAR || ((v) => v))(src, 900); img.alt = ""; img.loading = i ? "lazy" : "eager";
        img.referrerPolicy = "no-referrer"; img.style.objectPosition = (o.gorsel === src && o.odak) || "50% 30%"; img.onerror = () => img.remove(); arka.appendChild(img);
      } else {
        const y = el("div", "kp-yigin"); [...new Set(xs.map((h) => h.kaynak))].slice(0, 9).forEach((id) => y.appendChild(avatar(kaynaklar[id], "kucuk"))); arka.appendChild(y);
      }
      sl.appendChild(arka);
      const ic = el("div", "kp-ic");
      ic.appendChild(el("span", "kp-no", (i + 1) + " / " + n + " · " + x.yayinSayisi + (EN ? " outlets · " : " yayın · ") + once(new Date(x.son).toISOString())));
      ic.appendChild(el("h2", "kp-slayt-baslik", x.olay ? OB(x.olay) : baslikSec(xs.find((h) => BT(h)) || xs[0])));
      const oz = (x.olay && ON(x.olay)) || OZY(xs);
      if (oz) ic.appendChild(el("p", "kp-oz", oz));
      const kds = window.DosyaSatir && window.DosyaSatir.satir(xs); if (kds) ic.appendChild(kds);
      const ks = kampSay(xs), sat = el("p", "kp-kim");
      sat.append(el("b", null, (EN ? "Regional press " : "Bölge basını ") + ks.bolge), document.createTextNode(" · "), el("b", null, (EN ? "Israeli & Western " : "İsrail ve Batı ") + ks.dis));
      if (!ks.dis && ks.bolge >= 3) sat.appendChild(el("span", "kp-sessiz", EN ? "Not in the Israeli and Western outlets we can read" : "İzlediğimiz İsrail ve Batı yayınlarında yok"));
      ic.appendChild(sat);
      const git = el("button", "b-dugme kp-git", EN ? "Who wrote what ↓" : "Kim nasıl yazdı ↓"); git.type = "button";
      git.onclick = () => { const h = hikayeYeri.get(x) || document.querySelector(".birim-hikaye"); if (h) h.scrollIntoView({ behavior: AZ_HAREKET ? "auto" : "smooth" }); };
      ic.appendChild(git);
      sl.appendChild(ic);
      return sl;
    });
    const [sh, nk] = yatay(sayfalar, "kp-sahne"); u.append(sh, nk);
    const ip = el("div", "kp-ipucu");
    ip.append(el("span", null, EN ? "← Swipe: today's main stories" : "← Kaydır: günün ana haberleri"), el("span", null, EN ? "↑ Swipe up: start the file" : "↑ Yukarı kaydır: dosyaya başla"));
    u.appendChild(ip);
    return u;
  }
  // hikâyenin son sayfası: verileri kartın içinde göster (ayrı sayfaya yollamadan)
  function veriSayfa(b) {
    const EN = window.DIL === "en", xs = b.haberler, p = el("article", "b-sayfa hk-veri");
    p.appendChild(el("span", "hk-sayfa-no", EN ? "By the numbers" : "Rakamlarla"));
    const zaman = xs.map((h) => Date.parse(h.tarih)), ilkT = Math.min(...zaman), sonT = Math.max(...zaman);
    const ilk = xs.find((h) => Date.parse(h.tarih) === ilkT), ks = kampSay(xs);
    const sa = (ms) => { const d = Math.round(ms / 6e4); return d < 60 ? d + (EN ? " min" : " dk") : (Math.round(d / 6) / 10).toLocaleString(YR) + (EN ? " h" : " sa"); };
    const kut = el("div", "hv-kutular");
    [[String(b.yayinSayisi), EN ? "outlets" : "yayın"], [String(Object.keys(ks.kk).length), EN ? "camps" : "kamp"], [sa(sonT - ilkT), EN ? "first to last" : "ilkten sona"]]
      .forEach(([v, e]) => { const d = el("div"); d.append(el("b", null, v), el("span", null, e)); kut.appendChild(d); });
    p.appendChild(kut);
    p.appendChild(el("p", "hv-ilk", (EN ? "First: " : "İlk yazan: ") + kaynaklar[ilk.kaynak].ad + " · " + saatYaz(ilk.tarih)));
    // kamplar ne zaman yazdı: her kampın ilk haberi, ilk habere göre gecikme
    const kampIlk = {};
    xs.forEach((h) => { const a = kampAd(kaynaklar[h.kaynak]), t = Date.parse(h.tarih); if (!(a in kampIlk) || t < kampIlk[a]) kampIlk[a] = t; });
    const ul = el("ul", "hv-kamplar");
    const kampSira = Object.entries(kampIlk).sort((a, c) => a[1] - c[1]);
    kampSira.slice(0, kampSira.length > 5 ? 4 : 5).forEach(([a, t]) => {
      const li = el("li"), d = el("i"); d.style.background = KAMP_RENK[a] || "#6b746f";
      li.append(d, el("span", null, a + " · " + ks.kk[a] + (EN ? (ks.kk[a] === 1 ? " outlet" : " outlets") : " yayın")), el("em", null, t === ilkT ? (EN ? "first" : "ilk") : "+" + sa(t - ilkT)));
      ul.appendChild(li);
    });
    if (kampSira.length > 5) { const kalan = kampSira.slice(4); ul.appendChild(el("li", "hv-diger", (EN ? "+ " + kalan.length + " more camps: " : "+ " + kalan.length + " kamp daha: ") + kalan.map((x) => x[0]).join(", "))); }
    p.appendChild(ul);
    if (!ks.dis && ks.bolge >= 3) p.appendChild(el("p", "hv-not", EN ? "No Israeli or Western outlet we follow reported it." : "Takip ettiğimiz İsrail ve Batı yayınlarının hiçbiri yazmadı."));
    const o = b.olay, an = o && o.anlatim;
    if (an && Object.keys(an).length) {
      const v = Object.values(an), acik = v.filter((a) => a.fail === "acik").length, edil = v.filter((a) => a.fail === "edilgen").length;
      if (acik + edil) p.appendChild(el("p", "hv-satir", (EN ? "Perpetrator in the " + v.length + " headlines reviewed: named " + acik + ", passive voice " + edil + "." : "İncelenen " + v.length + " başlıkta fail: açık " + acik + ", edilgen " + edil + ".")));
      const bg = v.filter((a) => a.baglam).length;
      if (bg) p.appendChild(el("p", "hv-satir", (EN ? "Context given in " : "Bağlam veren başlık: ") + bg + "/" + v.length));
    }
    if (o && o.celiski && o.celiski.aciklama) p.appendChild(el("p", "hv-satir", (EN ? "Discrepancy: " : "Çelişki: ") + o.celiski.aciklama));
    if (o && ON(o)) p.appendChild(el("p", "hv-cerceve", ON(o)));
    if (o && (ON(o) || an || o.celiski)) p.appendChild(el("p", "yz-etiket", EN ? "Perpetrator coding, discrepancy and framing note: extracted by AI from the headlines." : "Fail kodlaması, çelişki ve çerçeve notu: yapay zekâ başlıklardan çıkardı."));
    return p;
  }
  function hikayeBirim(b) {
    const EN = window.DIL === "en", u = birim("hikaye"), xs = b.haberler;
    const bas = b.olay ? b.olay.baslik : baslikSec(xs.find((h) => BT(h)) || xs[0]);
    u.appendChild(birimUst(EN ? "Same story · " + b.yayinSayisi + " outlets" : "Aynı haber · " + b.yayinSayisi + " yayın", once(new Date(b.son).toISOString())));
    // 1) özet sayfası
    const p1 = el("article", "b-sayfa hk-ozet");
    const gor_ = xs.find((h) => h.gorsel && h.gorsel_ok === true);
    if (gor_) { const g = gorselCiz(gor_, kaynaklar[gor_.kaynak]); g.classList.add("hk-gorsel"); p1.appendChild(g); }
    else {
      // görsel yoksa: haberi yazan yayınların simgeleri, tek bir yayının kapağı değil
      const y = el("div", "hk-yigin"), ks = [...new Set(xs.map((h) => h.kaynak))];
      ks.slice(0, 12).forEach((id) => y.appendChild(avatar(kaynaklar[id], "kucuk")));
      if (ks.length > 12) y.appendChild(el("span", "hk-yigin-ek", "+" + (ks.length - 12)));
      p1.appendChild(y);
    }
    p1.appendChild(el("h2", "hk-baslik", bas));
    const oz = OZY(xs); if (oz) p1.appendChild(el("p", "hk-ozet-metin", oz));
    const hds = window.DosyaSatir && window.DosyaSatir.satir(xs); if (hds) p1.appendChild(hds);
    p1.appendChild(kampSeridi(xs));
    p1.appendChild(el("p", "hk-ipucu", EN ? "Swipe to read how each outlet put it →" : "Her yayının nasıl yazdığı için sola kaydır →"));
    // 2) yayın yayın: kamplara göre sıralı, sayfa başına 3 haber
    const sirali = xs.slice().sort((a, c) => KAMP_SIRA.indexOf(kampAd(kaynaklar[a.kaynak])) - KAMP_SIRA.indexOf(kampAd(kaynaklar[c.kaynak])) || Date.parse(c.tarih) - Date.parse(a.tarih));
    const sayfalar = [p1];
    for (let i = 0; i < sirali.length; i += 3) {
      const p = el("article", "b-sayfa hk-yayinlar");
      p.appendChild(el("span", "hk-sayfa-no", (EN ? "How they wrote it · " : "Kim nasıl yazdı · ") + (i / 3 + 1) + "/" + Math.ceil(sirali.length / 3)));
      sirali.slice(i, i + 3).forEach((h) => p.appendChild(satir(h)));
      sayfalar.push(p);
    }
    // 3) son sayfa: rakamlar
    sayfalar.push(veriSayfa(b));
    const [s, n] = yatay(sayfalar); u.append(n, s);
    return u;
  }
  function seriBirim(b) {
    const EN = window.DIL === "en", u = birim("seri"), k = kaynaklar[b.haberler[0].kaynak];
    u.appendChild(birimUst(k.ad, saatAraligi(b.haberler, 1) + " · " + b.haberler.length + (EN ? " stories" : " haber")));
    const [s, n] = yatay(b.haberler.map((h) => { const a = haberCiz(h); a.classList.add("b-sayfa"); return a; }));
    u.append(n, s); return u;
  }
  function analizBirim(b) {
    const EN = window.DIL === "en", u = birim("analiz");
    u.appendChild(birimUst(EN ? "Analysis & opinion" : "Analiz ve görüş", saatAraligi(b.haberler, GRUP.analizSaat) + " · " + b.haberler.length + (EN ? " pieces" : " yazı")));
    const [s, n] = yatay(b.haberler.map((h) => { const a = haberCiz(h); a.classList.add("b-sayfa"); return a; }));
    u.append(n, s); return u;
  }
  function tekBirim(b) { const u = birim("tek"); u.appendChild(haberCiz(b.haberler[0])); return u; }
  function bilgiBirim(tip) {
    const u = birim("bilgi", "bilgi-" + tip);
    let ic = null;
    if (tip === "harita" && HARITA_BOLUM) ic = HARITA_BOLUM;
    else if (tip === "sayac") ic = sayacKartDis();
    else if (tip === "foto") ic = fotoKart();
    else if (tip === "uydu") ic = uyduKart();
    if (!ic) return null;
    u.appendChild(ic); return u;
  }
  function molaBirim(b) {
    const EN = window.DIL === "en", u = birim("mola");
    u.appendChild(birimUst(EN ? "Pause" : "Durak", b.sira + (EN ? " stories so far" : " konu geride kaldı")));
    const g = el("div", "b-govde");
    g.appendChild(el("h2", "ml-baslik", EN ? "What you have read so far" : "Şimdiye kadar okudukların"));
    const ul = el("ul", "ml-liste");
    b.ozet.filter((x) => x.haberler).slice(-4).forEach((x) => {
      const bt = x.olay ? x.olay.baslik : baslikSec(x.haberler[0]);
      const li = el("li"); li.append(el("span", null, bt), el("em", null, x.tur === "hikaye" ? x.yayinSayisi + (EN ? " outlets" : " yayın") : kaynaklar[x.haberler[0].kaynak].ad)); ul.appendChild(li);
    });
    g.appendChild(ul);
    g.appendChild(el("p", "ml-not", EN ? "Take a breath. The rest of the day's file is below; reports explain the patterns behind the headlines." : "Bir nefes al. Günün dosyasının kalanı aşağıda; başlıkların ardındaki örüntüyü raporlar anlatır."));
    const ey = el("div", "ml-eylem");
    const r = el("a", "b-dugme ikincil", EN ? "Reports" : "Raporlar"); r.href = "raporlar.html";
    const a = el("a", "b-dugme ikincil", EN ? "Almanac" : "Almanak"); a.href = "almanak.html";
    ey.append(r, a); g.appendChild(ey); u.appendChild(g);
    return u;
  }
  function bolumBirim(b) {
    const EN = window.DIL === "en", u = birim("bolum", "bolum-" + b.tip);
    const ad = { gosterilmeyen: [EN ? "Not in the file" : "Dosyada olmayanlar", EN ? "Other items from the last 24 hours" : "Son 24 saatin diğer haberleri",
        EN ? "Single headlines without a photo or a Turkish summary, newest first." : "Görseli ya da Türkçe özeti olmayan tekil başlıklar, en yeniden eskiye."],
      eski: [EN ? "Earlier" : "Daha önce", EN ? "Earlier major stories" : "Daha eski önemli haberler",
        EN ? "Stories that at least three outlets from different camps covered." : "Farklı kamplardan en az üç yayının yazdığı haberler."],
      analiz: [EN ? "Analysis & opinion" : "Analiz ve görüş", EN ? "Analysis and opinion pieces" : "Analiz ve görüş yazıları",
        EN ? "Commentary from the outlets we follow, in six-hour blocks." : "Takip ettiğimiz yayınların yorum yazıları, altışar saatlik dilimlerde."] }[b.tip];
    u.appendChild(birimUst(ad[0], b.sayi.toLocaleString(YR) + (EN ? " cards" : " kart")));
    const g = el("div", "b-govde");
    g.append(el("h2", "ml-baslik", ad[1]), el("p", "ml-not", ad[2]), el("p", "bl-ipucu", EN ? "↑ Swipe up to continue" : "↑ Devam etmek için yukarı kaydır"));
    u.appendChild(g); return u;
  }
  function sonBirim() {
    const EN = window.DIL === "en", u = birim("son");
    u.appendChild(birimUst(EN ? "End" : "Son"));
    const g = el("div", "b-govde");
    g.appendChild(el("h2", "ml-baslik", EN ? "You have reached the end." : "Sona geldin."));
    g.appendChild(el("p", "ml-not", EN ? "Older items are in the archive; the reports explain the patterns behind the headlines." : "Daha eski haberler arşivde; başlıkların ardındaki örüntüyü raporlar anlatır."));
    const ey = el("div", "ml-eylem");
    [["arsiv.html", EN ? "Archive" : "Arşiv"], ["raporlar.html", EN ? "Reports" : "Raporlar"], ["almanak.html", EN ? "Almanac" : "Almanak"], ["tarihce.html", EN ? "History" : "Tarihçe"]].forEach(([h, ad], i) => {
      const a = el("a", "b-dugme" + (i ? " ikincil" : ""), ad); a.href = h; ey.appendChild(a);
    });
    g.appendChild(ey); u.appendChild(g);
    return u;
  }
  const DESTE_ILK = 40, DESTE_EK = 40;
  function devamBirim(kalan, sonra, ilkKart) {
    const EN = window.DIL === "en", u = birim("devam");
    u.appendChild(birimUst(EN ? "More" : "Devamı"));
    const g = el("div", "b-govde");
    g.appendChild(el("h2", "ml-baslik", ilkKart ? (EN ? "That was today's main file." : "Günün ana dosyası bu kadar.") : (EN ? "40 more cards read." : "40 kart daha geride kaldı.")));
    g.appendChild(el("p", "ml-not", EN ? kalan + " more cards: the rest of the last 24 hours in time order, then earlier major stories, and analysis at the very end."
      : kalan.toLocaleString(YR) + " kart daha var: önce son 24 saatin kalan haberleri saat sırasıyla, sonra daha eski önemli haberler, en sonda analizler."));
    const ey = el("div", "ml-eylem");
    const d = el("button", "b-dugme", EN ? "Show other stories too" : "Diğer haberleri de göster"); d.type = "button";
    d.onclick = () => { const ilk = sonra(); (u.closest(".birim-reel") || u).remove(); if (ilk) ilk.scrollIntoView({ behavior: "auto" }); };
    const r = el("a", "b-dugme ikincil", EN ? "Reports" : "Raporlar"); r.href = "raporlar.html";
    ey.append(d, r); g.appendChild(ey); u.appendChild(g);
    return u;
  }
  // ---------------------------------------------------- telefon: sosyal medya akışı (her yayın bir hesap)
  // Tam ekran dikey akış; her gönderi bir yayının haberi. Altta sabit platform (simge, hesap adı, takip, başlık, künye),
  // sağda eylemler; ikisi de yerinde durur, içerikleri ekrandaki gönderiye göre değişir.
  const HS = window.ZBSHesap;
  const SVG = {
    katman: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
    paylas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 10 14"/><path d="M21 3 14 21l-4-7-7-4 18-7Z"/></svg>',
    git: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>',
    dunya: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',
    ev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1v-8Z"/></svg>',
    ara: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    rapor: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
    kitap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h13"/></svg>',
    kisiler: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2A5 5 0 0 1 21.5 19"/></svg>',
  };
  let rlSekme = "gundem", rlGozlem = null;
  const rlVeri = new WeakMap();
  function rlLead(xs) {
    // okurun dilinde başlığı olan haber öne; görsel yalnızca küçük önizleme olduğu için ikinci ölçüt
    const ok = (h) => h.gorsel && h.gorsel_ok === true;
    return xs.find((h) => ok(h) && BT(h)) || xs.find((h) => BT(h)) || xs.find(ok) || xs[0];
  }
  // bir haberi tam ekran gönderi yap; hikâye verilirse sağdaki "aynı haber" düğmesi açılır
  // Gönderi zemini: hesabın rengi ve büyük başlık. Kaynağın görseli varsa başlığın üstünde küçük önizleme olarak durur
  // (tam ekran gösterilmez; dokununca habere gider). Telif şikâyetinde yayının görselleri kaynaklar.json'dan kapatılır.
  function rlZemin(h, kap) {
    const EN = window.DIL === "en", z = el("div", "rl-zemin"), k = kaynaklar[h.kaynak];
    const ic = el("div", "rl-zemin-ic");
    if (gorselIzin(h, k)) {
      const a = el("a", "rl-onizleme"); a.href = h.url; a.target = "_blank"; a.rel = "noopener";
      const im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer";
      im.src = (window.AKTAR || ((v) => v))(h.gorsel, 480); im.onerror = () => a.remove();
      a.append(im, el("span", null, (EN ? "Photo: " : "Görsel: ") + k.ad));
      ic.appendChild(a);
    }
    ic.appendChild(el("p", "rl-yazi", baslikSec(h)));
    z.appendChild(ic);
    if (h.nitelik === "analiz") z.appendChild(el("span", "rl-yazi-et", EN ? "Analysis" : "Analiz"));
    return z;
  }
  // Bir haberi tam ekran gönderi yap. Aynı haberi başka hesaplar da yazdıysa gönderi yana kayar:
  // 1) bu hesabın gönderisi, 2) karşılaştırma kartı, 3…) öteki hesapların gönderileri.
  function rlGonderi(h, hikaye) {
    const EN = window.DIL === "en", k = kaynaklar[h.kaynak], u = birim("reel");
    if (!k) return null;
    u.style.setProperty("--hesap", HS.renk(k).ana);
    const digerleri = hikaye ? hikaye.haberler.filter((x) => x !== h && kaynaklar[x.kaynak]).sort((p, q) => Date.parse(p.tarih) - Date.parse(q.tarih)) : [];
    if (!digerleri.length) { u.appendChild(rlZemin(h, u)); rlVeri.set(u, { tur: "haber", h, k, hikaye }); return u; }
    u.classList.add("rl-yatay");
    const seri = el("div", "rl-seri"), kareler = [];
    const kare = (x) => {
      const kx = kaynaklar[x.kaynak], d = el("div", "rl-kare"); d.style.setProperty("--hesap", HS.renk(kx).ana);
      d.appendChild(rlZemin(x, d)); rlVeri.set(d, { tur: "haber", h: x, k: kx, hikaye }); return d;
    };
    const git = (i) => seri.scrollTo({ left: i * seri.clientWidth, behavior: AZ_HAREKET ? "auto" : "smooth" });
    // Birden çok yayının yazdığı haberde ilk kare karşılaştırma ("haberin haberi"); ardından olay örgüsü, sonra yayınların gönderileri
    const dk = el("div", "rl-kare rl-kars-kare"); dk.appendChild(rlKarsKart(hikaye, h, digerleri, git)); rlVeri.set(dk, { tur: "kars", hikaye }); kareler.push(dk);
    const dO = el("div", "rl-kare rl-kars-kare"); dO.appendChild(rlOrguKart(hikaye, [h].concat(digerleri), git)); rlVeri.set(dO, { tur: "kars", hikaye }); kareler.push(dO);
    kareler.push(kare(h));
    digerleri.forEach((x) => kareler.push(kare(x)));
    kareler.forEach((d) => seri.appendChild(d));
    const nk = el("div", "rl-noktalar"); kareler.forEach((_, i) => nk.appendChild(el("i", i ? null : "on")));
    u.append(seri, nk);
    u._kareler = kareler; u._i = 0; u._git = git;
    let zm = null;
    seri.addEventListener("scroll", () => {
      clearTimeout(zm);
      zm = setTimeout(() => {
        const i = Math.max(0, Math.min(kareler.length - 1, Math.round(seri.scrollLeft / Math.max(1, seri.clientWidth))));
        if (i === u._i) return;
        u._i = i; nk.querySelectorAll("i").forEach((x, j) => x.classList.toggle("on", j === i));
        rlGuncelle(u);
      }, 60);
    }, { passive: true });
    rlVeri.set(u, { tur: "seri" });
    return u;
  }
  // Olay örgüsü kartı: haberin saat saat nasıl geliştiği ve öncesinde yaşanan bağlantılı olaylar
  let rlOncesi = [];
  const ORGU_DUR = new Set("israil israel gazze gaza filistin palestinian sonra after their there which haber news says saldırı".split(" "));
  function orguKok(t) {
    return new Set(String(t || "").toLocaleLowerCase("tr").replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter((w) => w.length >= 5 && !ORGU_DUR.has(w)).map((w) => w.slice(0, 5)));
  }
  function rlOrguKart(b, xs, git) {
    const EN = window.DIL === "en", c = el("div", "rl-kars rl-orgu");
    c.appendChild(el("span", "rl-kars-et", EN ? "Story timeline" : "Olay örgüsü"));
    c.appendChild(el("h2", "rl-kars-baslik", b.olay ? OB(b.olay) : baslikSec(xs[0])));
    const sira = xs.slice().sort((p, q) => Date.parse(p.tarih) - Date.parse(q.tarih)), t0 = Date.parse(sira[0].tarih);
    // öncesi: aynı sözcükleri paylaşan, bu haberden önceki gündem olayları ve hikâyeler (son 7 gün)
    const kok = orguKok((b.olay ? OB(b.olay) : "") + " " + sira.map((h) => baslikSec(h)).join(" "));
    const once_ = rlOncesi.filter((o) => o.son < t0 && o.son > t0 - 7 * 864e5 && o.b !== b).map((o) => {
      let n = 0; orguKok(o.baslik).forEach((w) => { if (kok.has(w)) n++; }); return { o, n };
    }).filter((x) => x.n >= 2).sort((p, q) => q.n - p.n || q.o.son - p.o.son).slice(0, 3).map((x) => x.o).sort((p, q) => p.son - q.son);
    if (once_.length) {
      c.appendChild(el("p", "rl-orgu-bolum", EN ? "Before" : "Öncesi"));
      const ul = el("ol", "rl-orgu-liste rl-orgu-once");
      once_.forEach((o) => {
        const li = el("li"); li.append(el("time", null, new Date(o.son).toLocaleString(YR, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })), el("p", null, o.baslik));
        if (o.n) li.appendChild(el("em", null, o.n + (EN ? " outlets" : " yayın")));
        ul.appendChild(li);
      });
      c.appendChild(ul);
    }
    c.appendChild(el("p", "rl-orgu-bolum", EN ? "How it unfolded" : "Nasıl gelişti"));
    const ol = el("ol", "rl-orgu-liste");
    const sa = (ms) => { const d = Math.round(ms / 6e4); return d < 60 ? "+" + d + (EN ? " min" : " dk") : "+" + (Math.round(d / 6) / 10).toLocaleString(YR) + (EN ? " h" : " sa"); };
    sira.slice(0, 8).forEach((h, i) => {
      const k = kaynaklar[h.kaynak], li = el("li");
      const ust = el("div", "rl-l-ust"); ust.append(el("time", null, saatYaz(h.tarih) + (i ? " · " + sa(Date.parse(h.tarih) - t0) : (EN ? " · first" : " · ilk"))), avatar(k, "kucuk"), adB(k));
      li.append(ust, el("p", "rl-l-baslik", baslikSec(h)));
      li.onclick = () => { const j = xs.indexOf(h); git(Math.max(0, j) + 2); };
      ol.appendChild(li);
    });
    if (sira.length > 8) ol.appendChild(el("li", "rl-orgu-diger", "+" + (sira.length - 8) + (EN ? " more" : " haber daha")));
    c.appendChild(ol);
    return c;
  }
  // karşılaştırma kartı: aynı haberi yazan hesaplar yan yana, kampların dağılımı ve rakamlar
  function rlKarsKart(b, ilk, digerleri, git) {
    const EN = window.DIL === "en", xs = [ilk].concat(digerleri), c = el("div", "rl-kars");
    c.appendChild(el("span", "rl-kars-et", EN ? "Comparison" : "Karşılaştırma"));
    c.appendChild(el("h2", "rl-kars-baslik", b.olay ? OB(b.olay) : baslikSec(ilk)));
    c.appendChild(kampSeridi(xs));
    const zaman = xs.map((h) => Date.parse(h.tarih)), ilkT = Math.min(...zaman), sonT = Math.max(...zaman);
    const sa = (ms) => { const d = Math.round(ms / 6e4); return d < 60 ? d + (EN ? " min" : " dk") : (Math.round(d / 6) / 10).toLocaleString(YR) + (EN ? " h" : " sa"); };
    const ks = kampSay(xs), ilkH = xs.find((h) => Date.parse(h.tarih) === ilkT);
    const kut = el("div", "rl-kars-sayi");
    [[String(xs.length), EN ? "accounts" : "hesap"], [String(Object.keys(ks.kk).length), EN ? "camps" : "kamp"], [sa(sonT - ilkT), EN ? "first to last" : "ilkten sona"]]
      .forEach(([v, e]) => { const d = el("div"); d.append(el("b", null, v), el("span", null, e)); kut.appendChild(d); });
    c.appendChild(kut);
    c.appendChild(el("p", "rl-kars-not", (EN ? "First: " : "İlk yazan: ") + kaynaklar[ilkH.kaynak].ad + " · " + saatYaz(ilkH.tarih)
      + (!ks.dis && ks.bolge >= 3 ? (EN ? " · Not in the Israeli and Western outlets we can read" : " · İzlediğimiz İsrail ve Batı yayınlarında yok") : "")));
    const ol = el("ol", "rl-kars-liste");
    xs.forEach((h, i) => {
      const k = kaynaklar[h.kaynak], li = el("li");
      const ust = el("div", "rl-l-ust");
      const kp = el("span", "rl-l-kamp"); const i_ = el("i"); i_.style.background = KAMP_RENK[kampAd(k)] || "#6b746f"; kp.append(i_, document.createTextNode(HS.kampYaz(k)));
      ust.append(avatar(k, "kucuk"), adB(k), kp, el("time", null, saatYaz(h.tarih)));
      li.append(ust, el("p", "rl-l-baslik", baslikSec(h)));
      li.onclick = () => git(i + 2);
      ol.appendChild(li);
    });
    c.appendChild(ol);
    c.appendChild(el("p", "rl-kars-ipucu", EN ? "Tap a row or keep swiping to see each account’s post" : "Bir satıra dokun ya da kaydırmaya devam et: her hesabın gönderisi"));
    return c;
  }
  // Alboroto'nun kendi gönderisi (harita, sayaç, uydu, bildirimler)
  function rlZbs(ic, not) {
    const u = birim("reel", "rl-zbs"); if (!ic) return null;
    const z = el("div", "rl-zbs-ic"); z.appendChild(ic); u.appendChild(z);
    rlVeri.set(u, { tur: "zbs", not }); return u;
  }
  function rlKatman() {
    let kt = document.getElementById("rlKatman"); if (kt) return kt;
    const EN = window.DIL === "en";
    kt = el("div", "rl-katman"); kt.id = "rlKatman";
    // üst: sekmeler
    const ust = el("div", "rl-ust");
    const logo = el("a", "rl-logo"); logo.href = "./"; logo.innerHTML = '<img src="site/logo.svg" alt="" width="26" height="26">';
    const sek = el("div", "rl-sekmeler");
    [["gundem", EN ? "Top" : "Gündem"], ["takip", EN ? "Following" : "Takip"]].forEach(([k, ad]) => {
      const b = el("button", "rl-sekme", ad); b.type = "button"; b.dataset.k = k; b.setAttribute("aria-pressed", k === rlSekme);
      b.onclick = () => { if (rlSekme === k) { scrollTo(0, 0); return; } rlSekme = k; sek.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.k === k)); ciz(true); };
      sek.appendChild(b);
    });
    const hes = el("a", "rl-ikon"); hes.href = "kaynaklar.html"; hes.innerHTML = SVG.kisiler; hes.setAttribute("aria-label", EN ? "Accounts" : "Hesaplar");
    ust.append(logo, sek, hes);
    // sağ: eylemler
    const yan = el("div", "rl-yan");
    // alt: platform
    const pl = el("div", "rl-platform");
    // en alt: gezinme
    const alt = el("nav", "rl-alt");
    [["./", SVG.ev, EN ? "Feed" : "Akış"], ["#ara", SVG.ara, EN ? "Search" : "Ara"], ["raporlar.html", SVG.rapor, EN ? "Reports" : "Raporlar"],
      ["almanak.html", SVG.kitap, EN ? "Almanac" : "Almanak"], ["kaynaklar.html", SVG.kisiler, EN ? "Accounts" : "Hesaplar"]].forEach(([h, ik, ad], i) => {
      const a = el("a", i ? null : "on"); a.href = h; a.innerHTML = ik; a.appendChild(el("span", null, ad));
      if (h === "#ara") a.onclick = (e) => { e.preventDefault(); const s = $("suzgecAc"); if (s) s.click(); };
      if (h === "./") a.onclick = (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: "smooth" }); };
      alt.appendChild(a);
    });
    kt.append(ust, yan, pl, alt);
    document.body.appendChild(kt);
    return kt;
  }
  function rlEylem(ikon, sayi, ad, f) {
    const b = el("button", "rl-eylem"); b.type = "button"; b.innerHTML = ikon; b.setAttribute("aria-label", ad);
    b.appendChild(el("span", null, sayi != null ? String(sayi) : ad));
    b.onclick = f; return b;
  }
  function rlPaylas(baslik, url) {
    if (navigator.share) { navigator.share({ title: baslik, url }).catch(() => {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => rlBildir(window.DIL === "en" ? "Link copied" : "Bağlantı kopyalandı"), () => {});
  }
  function rlBildir(m) {
    let t = document.querySelector(".rl-bildiri"); if (!t) { t = el("div", "rl-bildiri"); document.body.appendChild(t); }
    t.textContent = m; t.classList.add("acik"); clearTimeout(t._z); t._z = setTimeout(() => t.classList.remove("acik"), 1800);
  }
  // ekrandaki gönderiye göre platformu ve eylemleri yenile
  function rlGuncelle(u) {
    const kt = rlKatman(), EN = window.DIL === "en";
    let v = rlVeri.get(u), s_ = u;
    if (v && v.tur === "seri") { s_ = u._kareler[u._i || 0]; v = rlVeri.get(s_); }
    const yan = kt.querySelector(".rl-yan"), pl = kt.querySelector(".rl-platform");
    yan.textContent = ""; pl.textContent = ""; pl.classList.remove("acik");
    kt.classList.toggle("rl-bos", !v || v.tur !== "haber");
    if (!v) return;
    if (v.tur === "zbs") {
      if (v.not) { const s = el("div", "rl-kim"); s.append(avatarZbs(), el("b", null, "Alboroto")); pl.append(s, el("p", "rl-baslik", v.not)); kt.classList.remove("rl-bos"); }
      return;
    }
    if (v.tur === "kars") return;
    const { h, k, hikaye } = v;
    anaKartKaydet(h.id);
    kt.style.setProperty("--hesap", HS.renk(k).ana);
    // sağ sütun
    if (hikaye && hikaye.yayinSayisi > 1) yan.appendChild(rlEylem(SVG.katman, hikaye.yayinSayisi, EN ? "Same story" : "Aynı haber", () => (u._git ? u._git(0) : rlSayfa(hikaye, h))));
    yan.appendChild(rlEylem(SVG.paylas, null, EN ? "Share" : "Paylaş", () => rlPaylas(baslikSec(h), h.url)));
    const git = rlEylem(SVG.git, null, EN ? "Source" : "Kaynak", () => window.open(h.url, "_blank", "noopener"));
    yan.appendChild(git);
    // platform
    const kim = el("div", "rl-kim");
    const pa = el("a", "rl-profil"); pa.href = HS.profil(k.id); pa.append(avatar(k, "rl-av"), adB(k));
    kim.appendChild(pa);
    const tk = el("button", "rl-takip"); tk.type = "button";
    const tyaz = () => { const t = HS.takipte(k.id); tk.textContent = t ? (EN ? "Following" : "Takipte") : (EN ? "Follow" : "Takip et"); tk.classList.toggle("takipte", t); };
    tk.onclick = (e) => { e.stopPropagation(); const t = HS.takipDegis(k.id); tyaz(); rlBildir(t ? (EN ? "Following " : "Takip ediliyor: ") + k.ad : (EN ? "Unfollowed " : "Takipten çıkıldı: ") + k.ad); };
    tyaz(); kim.appendChild(tk);
    pl.appendChild(kim);
    const gorselli = s_.classList.contains("rl-gorselli");
    const nrm = (t) => String(t || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const farkli = h.baslik_orj && nrm(h.baslik_orj) !== nrm(baslikSec(h));
    const ana = gorselli ? baslikSec(h) : (OZ(h) || (farkli ? h.baslik_orj : ""));
    const cap = el("p", "rl-baslik", ana || "");
    if (!ana) cap.hidden = true;
    pl.appendChild(cap);
    // açılınca: özet, özgün başlık, habere git
    const ek = el("div", "rl-ek");
    if (gorselli && OZ(h)) ek.appendChild(OZP(h));
    if (farkli && h.baslik_orj !== ana) { const o = el("p", "rl-orj", h.baslik_orj); o.dir = "auto"; ek.appendChild(o); }
    const a = el("a", "rl-git", EN ? "Read on " + k.ad + " ↗" : k.ad + " sitesinde oku ↗"); a.href = h.url; a.target = "_blank"; a.rel = "noopener"; ek.appendChild(a);
    if (OZ(h)) ek.appendChild(el("span", "rl-yz", h.ozet_spot && !EN ? "Spot: yayının kendi metni" : EN ? "Translation and summary: AI" : "Çeviri ve özet: yapay zekâ"));
    ek.appendChild(el("span", "rl-yz", EN ? "Not an official account: Alboroto collects " + k.ad + "’s stories." : "Resmî hesap değil: bu yayının haberlerini Alboroto derler."));
    const hb = el("a", "rl-hata", EN ? "Report an error" : "Hata bildir"); hb.href = HS.hataBildir(h, k.ad); ek.appendChild(hb);
    pl.appendChild(ek);
    pl.onclick = (e) => { if (e.target.closest("a,button")) return; pl.classList.toggle("acik"); };
    const kun = el("p", "rl-kunye"); kun.innerHTML = SVG.dunya;
    kun.appendChild(document.createTextNode([HS.kampYaz(k), HS.dilYaz(h.dil || k.dil), once(h.tarih)].filter(Boolean).join(" · ") + (h.nitelik === "analiz" ? (EN ? " · Analysis" : " · Analiz") : "")));
    pl.appendChild(kun);
    // yana kayan gönderide ilk karede ipucu
    if (u._kareler && (u._i || 0) === 0) {
      const ip = el("button", "rl-kaydir", (EN ? "Compare " : "Karşılaştır · ") + (u._kareler.length - 1) + (EN ? " more →" : " kart →")); ip.type = "button";
      ip.onclick = (e) => { e.stopPropagation(); u._git(1); };
      pl.insertBefore(ip, pl.firstChild);
    }
  }
  function avatarZbs() { const a = el("div", "avatar rl-av logolu"); a.innerHTML = '<img src="site/logo.svg" alt="">'; return a; }
  // aynı haberi yazan öteki hesaplar: alttan açılan sayfa
  function rlSayfa(b, simdiki) {
    const EN = window.DIL === "en";
    const ort = el("div", "rl-sayfa-ort"), sy = el("div", "rl-sayfa"); sy.setAttribute("role", "dialog"); sy.setAttribute("aria-modal", "true");
    const kapat = () => { ort.classList.remove("acik"); setTimeout(() => ort.remove(), 220); document.removeEventListener("keydown", esc); };
    const esc = (e) => { if (e.key === "Escape") kapat(); };
    ort.onclick = (e) => { if (e.target === ort) kapat(); };
    const bas = el("div", "rl-sayfa-bas");
    bas.append(el("i", "rl-tutamac"), el("b", null, (EN ? "Same story · " : "Aynı haber · ") + b.yayinSayisi + (EN ? " accounts" : " hesap")));
    const x = el("button", "rl-kapat", "✕"); x.type = "button"; x.setAttribute("aria-label", EN ? "Close" : "Kapat"); x.onclick = kapat; bas.appendChild(x);
    sy.appendChild(bas);
    const ic = el("div", "rl-sayfa-ic");
    ic.appendChild(kampSeridi(b.haberler));
    const ol = el("ol", "rl-liste");
    b.haberler.slice().sort((p, q) => Date.parse(p.tarih) - Date.parse(q.tarih)).forEach((h) => {
      const k = kaynaklar[h.kaynak]; if (!k) return;
      const li = el("li", h === simdiki ? "su-an" : null);
      const ust = el("div", "rl-l-ust");
      const pa = el("a", "rl-profil"); pa.href = HS.profil(k.id); pa.append(avatar(k, "kucuk"), adB(k));
      const kp = el("span", "rl-l-kamp"); const i_ = el("i"); i_.style.background = KAMP_RENK[kampAd(k)] || "#6b746f"; kp.append(i_, document.createTextNode(HS.kampYaz(k)));
      ust.append(pa, kp, el("time", null, saatYaz(h.tarih)));
      li.appendChild(ust);
      li.appendChild(el("p", "rl-l-baslik", baslikSec(h)));
      if (h.baslik_orj && h.baslik_orj !== baslikSec(h)) { const o = el("p", "rl-l-orj", h.baslik_orj); o.dir = "auto"; li.appendChild(o); }
      const a = el("a", "rl-l-git", EN ? "Open ↗" : "Habere git ↗"); a.href = h.url; a.target = "_blank"; a.rel = "noopener"; li.appendChild(a);
      ol.appendChild(li);
    });
    ic.appendChild(ol);
    ic.appendChild(veriSayfa(b));
    sy.appendChild(ic);
    ort.appendChild(sy); document.body.appendChild(ort);
    document.addEventListener("keydown", esc);
    requestAnimationFrame(() => ort.classList.add("acik"));
    // tutamaçtan aşağı çekince kapanır
    let y0 = null;
    bas.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; }, { passive: true });
    bas.addEventListener("touchmove", (e) => { if (y0 != null) { const d = Math.max(0, e.touches[0].clientY - y0); sy.style.transform = "translateY(" + d + "px)"; } }, { passive: true });
    bas.addEventListener("touchend", (e) => { const d = y0 == null ? 0 : e.changedTouches[0].clientY - y0; y0 = null; sy.style.transform = ""; if (d > 80) kapat(); });
  }
  function rlKimlikler(u) {
    const v = rlVeri.get(u); if (!v) return [];
    if (v.tur === "seri") return u._kareler.map((d) => (rlVeri.get(d) || {}).h).filter(Boolean).map((h) => h.id);
    return v.h ? [v.h.id] : [];
  }
  function rlAktifId() {
    const u = [...document.querySelectorAll(".birim-reel")].find((x) => Math.abs(x.getBoundingClientRect().top) < innerHeight / 2);
    return u ? rlKimlikler(u)[0] || null : null;
  }
  function rlCapayaDon(id, y) {
    const u = [...document.querySelectorAll(".birim-reel")].find((x) => rlKimlikler(x).includes(id));
    if (u) u.scrollIntoView({ behavior: "auto" }); else window.scrollTo({ top: y });
  }
  function rlGozle(u) {
    if (!rlGozlem) rlGozlem = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) rlGuncelle(e.target); }); }, { threshold: 0.6 });
    rlGozlem.observe(u);
  }
  // takip sekmesi: takip edilen hesapların haberleri, en yeniden eskiye
  function rlTakipCiz(akis) {
    const EN = window.DIL === "en", t = new Set(HS.takipler());
    const xs = gor.filter((h) => t.has(String(h.kaynak)) && (h.ilgili || OZ(h) || BT(h))).sort((p, q) => Date.parse(q.tarih) - Date.parse(p.tarih)).slice(0, 200);
    xs.forEach((h) => { const u = rlGonderi(h, null); if (u) { akis.appendChild(u); rlGozle(u); } });
    // öneri: son 24 saatte en çok yazan hesaplar
    const say = {}; gor.filter((h) => dk(h.tarih) < 1440).forEach((h) => { say[h.kaynak] = (say[h.kaynak] || 0) + 1; });
    const oner = Object.keys(say).filter((id) => !t.has(String(id)) && kaynaklar[id]).sort((p, q) => say[q] - say[p]).slice(0, 12);
    const kut = el("div", "rl-oneri");
    kut.appendChild(el("h2", null, xs.length ? (EN ? "More accounts to follow" : "Takip edebileceğin başka hesaplar") : (EN ? "You don't follow anyone yet" : "Henüz kimseyi takip etmiyorsun")));
    kut.appendChild(el("p", null, EN ? "Follows are stored only on this device." : "Takip listesi yalnızca bu cihazda tutulur; hesap açmana gerek yok."));
    const ul = el("ul");
    oner.forEach((id) => {
      const k = kaynaklar[id], li = el("li"), pa = el("a", "rl-profil"); pa.href = HS.profil(id);
      pa.append(avatar(k, "kucuk"), adB(k), el("span", null, HS.kampYaz(k)));
      li.append(pa, HS.takipDugme(id)); ul.appendChild(li);
    });
    kut.appendChild(ul);
    const u = rlZbs(kut, null); if (u) { u.classList.add("rl-oneri-birim"); akis.appendChild(u); rlGozle(u); }
  }
  // Ana sayfa kartı (telefon akışının ilk kartı): burası ne, bugün ne var, nasıl kullanılır.
  // Ziyaret bilgisi yalnızca bu cihazda: kaçıncı giriş, son giriş zamanı, en son bakılan kart.
  const ANA_ANAHTAR = "zbs-ana";
  const anaOnceki = (() => { try { return JSON.parse(localStorage.getItem(ANA_ANAHTAR) || "{}") || {}; } catch (e) { return {}; } })();
  const anaZiyaret = (anaOnceki.n || 0) + 1;
  (() => { try { localStorage.setItem(ANA_ANAHTAR, JSON.stringify(Object.assign({}, anaOnceki, { n: anaZiyaret, son: Date.now() }))); } catch (e) { /* özel pencere */ } })();
  let anaKartYaz = 0;
  function anaKartKaydet(id) {
    if (!id || window.scrollY < innerHeight * 0.6 || Date.now() - anaKartYaz < 1500) return;
    anaKartYaz = Date.now();
    try { const v = JSON.parse(localStorage.getItem(ANA_ANAHTAR) || "{}") || {}; v.kart = id; v.kartT = Date.now(); localStorage.setItem(ANA_ANAHTAR, JSON.stringify(v)); } catch (e) { /* özel pencere */ }
  }
  let metinOzet = null;
  function gununOlcumu(o) {
    const EN = window.DIL === "en", g = o && o.gruplar, b = g && g.bati_ana, bl = g && g.bolge;
    if (!b || (b.haber || 0) < 100) return null;
    const y = (x) => Math.round(x);
    const at = b.atif || {}, bg = b.baglam || {}, bbg = (bl && bl.baglam) || {};
    const A = [];
    if (b.baslikta_yok_govdede_var != null && (b.baslik_failsiz_n || 0) >= 50)
      A.push(EN ? [y(b.baslikta_yok_govdede_var) + "%", "of Western mainstream stories that leave the killer out of the headline name them in the body of the text.", b.baslik_failsiz_n + " headlines without a perpetrator"]
        : ["%" + y(b.baslikta_yok_govdede_var), "Batı ana akım yayınlarında öldüreni başlıkta yazmayan haberlerin bu kadarı, faili metnin içinde adıyla veriyor.", b.baslik_failsiz_n + " failsiz başlık"]);
    if (b.niteleme_bakanlikla != null && bl && bl.niteleme_bakanlikla != null)
      A.push(EN ? [y(b.niteleme_bakanlikla) + "%", "of Western mainstream stories citing Gaza’s Health Ministry add “Hamas-run”. In the region’s own press: " + y(bl.niteleme_bakanlikla) + "%.", b.haber + " stories measured"]
        : ["%" + y(b.niteleme_bakanlikla), "Gazze Sağlık Bakanlığı’nı aktaran Batı ana akım haberlerinin bu kadarı “Hamas yönetimindeki” nitelemesini ekliyor. Bölge basınında oran %" + y(bl.niteleme_bakanlikla) + ".", b.haber + " haber ölçüldü"]);
    if (bg.yedi_ekim != null && bg.isgal != null)
      A.push(EN ? [y(bg.yedi_ekim) + "%", "of Western mainstream stories mention 7 October; " + y(bg.isgal) + "% mention the occupation (region’s press: " + y(bbg.isgal || 0) + "%).", b.haber + " stories measured"]
        : ["%" + y(bg.yedi_ekim), "Batı ana akım haberlerinin bu kadarı 7 Ekim’e değiniyor; işgalden söz edenler %" + y(bg.isgal) + " (bölge basınında %" + y(bbg.isgal || 0) + ").", b.haber + " haber ölçüldü"]);
    if (at.ordu != null && at.tanik != null)
      A.push(EN ? [y(at.ordu) + "%", "of Western mainstream stories quote the Israeli army. A witness is quoted in " + y(at.tanik) + "%.", b.haber + " stories measured"]
        : ["%" + y(at.ordu), "Batı ana akım haberlerinin bu kadarında İsrail ordusunun açıklaması aktarılıyor. Tanık sözü aktaran haberler: %" + y(at.tanik) + ".", b.haber + " haber ölçüldü"]);
    if (!A.length) return null;
    const gun = Math.floor(Date.now() / 864e5);
    return A[gun % A.length];
  }
  function rlAnasayfa(r) {
    const EN = window.DIL === "en", M = window.MARKA || {};
    const kut = el("div", "rl-ana");
    // kimlik
    const ust = el("div", "rl-ana-ust");
    const lg = document.createElement("img"); lg.src = "site/logo.svg"; lg.alt = ""; lg.width = 44; lg.height = 44;
    const ad = el("div"); ad.append(el("b", "rl-ana-ad", M.ad || "Alboroto"), el("span", "rl-ana-slogan", (EN ? M.slogan_en : M.slogan) || (EN ? "The news about the news" : "Haberin haberi")));
    const dl = el("nav", "rl-ana-dil"); dl.setAttribute("aria-label", EN ? "Language" : "Dil");
    [["tr", "TR"], ["en", "EN"]].forEach(([k, t]) => { const a = el("a", null, t); a.href = "?lang=" + k; a.lang = k; if ((EN ? "en" : "tr") === k) a.setAttribute("aria-current", "true"); a.onclick = () => { try { localStorage.setItem("zbs-dil", k); } catch (e) { /* özel pencere */ } }; dl.appendChild(a); });
    ust.append(lg, ad, dl); kut.appendChild(ust);
    const yayinN = Object.keys(kaynaklar).length;
    kut.appendChild(el("p", "rl-ana-tanim", EN ? "We put the coverage of Palestine and the region by " + yayinN + " outlets worldwide side by side and measure who writes what, and how."
      : "Dünyanın " + yayinN + " yayınının Filistin ve bölge haberlerini yan yana koyuyor, kimin neyi nasıl yazdığını ölçüyoruz."));
    // geri dönen okur (sonradan doldurulur)
    const don = el("div", "rl-ana-don"); don.hidden = true; kut.appendChild(don);
    // bugünün gündemi
    // önce Filistin'le ilgili hikâyeler (toplayıcının "ilgili" işareti), yetmezse ötekiler
    const hAday = r.deste.filter((x) => x.tur === "hikaye" && x.yayinSayisi >= 2);
    const ilg = (x) => x.olay || x.haberler.some((h) => h.ilgili);
    const hik = hAday.filter(ilg).concat(hAday.filter((x) => !ilg(x))).slice(0, 3);
    if (hik.length) {
      const gb = el("section", "rl-ana-gundem");
      gb.appendChild(el("h2", null, EN ? "Today’s top stories" : "Bugünün gündemi"));
      const ol = el("ol");
      hik.forEach((b) => {
        const li = el("li"), bt = el("button"); bt.type = "button";
        bt.append(el("span", "rl-ana-b", b.olay ? OB(b.olay) : baslikSec(b.haberler.find((h) => BT(h)) || rlLead(b.haberler))), el("span", "rl-ana-n", b.yayinSayisi + (EN ? " outlets" : " yayın")));
        bt.onclick = () => { const u = hikayeYeri.get(b); if (u) u.scrollIntoView({ behavior: AZ_HAREKET ? "auto" : "smooth" }); };
        li.appendChild(bt); ol.appendChild(li);
      });
      gb.appendChild(ol); kut.appendChild(gb);
    }
    // günün ölçümü (veri gelince)
    const ol_ = el("a", "rl-ana-olcum"); ol_.href = "yontem.html"; ol_.hidden = true; kut.appendChild(ol_);
    const olcumYaz = () => {
      const f = gununOlcumu(metinOzet); if (!f) return;
      ol_.textContent = "";
      ol_.append(el("span", "rl-ana-et", EN ? "Measure of the day" : "Günün ölçümü"), el("b", null, f[0]), el("span", "rl-ana-ol-m", f[1]),
        el("span", "rl-ana-ol-alt", f[2] + (EN ? " · How we measure →" : " · Nasıl ölçüyoruz →")));
      ol_.hidden = false;
    };
    if (metinOzet) olcumYaz();
    else fetch("data/metin-ozet.json", { cache: "no-cache" }).then((x) => (x.ok ? x.json() : null)).then((o) => { metinOzet = o; olcumYaz(); }).catch(() => {});
    // nasıl kullanılır (ilk üç girişte)
    let ip = null;
    if (anaZiyaret <= 3) {
      ip = el("ul", "rl-ana-ipucu");
      [["↑", EN ? "Swipe up for the next story" : "Yukarı kaydır: sonraki haber"], ["←", EN ? "Swipe sideways: how other outlets told the same story" : "Yana kaydır: aynı haberi başka yayınlar nasıl verdi"]]
        .forEach(([i, t]) => { const li = el("li"); li.append(el("i", null, i), document.createTextNode(t)); ip.appendChild(li); });
      kut.appendChild(ip);
    }
    const u = rlZbs(kut, null); u.classList.add("rl-ana-birim");
    // kartlar çizildikten sonra: kaldığın yer ve takip
    u._doldur = () => {
      don.textContent = "";
      const id = anaOnceki.kart, var_ = id && anaOnceki.kartT && Date.now() - anaOnceki.kartT < 36 * 36e5 &&
        [...document.querySelectorAll(".birim-reel")].some((x) => rlKimlikler(x).includes(id));
      if (var_) {
        const b = el("button", "rl-ana-devam", EN ? "Continue where you left off ↓" : "Kaldığın yerden devam et ↓"); b.type = "button";
        b.onclick = () => rlCapayaDon(id, 0); don.appendChild(b);
      }
      const t = new Set(HS.takipler());
      if (t.size && anaOnceki.son) {
        const n = gor.filter((h) => t.has(String(h.kaynak)) && Date.parse(h.eklendi || h.tarih) > anaOnceki.son).length;
        if (n) {
          const b = el("button", "rl-ana-takip", EN ? n + " new posts from accounts you follow" : "Takip ettiklerinden " + n + " yeni gönderi"); b.type = "button";
          b.onclick = () => { const s = document.querySelector('.rl-sekme[data-k="takip"]'); if (s) s.click(); };
          don.appendChild(b);
        }
      }
      don.hidden = !don.childElementCount;
      // geri dönen okura ipucu yerine kaldığı yer (kart tek ekrana sığsın)
      if (ip) ip.hidden = !don.hidden;
    };
    return u;
  }
  function desteCiz(akis) {
    rlKatman();
    if (rlGozlem) { rlGozlem.disconnect(); }
    if (rlSekme === "takip") {
      rlTakipCiz(akis);
      if (window.ALBHaberOnce) window.ALBHaberOnce.bak();
      desteImza = gor.length; desteYeni = 0; desteKismi = kismiVeri;
      const u0 = akis.querySelector(".birim-reel"); if (u0) rlGuncelle(u0);
      return;
    }
    const olaylarHepsi = (olaylar || []).concat(gundemArsiv || []);
    const r = window.ZBSDeste.kur(gor, olaylarHepsi, kaynaklar, Date.now());
    hikayeYeri.clear();
    const yayin = new Set(gor.filter((h) => dk(h.tarih) < 1440).map((h) => h.kaynak)).size;
    const EN_ = window.DIL === "en";
    rlOncesi = r.deste.filter((x) => x.tur === "hikaye").map((x) => ({ b: x, baslik: x.olay ? OB(x.olay) : baslikSec(x.haberler[0]), son: x.son, n: x.yayinSayisi }))
      .concat((gundemArsiv || []).map((o) => ({ baslik: OB(o), son: Date.parse(o.son), n: (o.kaynaklar || []).length })));
    const ciz1 = (b) => {
      if (b.tur === "hikaye") { const lead = rlLead(b.haberler); const u = rlGonderi(lead, b); hikayeYeri.set(b, u); return u; }
      if (b.tur === "tek") return rlGonderi(b.haberler[0], null);
      if (b.tur === "analiz") { const f = document.createDocumentFragment(); b.haberler.forEach((h) => { const u = rlGonderi(h, null); if (u) { f.appendChild(u); rlGozle(u); } }); return f.firstChild ? f : null; }
      if (b.tur === "bilgi") { if (b.tip === "harita") return null; const ic = bilgiBirim(b.tip); return ic ? rlZbs(ic, null) : null; }
      if (b.tur === "son") return rlZbs(sonBirim(), null);
      if (b.tur === "kapak" || b.tur === "mola" || b.tur === "bolum") return null;
      return null;
    };
    const ciz0 = (b) => {
      if (b.tur === "kapak") return kapakBirim(b, { haber: r.istatistik.haber, yayin });
      if (b.tur === "hikaye") { const u = hikayeBirim(b); hikayeYeri.set(b, u); return u; }
      if (b.tur === "seri") return seriBirim(b);
      if (b.tur === "analiz") return analizBirim(b);
      if (b.tur === "bolum") return bolumBirim(b);
      if (b.tur === "tek") return tekBirim(b);
      if (b.tur === "bilgi") return bilgiBirim(b.tip);
      if (b.tur === "mola") return molaBirim(b);
      if (b.tur === "son") return sonBirim();
      return null;
    };
    // önce ilk 40 kart; sonra okur isterse 40'ar 40'ar devamı
    let i = 0;
    const parti = (n) => {
      let ilk = null; const son = Math.min(r.deste.length, i + n);
      for (; i < son; i++) { const u = ciz1(r.deste[i]); if (u) { const ilkU = u.nodeType === 11 ? u.firstChild : u; if (u.nodeType !== 11) rlGozle(u); akis.appendChild(u); ilk = ilk || ilkU; } }
      // kalan yalnızca "son" kartıysa onu da hemen ekle
      if (r.deste.length - i === 1) { const u = ciz1(r.deste[i++]); if (u) { rlGozle(u); akis.appendChild(u); } }
      if (i < r.deste.length) akis.appendChild(rlZbs(devamBirim(r.deste.filter((x, j) => j >= i && x.tur !== "mola" && x.tur !== "bolum" && x.tur !== "son").length, () => parti(DESTE_EK), i === (r.dosyaSon || DESTE_ILK)), null));
      return ilk;
    };
    // önce haber (site/haber-once.js): manşet, gelişmeler, gündem; altından "haberin haberi" kayan akışı başlar
    const HO = window.ALBHaberOnce;
    if (HO) {
      const ilkReel = () => akis.querySelector(".birim-reel");
      const ho = HO.ciz(r, { kaynaklar, gor, BT, OB, baslikSec, AK: window.AKTAR || ((u) => u),
        hikayeyeGit: (b) => { const u = hikayeYeri.get(b); (u || ilkReel() || akis).scrollIntoView({ behavior: AZ_HAREKET ? "auto" : "smooth" }); },
        akisaGec: () => { const u = ilkReel(); if (u) u.scrollIntoView({ behavior: AZ_HAREKET ? "auto" : "smooth" }); },
        olcum: (geri) => { if (metinOzet) geri(gununOlcumu(metinOzet)); else fetch("data/metin-ozet.json", { cache: "no-cache" }).then((x) => (x.ok ? x.json() : null)).then((o) => { metinOzet = o; geri(gununOlcumu(o)); }).catch(() => {}); } });
      akis.appendChild(ho);
      parti(r.dosyaSon || DESTE_ILK);
      HO.izle(); HO.bak();
    } else {
      const ana = rlAnasayfa(r); akis.appendChild(ana); rlGozle(ana);
      parti(r.dosyaSon || DESTE_ILK);
      ana._doldur();
    }
    const u0 = akis.querySelector(".birim-reel"); if (u0) rlGuncelle(u0);
    // ilerleme çizgisi (üstte ince); deste sonlu olduğu için okurun nerede olduğunu gösterir
    let ci = document.querySelector(".deste-ilerleme");
    if (!ci) { ci = el("div", "deste-ilerleme"); ci.appendChild(el("i")); document.body.appendChild(ci); }
    desteImza = gor.length; desteYeni = 0; desteKismi = kismiVeri;
    const yp = document.querySelector(".deste-yeni"); if (yp) yp.remove();
  }
  function desteYeniBildir(n) {
    let p = document.querySelector(".deste-yeni");
    if (!p) { p = el("button", "deste-yeni"); p.type = "button"; p.onclick = () => { p.remove(); ciz(true); }; document.body.appendChild(p); }
    p.textContent = (window.DIL === "en" ? n + " new · refresh file" : n + " yeni haber · dosyayı yenile");
  }
  window.addEventListener("scroll", () => {
    const ci = document.querySelector(".deste-ilerleme i"); if (!ci || !document.documentElement.classList.contains("deste-modu")) return;
    const h = document.documentElement.scrollHeight - innerHeight; ci.style.transform = "scaleX(" + (h > 0 ? Math.min(1, scrollY / h) : 0) + ")";
  }, { passive: true });

  function ciz(basaDon, devam) {
    document.querySelectorAll("#fBolge .cip").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === bolge));
    const sc = $("fSehir"); sc.hidden = !sehir; if (sehir) sc.textContent = sehir + "  ✕";
    document.querySelectorAll("#fKonu .cip").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === (konu || "")));
    const liste = suz();
    const secOlay = olaySec && olayHarita[olaySec];
    if (olaySec && !secOlay) olaySec = null;
    gor = secOlay ? []
      : (sehir ? liste.filter((h) => kaynaklar[h.kaynak].sehir === sehir) : liste);
    const odak = odakId && haberIdx[odakId];
    if (odak && !secOlay) gor = [odak, ...gor.filter((h) => h.id !== odakId)];
    const akis = $("akis");
    const kaydir = window.scrollY;
    // destede kendiliğinden yenileme konuları yerinden oynatmaz; yeni haber varsa düğme çıkar
    const deste = desteModu() && !secOlay && !odakId && !ara && !sehir;
    document.documentElement.classList.toggle("deste-modu", deste);
    // ilk çizim küçük dosyadan (en yeni 150 haber) yapıldıysa tam liste gelince deste yeniden kurulur (okur henüz kapaktaysa)
    const kismiYenile = desteKismi && !kismiVeri;
    if (deste && !basaDon && !kismiYenile && desteImza != null && akis.querySelector(".birim")) {
      const n = gor.length - desteImza; if (n > 0) desteYeniBildir(n);
      $("canliMetin").textContent = guncellendi ? "Güncellendi · " + once(guncellendi) : "Canlı";
      return;
    }
    // tam liste geldiğinde okur akışın ortasındaysa: yeniden kurduktan sonra aynı gönderiye dön
    const capa = deste && kismiYenile && window.scrollY > innerHeight / 2 ? rlAktifId() : null, capaY = window.scrollY;
    akis.innerHTML = "";
    gundemCiz(); analizCiz(); seritCiz();
    // Paylaşılan bağlantı (#h-…): sayfa doğrudan o haberle açılır; gündem, analizler ve süzgeç gizlenir
    const odakModu = !!odakId && !secOlay;
    document.body.classList.toggle("odak-modu", odakModu);
    if (odakModu) {
      const geri = el("button", "kapat-olay odak-geri", "← Tüm haberler"); geri.type = "button";
      geri.onclick = akisaDon;
      akis.appendChild(geri);
    }
    if (secOlay) {
      akis.appendChild(olayAyrinti(secOlay));
    } else if (odakId && !odak) {
      if (arsivAraniyor !== odakId) arsivdeBul(odakId);
      const n = el("p", "bos", arsivBulunamadi === odakId ? "Paylaşılan haber bulunamadı. " : "Paylaşılan haber arşivde aranıyor… ");
      const a = el("a", null, "Arşivde ara"); a.href = "arsiv.html"; n.appendChild(a); akis.appendChild(n);
    }
    if (!haberler.length) akis.appendChild(el("p", "bos", "Henüz haber yok. Toplayıcı ilk kez çalıştığında haberler burada görünecek."));
    else if (!gor.length && !secOlay) akis.appendChild(el("p", "bos", "Bu süzgeçle eşleşen haber yok. Süzgeçleri gevşetmeyi dene."));
    if (deste && gor.length) { desteCiz(akis); if (basaDon && window.scrollY > 0) window.scrollTo({ top: 0 }); if (capa) rlCapayaDon(capa, capaY); haritaCiz(liste); return; }
    const gruplu = telefon() && !secOlay && !odakModu && !ara && !sehir;
    (gruplu ? grupla(gor.slice(0, kac)) : gor.slice(0, kac).map((h) => [h])).forEach((u, i) => {
      if (u.length > 1) { akis.appendChild(grupKart(u)); }
      else {
        const h = u[0], k = haberCiz(h); if (i === 0 && !secOlay) k.classList.add("manset");
        if (h.id === odakId) { k.classList.add("odak"); k.insertBefore(el("span", "odak-etiket", "Paylaşılan haber"), k.firstChild); }
        if (bilinen && !bilinen.has(h.id)) k.classList.add("taze");
        akis.appendChild(k);
      }
      if (i === 4 && !secOlay) akis.appendChild(sayacKartDis());
      if (i === 9 && !secOlay) { const f = fotoKart(); if (f) akis.appendChild(f); }
      if (i === 15 && !secOlay) { const u = uyduKart(); if (u) akis.appendChild(u); }
      if (i === HARITA_SIRA - 1 && HARITA_BOLUM && !secOlay) akis.appendChild(HARITA_BOLUM);
    });
    if (HARITA_BOLUM) { if (secOlay) HARITA_BOLUM.remove(); else if (!HARITA_BOLUM.isConnected || HARITA_BOLUM.parentNode !== akis) akis.appendChild(HARITA_BOLUM); }
    if (gor.length > kac) akis.appendChild(el("p", "nota nota-son", "Yükleniyor…"));
    else if (gor.length) {
      const n = el("p", "nota"); n.append("Hepsi bu kadar. Yayınların kim olduğunu ");
      const a = el("a", null, "Kaynaklar"); a.href = "kaynaklar.html"; n.appendChild(a); n.append(" sayfasında bulabilirsin."); akis.appendChild(n);
    }
    if (basaDon || odakModu) { if (window.scrollY > 0) window.scrollTo({ top: 0 }); } else window.scrollTo({ top: kaydir });
    const s = $("sayilar"); s.innerHTML = ""; s.hidden = !!secOlay;
    s.appendChild(el("b", null, gor.length.toLocaleString(YR))); s.append(" haber · ");
    s.appendChild(el("b", null, gor.filter((h) => OZ(h)).length.toLocaleString(YR))); s.append(" Türkçe · ");
    s.appendChild(el("b", null, gor.filter((h) => dk(h.tarih) < 60).length.toLocaleString(YR))); s.append(" son saatte");
    $("canliMetin").textContent = guncellendi ? "Güncellendi · " + once(guncellendi) : "Canlı";
    if (aktifId && !gor.slice(0, kac).some((h) => h.id === aktifId)) aktifId = null;
    if (aktifId) { const k = document.querySelector('.haber[data-id="' + aktifId + '"]'); if (k) k.classList.add("aktif"); }
    haritaCiz(liste);
    sonrakiYukle(); belirt();
    if (basaDon && gor[0] && !devam) aktifEt(gor[0].id, true);
    const sk = $("fKonuSil"); sk.hidden = !konu; if (konu) sk.textContent = "#" + konu + "  ✕";
  }

  // ---------------------------------------------------- veri
  let ilk = true;
  // İlk açılışta önce küçük dosya (en yeni 150 haber) gelir ve sayfa hemen çizilir; tam liste (5-6 MB) arkadan yüklenir.
  let ilkYuklendi = false;
  // telefonda sayfa yenilenince tarayıcı eski kaydırma konumuna dönmesin (eski kartlar görünüp akış takılıyordu)
  try { if (desteModu() && "scrollRestoration" in history) { history.scrollRestoration = "manual"; window.scrollTo(0, 0); } } catch (e) { /* eski tarayıcı */ }
  const sabitVeri = { k: null, lg: null, zaman: 0 };
  let tamListe = false;
  async function yukle() {
    const t = Date.now();
    const ilkTur = !ilkYuklendi;
    try {
      // Akış hafif dosyadan (son 36 saatin ilgili/özetli haberleri, ~750 KB sıkıştırılmış) gelir; tam liste (~6 MB)
      // yalnızca "Bölgeyle ilgili" süzgeci kapatılınca istenir. Kaynaklar ve logolar 10 dakikada bir yenilenir (her turda değil).
      const tam = !$("fIlgili").checked;
      const akisAl = () => fetch((tam ? "data/haberler.json?t=" : "data/haberler-akis.json?t=") + t).then((r) => { if (!r.ok) throw 0; return r.json(); })
        .catch(() => fetch("data/haberler.json?t=" + t).then((r) => r.json()));
      const tazeK = sabitVeri.k && t - sabitVeri.zaman < 6e5;
      const [k, h, o, lg, dg] = await Promise.all([
        tazeK ? sabitVeri.k : fetch("kaynaklar.json?t=" + Math.floor(t / 6e5)).then((r) => r.json()),
        // telefonda küçük dosyayla çizip sonra yeniden kurmak akışı takıltıyor: deste doğrudan hafif akış dosyasıyla kurulur
        ilkTur && !desteModu() ? fetch("data/haberler-ilk.json?t=" + t).then((r) => { if (!r.ok) throw 0; return r.json(); }).catch(akisAl) : akisAl(),
        fetch("data/olaylar.json?t=" + t).then((r) => r.json()).catch(() => ({ olaylar: [] })),
        tazeK ? sabitVeri.lg : fetch("data/logolar.json?t=" + Math.floor(t / 36e5)).then((r) => r.json()).catch(() => ({})),
        fetch("data/dogrulama.json?t=" + t).then((r) => r.json()).catch(() => ({})),
        window.ALB_BOLGE ? window.ALB_BOLGE.hazir : null,
      ]);
      if (!tazeK) { sabitVeri.k = k; sabitVeri.lg = lg; sabitVeri.zaman = t; }
      tamListe = tam;
      logolar = lg || {};
      dogrulama = (dg && dg.etiketler) || {};
      olaylar = o.olaylar || []; olayHarita = {}; olaylar.forEach((x) => (olayHarita[x.id] = x));
      kaynaklar = {}; k.forEach((x) => (kaynaklar[x.id] = x));
      // kısıtlı ülkelerde silahlı grupların resmî kanalları gösterilmez (site/bolge.js)
      const BG = window.ALB_BOLGE;
      haberler = (h.haberler || []).filter((x) => !(BG && BG.gizli(kaynaklar[x.kaynak]))).slice().sort((a, b) => (a.tarih < b.tarih ? 1 : -1));
      guncellendi = h.guncellendi; kismiVeri = !!h.ilk;
      haberIdx = { ...arsivBulunan }; haberler.forEach((x) => (haberIdx[x.id] = x));
      if (ilkTur || !h.ilk) { hashOku(); ciz(ilk); ilk = false; }
      karsilamaKapat();
      if (!h.ilk) bilinen = new Set(haberler.map((x) => x.id));
      ilkYuklendi = true;
      // küçük dosya geldiyse tam listeyi hemen arkadan getir (filtreler, arama, şehir haritası bütün haberlerle çalışsın)
      if (h.ilk) setTimeout(yukle, 50);
    } catch (e) {
      $("canliMetin").textContent = "Veri okunamadı";
      window.dispatchEvent(new Event("zbs-hata"));
    }
  }
  // karşılama ekranı (site/kutlama.js) veriler gelince kapanır
  function karsilamaKapat() { window.ZBS_HAZIR = true; window.dispatchEvent(new Event("zbs-hazir")); }

  // ---------------------------------------------------- denetimler
  ["Tümü", ...BOLGELER].forEach((b) => {
    const c = el("button", "cip", b); c.type = "button"; c.dataset.k = b;
    c.onclick = () => { bolge = b; sehir = null; kac = SAYFA; ciz(true); };
    $("fBolge").appendChild(c);
  });
  [["", "Tüm konular"], ...KONULAR.map((k) => [k, k])].forEach(([k, l]) => {
    const c = el("button", "cip", l); c.type = "button"; c.dataset.k = k;
    c.onclick = () => { konu = k || null; kac = SAYFA; ciz(true); };
    $("fKonu").appendChild(c);
  });
  $("fKonuSil").onclick = () => { konu = null; ciz(true); };
  let arsivAraniyor = null, arsivBulunamadi = null;
  const arsivBulunan = {};
  async function arsivdeBul(id) {
    arsivAraniyor = id;
    try {
      const dizin = await (await fetch("data/arsiv/dizin.json?t=" + Date.now())).json();
      for (const g of dizin.slice(0, 21)) {
        const gun = await (await fetch("data/arsiv/" + g.gun + ".json")).json();
        const h = (Array.isArray(gun) ? gun : gun.haberler || []).find((x) => x.id === id);
        if (h && kaynaklar[h.kaynak]) {
          if (h.ilgili === undefined) h.ilgili = true;
          haberIdx[h.id] = h; arsivBulunan[h.id] = h;
          if (odakId === id) ciz(true);
          return;
        }
      }
    } catch (e) { /* arşiv okunamadı */ }
    arsivBulunamadi = id;
    if (odakId === id) ciz(true);
  }
  function hashOku() {
    const m = /^#h-([0-9a-f]+)$/.exec(location.hash); odakId = m ? m[1] : null;
    // #o-<haber kimliği>: o haberin bulunduğu olayın "kim nasıl yazdı" sayfası (Telegram bağlantıları)
    const o = /^#o-([0-9a-f]+)$/.exec(location.hash);
    if (o) { const ol = olaylar.find((x) => x.haberler.includes(o[1])); if (ol) olaySec = ol.id; }
  }
  window.addEventListener("hashchange", () => { olaySec = null; hashOku(); ciz(true); });
  document.addEventListener("click", (e) => { if (!e.target.closest(".paylas")) document.querySelectorAll(".paylas-menu").forEach((m) => (m.hidden = true)); });
  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  $("fIlgili").onchange = () => { kac = SAYFA; if (!$("fIlgili").checked && !tamListe) yukle(); else ciz(true); };
  $("fOzet").onchange = () => { kac = SAYFA; ciz(true); };
  $("fAnaliz").onchange = (e) => { sadeceAnaliz = e.target.checked; kac = SAYFA; ciz(true); };
  const bul = $("fBulanik");
  bul.checked = oku("zbs-bulanik") === "1";
  document.body.classList.toggle("bulanik", bul.checked);
  bul.onchange = () => { document.body.classList.toggle("bulanik", bul.checked); sakla("zbs-bulanik", bul.checked ? "1" : "0"); };
  let bekle;
  $("fAra").addEventListener("input", (e) => { clearTimeout(bekle); bekle = setTimeout(() => { ara = e.target.value.trim().toLocaleLowerCase("tr"); kac = SAYFA; ciz(true); }, 180); });
  $("fSehir").onclick = () => { sehir = null; ciz(true); };
  $("fSehirSec").onchange = (e) => { sehir = e.target.value || null; kac = SAYFA; ciz(true); };
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input,textarea")) return;
    const i = gor.findIndex((h) => h.id === aktifId);
    const git = (j) => { const h = gor[j]; if (!h) return; const k = document.querySelector('.haber[data-id="' + h.id + '"]'); if (k) { k.scrollIntoView({ behavior: AZ_HAREKET ? "auto" : "smooth", block: "center" }); aktifEt(h.id); } };
    if (e.key === "j" || e.key === "ArrowDown") { e.preventDefault(); git(i + 1); }
    if (e.key === "k" || e.key === "ArrowUp") { e.preventDefault(); git(Math.max(0, i - 1)); }
  });

  yukle();
  setInterval(yukle, 5 * 60 * 1000);
  setInterval(() => { if (guncellendi) $("canliMetin").textContent = "Güncellendi · " + once(guncellendi); }, 60 * 1000);
})();
