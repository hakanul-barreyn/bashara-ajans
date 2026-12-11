/* bulten.html: yayımlanmış haftalık bültenler. ?h=2026-W49 tek sayı, yoksa liste. Veri: data/bulten/haftalik/ (yalnız onaylılar). */
(function () {
  "use strict";
  var EN = document.documentElement.lang === "en" || /[?&]dil=en/.test(location.search);
  var KAMP_RENK = { "Filistin": "#2f8f5b", "Arap dünyası": "#7fbf9e", "İran": "#c9a227", "Türkiye": "#d0453b", "İsrail": "#3b6fd0", "Batı": "#8d948f", "Yemen": "#9c6b3e", "Diğer": "#6b746f" };
  var kok = document.getElementById("bulten");
  function el(t, c, m) { var e = document.createElement(t); if (c) e.className = c; if (m != null) e.textContent = m; return e; }
  function link(m, href, dis) { var a = el("a", null, m); a.href = href; if (dis) { a.target = "_blank"; a.rel = "noopener nofollow"; } return a; }
  function al(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function temizle() { while (kok.children.length > 2) kok.removeChild(kok.lastChild); }
  function bolum(ad, not) { var s = el("section", "bt-bolum"); s.appendChild(el("h2", null, ad)); if (not) s.appendChild(el("p", "bt-not", not)); kok.appendChild(s); return s; }

  function liste(L) {
    temizle(); document.querySelector("h1").textContent = "Haftalık bülten";
    kok.appendChild(el("p", "bt-giris", "Her pazartesi: geçen haftanın olayları, aynı olayı farklı kamplardan yayınların nasıl yazdığı, Türkçe yayınlarda görmedikleriniz, analizler ve süren dosyalar. Editör onayıyla yayımlanır."));
    var bs = (L && L.bultenler) || [];
    if (!bs.length) { kok.appendChild(el("p", "bt-bos", "İlk bülten yakında burada.")); return; }
    var ol = el("ol", "bt-liste");
    bs.forEach(function (b) { var li = el("li"), a = link("", "bulten.html?h=" + encodeURIComponent(b.hafta)); a.append(el("small", null, b.ad), el("strong", null, b.baslik)); li.appendChild(a); ol.appendChild(li); });
    kok.appendChild(ol);
  }

  // Tek sayı: A4 gazete sayfası. Künye (ALBOROTO ortada, solda sayı, sağda tarih), manşet ve giriş iki sütun,
  // birinci olay "ana haber" + kim nasıl yazdı kutusu, öteki olaylar üç sütun; yan kutu: Türkçe yayınlarda görmedikleriniz.
  function sayi(b) {
    temizle(); kok.textContent = ""; kok.classList.add("bt-sayi");
    document.title = "Alboroto · " + b.baslik;
    var hn = (b.hafta.match(/W(\d+)/) || [])[1], yil = (b.hafta.match(/^(\d{4})/) || [])[1];
    var kag = el("article", "gz-kagit");
    var kunye = el("header", "gz-kunye");
    kunye.append(el("span", "gz-k-sol", yil + " · " + (+hn) + ". hafta"), el("span", "gz-k-ad", "ALBOROTO"), el("span", "gz-k-sag", b.ad));
    kag.appendChild(kunye);
    kag.appendChild(el("div", "gz-k-alt", "Haftalık bülten · Filistin ve bölge, dünya basınından"));
    var man = el("section", "gz-manset");
    man.appendChild(el("h1", null, b.baslik));
    if ((b.giris || []).length) { var gr = el("div", "gz-giris"); b.giris.forEach(function (p) { gr.appendChild(el("p", null, p)); }); man.appendChild(gr); }
    kag.appendChild(man);

    var O = b.olaylar || [];
    function kars(o) {
      var ul = el("ul", "gz-kars");
      (o.karsilastirma || []).forEach(function (x) {
        var li = el("li"); li.style.setProperty("--kamp", KAMP_RENK[x.kamp] || "#8d948f");
        li.append(el("span", "gz-kamp", x.kamp + " · " + x.yayin), x.url ? link(x.baslik, x.url, true) : el("span", null, x.baslik)); ul.appendChild(li);
      });
      return ul;
    }
    var govde = el("div", "gz-govde"), sol = el("div", "gz-sol"), yan = el("aside", "gz-yan");
    if (O.length) {
      var a0 = O[0], ana = el("section", "gz-ana");
      ana.appendChild(el("span", "gz-ust", "Haftanın olayı"));
      var h2 = el("h2"); h2.appendChild(link(a0.baslik, a0.sayfa || "gundem.html")); ana.appendChild(h2);
      if (a0.ozet) ana.appendChild(el("p", "gz-ozet", a0.ozet));
      if (a0.fark) ana.appendChild(el("p", "gz-fark", a0.fark));
      if ((a0.karsilastirma || []).length) { var kb = el("div", "gz-kutu"); kb.appendChild(el("span", "gz-ust", "Kim nasıl yazdı")); kb.appendChild(kars(a0)); ana.appendChild(kb); }
      sol.appendChild(ana);
    }
    if (O.length > 1) {
      var dig = el("section", "gz-diger");
      O.slice(1).forEach(function (o) {
        var d = el("article", "gz-olay"), h3 = el("h3"); h3.appendChild(link(o.baslik, o.sayfa || "gundem.html")); d.appendChild(h3);
        if (o.ozet) d.appendChild(el("p", null, o.ozet));
        if (o.fark) d.appendChild(el("p", "gz-fark", o.fark));
        if ((o.karsilastirma || []).length) d.appendChild(kars(o));
        dig.appendChild(d);
      });
      var digerBolum = dig;
    }
    if ((b.yok || []).length) {
      var y = el("section", "gz-yok"); y.appendChild(el("h4", null, "Türkçe yayınlarda görmedikleriniz"));
      y.appendChild(el("p", "gz-not", "İzlediğimiz Türkçe yayınların hiçbirinde çıkmayan, en az üç yayının verdiği olaylar."));
      b.yok.forEach(function (o) { var p = el("p"); p.append(link(o.baslik, o.sayfa || "gundem.html"), document.createTextNode(" " + (o.ozet || "")), el("span", "gz-sayi", " " + o.yayin_sayisi + " yayın")); y.appendChild(p); });
      yan.appendChild(y);
    }
    if ((b.aciklamalar || []).length) {
      var ac = el("section", "gz-yan-b"); ac.appendChild(el("h4", null, "Tarafların açıklamaları"));
      b.aciklamalar.forEach(function (a) { var p = el("p"); p.append(el("span", "gz-taraf", a.taraf), link(a.baslik, "aciklamalar.html#a-" + a.id)); ac.appendChild(p); });
      ac.appendChild(el("p", "gz-not", "Örgütlerin kendi iddialarıdır; bağımsız olarak doğrulanmadı."));
      yan.appendChild(ac);
    }
    var r = b.rakam || {}, rk = el("section", "gz-yan-b gz-rakam"); rk.appendChild(el("h4", null, "Rakamlarla hafta"));
    [[r.haber, "haber"], [r.yayin, "yayın"], [r.dil, "dil"], [r.olay, "olay"]].forEach(function (x) { var d = el("div"); d.append(el("b", null, (x[0] || 0).toLocaleString("tr")), el("span", null, x[1])); rk.appendChild(d); });
    yan.appendChild(rk);
    govde.append(sol, yan); kag.appendChild(govde);
    if (typeof digerBolum !== "undefined") kag.appendChild(digerBolum);

    if ((b.dosyalar || []).length || (b.analizler || []).length) {
      var alt = el("div", "gz-alt");
      if ((b.dosyalar || []).length) {
        var ds = el("section"); ds.appendChild(el("h4", null, "Dosyalarda bu hafta"));
        b.dosyalar.forEach(function (d) { var p = el("p"); p.append(link(d.ad, "d/" + d.id + ".html"), document.createTextNode(" " + (d.bu_hafta || (d.olaylar || []).map(function (e) { return e.b; }).slice(0, 2).join("; ")))); ds.appendChild(p); });
        alt.appendChild(ds);
      }
      if ((b.analizler || []).length) {
        var an = el("section"); an.appendChild(el("h4", null, "Haftanın analizleri"));
        b.analizler.forEach(function (a) { var p = el("p"); p.append(el("span", "gz-kurum", a.kurum), link(a.baslik, a.url, true), document.createTextNode(a.ozet ? " " + a.ozet : "")); an.appendChild(p); });
        alt.appendChild(an);
      }
      kag.appendChild(alt);
    }
    var dip = el("footer", "gz-dip");
    dip.append(el("span", null, "Özetleri yapay zekâ yazar, editör onaylar; her haberin orijinali kaynağında."), el("span", null, "alborotonews.com · iletisim@alborotonews.com"));
    kag.appendChild(dip);
    kok.appendChild(kag);
    var ar = el("p", "gz-arac"), yz = el("button", null, "Yazdır / PDF"); yz.type = "button"; yz.onclick = function () { window.print(); };
    ar.append(link("‹ Bütün bültenler", "bulten.html"), yz); kok.appendChild(ar);
  }

  var h = (location.search.match(/[?&]h=(\d{4}-W\d{2})/) || [])[1];
  if (h) al("data/bulten/haftalik/" + h + ".json").then(function (b) { if (b && b.durum === "yayinda") sayi(b); else al("data/bulten/haftalik/liste.json").then(liste); });
  else al("data/bulten/haftalik/liste.json").then(liste);
})();
