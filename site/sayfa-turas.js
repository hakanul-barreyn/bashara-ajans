/* kultur.html (El-Turas): günün kültür haberlerinin altına kalıcı bölümler, site/turas.json'dan.
   Yıkılan miras · Yaşayan gelenek · Edebiyat ve şiir · Dünya Mirası. Metin dil sözlüğünden geçmez (data-cevirme). */
(function () {
  "use strict";
  var kok = document.getElementById("turas"); if (!kok) return;
  var EN = window.DIL === "en";
  function el(t, c, m) { var e = document.createElement(t); if (c) e.className = c; if (m != null) e.textContent = m; return e; }
  function s(o, a) { return (EN && o[a + "_en"]) || o[a]; }
  function kaynaklar(L) {
    var k = el("p", "tr-kay"); k.appendChild(el("span", null, EN ? "Sources: " : "Kaynaklar: "));
    (L || []).forEach(function (q, i) { if (i) k.appendChild(document.createTextNode(" · ")); var a = el("a", null, q.ad); a.href = q.url; a.target = "_blank"; a.rel = "noopener"; k.appendChild(a); });
    return k;
  }
  function bolum(id, tr, en, ar, giris) {
    var b = el("section", "tr-bolum"); b.id = id;
    var h = el("header", "t4-bas"); h.appendChild(el("i", "t4-serit kisa"));
    h.appendChild(el("h2", null, EN ? en : tr));
    var a = el("span", "t4-ar", ar); a.lang = "ar"; a.dir = "rtl"; a.setAttribute("aria-hidden", "true"); h.appendChild(a);
    if (giris) h.appendChild(el("p", "t4-bas-not", giris));
    b.appendChild(h); kok.appendChild(b); return b;
  }
  var FOTO = {};
  // Kart görseli: Commons fotoğrafı (gorsel dalı turas/), yoksa tatriz deseni ve Arapça ad
  function gorsel(o) {
    var k = FOTO[o.id], f = el("figure", "tr-foto");
    if (k) {
      var yol = new URL("data/gorsel/turas/" + k.dosya, location.href).href, im = el("img");
      im.alt = EN ? k.en : k.tr; im.loading = "lazy"; im.decoding = "async";
      im.src = location.protocol === "https:" && window.AKTAR ? window.AKTAR(yol, 720) : yol;
      im.onerror = function () { if (im.src !== yol) im.src = yol; else { f.textContent = ""; f.className = "tr-foto tr-desen"; f.appendChild(el("span", null, o.ar)); } };
      f.appendChild(im);
      var c = el("figcaption"); var a = el("a", null, (EN ? k.en : k.tr) + " · " + (k.yazar || "") + (k.lisans ? " · " + k.lisans : "") + " · Wikimedia Commons");
      if (k.sayfa) { a.href = k.sayfa; a.target = "_blank"; a.rel = "noopener"; } c.appendChild(a); f.appendChild(c);
    } else { f.className = "tr-foto tr-desen"; var sp = el("span", null, o.ar); sp.lang = "ar"; sp.dir = "rtl"; f.appendChild(sp); }
    return f;
  }
  function baslik(o, etiket) {
    var h = el(etiket || "h3"), q = (o.kaynak || [])[0];
    if (q) { var a = el("a", null, s(o, "ad")); a.href = q.url; a.target = "_blank"; a.rel = "noopener"; h.appendChild(a); } else h.textContent = s(o, "ad");
    return h;
  }
  var DURUM = { yikildi: ["Yıkıldı", "Destroyed"], hasarli: ["Hasarlı", "Damaged"], tehlike: ["Tehlike listesinde", "On the Danger List"] };
  Promise.all([fetch("site/turas.json?v=2").then(function (r) { return r.json(); }),
    fetch("data/gorsel/turas/kapak.json").then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })]).then(function (R) {
    var D = R[0]; (R[1] || []).forEach(function (k) { FOTO[k.ad] = k; });
    kok.setAttribute("data-cevirme", "");
    // 1. Yıkılan miras
    var b = bolum("miras", "Yıkılan miras", "Heritage under fire", "التراث المدمّر", s(D.miras_ozet, EN ? "en" : "tr"));
    b.appendChild(kaynaklar(D.miras_ozet.kaynak));
    var g = el("div", "tr-izgara");
    D.miras.forEach(function (o) {
      var k = el("article", "tr-kart tr-" + o.durum); k.appendChild(gorsel(o));
      var ust = el("div", "tr-ust"); ust.appendChild(el("span", "tr-durum", DURUM[o.durum][EN ? 1 : 0])); ust.appendChild(el("span", "tr-tarih", o.tarih)); k.appendChild(ust);
      k.appendChild(baslik(o));
      var a = el("p", "tr-arad", o.ar); a.lang = "ar"; a.dir = "rtl"; k.appendChild(a);
      k.appendChild(el("p", "tr-yer", s(o, "yer") + " · " + s(o, "donem")));
      k.appendChild(el("p", null, s(o, "metin"))); k.appendChild(kaynaklar(o.kaynak)); g.appendChild(k);
    });
    b.appendChild(g);
    // 2. Yaşayan gelenek
    b = bolum("gelenek", "Yaşayan gelenek", "Living tradition", "التراث الحي", EN ? "Practices inscribed on UNESCO’s Representative List of the Intangible Cultural Heritage of Humanity." : "UNESCO’nun İnsanlığın Somut Olmayan Kültürel Mirası Temsilî Listesi’ne giren gelenekler.");
    g = el("div", "tr-izgara iki");
    D.gelenek.forEach(function (o) {
      var k = el("article", "tr-kart tr-gelenek"); k.appendChild(gorsel(o));
      var ust = el("div", "tr-ust"); ust.appendChild(el("span", "tr-yil", "UNESCO " + o.yil)); k.appendChild(ust);
      k.appendChild(baslik(o));
      var a = el("p", "tr-arad", o.ar); a.lang = "ar"; a.dir = "rtl"; k.appendChild(a);
      k.appendChild(el("p", null, s(o, "metin"))); k.appendChild(kaynaklar(o.kaynak)); g.appendChild(k);
    });
    b.appendChild(g);
    var n = el("p", "tr-not", s(D.gelenek_not, EN ? "en" : "tr")); b.appendChild(n); b.appendChild(kaynaklar(D.gelenek_not.kaynak));
    // 3. Edebiyat ve şiir
    b = bolum("edebiyat", "Edebiyat ve şiir", "Literature and poetry", "الأدب والشعر", null);
    g = el("div", "tr-izgara iki");
    D.edebiyat.forEach(function (o) {
      var k = el("article", "tr-kart tr-yazar"); k.appendChild(gorsel(o));
      var bas = el("div", "tr-yazar-bas"); bas.appendChild(baslik(o));
      var a = el("span", "tr-arad", o.ar); a.lang = "ar"; a.dir = "rtl"; bas.appendChild(a); k.appendChild(bas);
      k.appendChild(el("p", "tr-yer", o.yillar)); k.appendChild(el("p", null, s(o, "metin"))); k.appendChild(kaynaklar(o.kaynak)); g.appendChild(k);
    });
    b.appendChild(g); b.appendChild(el("p", "tr-not", s(D.edebiyat_not, EN ? "en" : "tr"))); b.appendChild(kaynaklar(D.edebiyat_not.kaynak));
    // 4. Dünya Mirası
    b = bolum("dunya-mirasi", "Dünya Mirası alanları", "World Heritage sites", "مواقع التراث العالمي", EN ? "Palestine’s five sites on UNESCO’s World Heritage List, in order of inscription." : "Filistin’in UNESCO Dünya Mirası Listesi’ndeki beş alanı, listeye giriş sırasıyla.");
    var ol = el("div", "tr-izgara");
    D.dunya.forEach(function (o) {
      var k = el("article", "tr-kart tr-dunya"); k.appendChild(gorsel(o));
      var ust = el("div", "tr-ust"); ust.appendChild(el("span", "tr-yil", "UNESCO " + o.yil)); ust.appendChild(el("span", null, s(o, "yer"))); k.appendChild(ust);
      k.appendChild(baslik(o));
      var a = el("p", "tr-arad", o.ar); a.lang = "ar"; a.dir = "rtl"; k.appendChild(a);
      k.appendChild(el("p", null, s(o, "metin"))); k.appendChild(kaynaklar(o.kaynak)); ol.appendChild(k);
    });
    b.appendChild(ol);
    if (location.hash) { var hedef = document.getElementById(location.hash.slice(1)); if (hedef) hedef.scrollIntoView(); }
  }).catch(function () {});
})();
