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

  function sayi(b) {
    temizle();
    document.title = "Alboroto · " + b.baslik;
    kok.firstElementChild.textContent = "Haftalık bülten · " + b.ad;
    document.querySelector("h1").textContent = b.baslik;
    var g = el("div", "bt-giris"); (b.giris || []).forEach(function (p) { g.appendChild(el("p", null, p)); }); kok.appendChild(g);
    if ((b.olaylar || []).length) {
      var s = bolum("Haftanın olayları", "En çok kampın haber yaptığı olaylar; altta yayınların kendi başlıkları.");
      b.olaylar.forEach(function (o) {
        var d = el("article", "bt-olay"), h = el("h3"); h.appendChild(link(o.baslik, o.sayfa || "gundem.html")); d.appendChild(h);
        if (o.ozet) d.appendChild(el("p", null, o.ozet));
        if (o.fark) d.appendChild(el("p", "bt-fark", o.fark));
        var ul = el("ul", "bt-kars");
        (o.karsilastirma || []).forEach(function (x) {
          var li = el("li"); li.style.setProperty("--kamp", KAMP_RENK[x.kamp] || "#999");
          li.append(el("b", null, x.kamp + " · " + x.yayin + ": "), x.url ? link(x.baslik, x.url, true) : document.createTextNode(x.baslik)); ul.appendChild(li);
        });
        d.appendChild(ul); s.appendChild(d);
      });
    }
    if ((b.yok || []).length) {
      var y = bolum("Türkçe yayınlarda görmedikleriniz", "İzlediğimiz Türkçe yayınların hiçbirinde çıkmayan, en az üç yayının verdiği olaylar."), w = el("div", "bt-sade");
      b.yok.forEach(function (o) { var p = el("p"); p.append(link(o.baslik, o.sayfa || "gundem.html"), document.createTextNode(" " + (o.ozet || "") + " (" + o.yayin_sayisi + " yayın)")); w.appendChild(p); });
      y.appendChild(w);
    }
    if ((b.dosyalar || []).length) {
      var ds = bolum("Dosyalarda bu hafta"), w2 = el("div", "bt-sade");
      b.dosyalar.forEach(function (d) { var p = el("p"); p.append(link(d.ad, "d/" + d.id + ".html"), document.createTextNode(" " + (d.bu_hafta || (d.olaylar || []).map(function (e) { return e.b; }).slice(0, 2).join("; ")))); w2.appendChild(p); });
      ds.appendChild(w2);
    }
    if ((b.analizler || []).length) {
      var an = bolum("Haftanın analizleri", "Uluslararası ilişkiler yayınları ve düşünce kuruluşlarından; başlıklar Türkçe, yazılar kaynağında."), w3 = el("div", "bt-sade");
      b.analizler.forEach(function (a) { var p = el("p"); p.append(el("span", "bt-kurum", a.kurum), el("br"), link(a.baslik, a.url, true), document.createTextNode(a.ozet ? " " + a.ozet : "")); w3.appendChild(p); });
      an.appendChild(w3);
    }
    if ((b.aciklamalar || []).length) {
      var ac = bolum("Tarafların açıklamaları", "Örgütlerin kendi iddialarıdır; bağımsız olarak doğrulanmadı."), w4 = el("div", "bt-sade");
      b.aciklamalar.forEach(function (a) { var p = el("p"); p.append(el("span", "bt-taraf", a.taraf), el("br"), link(a.baslik, "aciklamalar.html#a-" + a.id), document.createTextNode(a.ozet ? " " + a.ozet : "")); w4.appendChild(p); });
      ac.appendChild(w4);
    }
    var r = b.rakam || {}, rk = bolum("Rakamlarla hafta"), g2 = el("div", "bt-rakam");
    [[r.haber, "haber"], [r.yayin, "yayın"], [r.dil, "dil"], [r.olay, "olay"]].forEach(function (x) { var d = el("div"); d.append(el("b", null, (x[0] || 0).toLocaleString("tr")), el("span", null, x[1])); g2.appendChild(d); });
    rk.appendChild(g2);
    var alt = el("p", "bt-alt"); alt.append(document.createTextNode("Özetleri yapay zekâ yazar, editör onaylar; her haberin orijinali kaynağında. "), link("Bütün bültenler", "bulten.html"));
    kok.appendChild(alt);
  }

  var h = (location.search.match(/[?&]h=(\d{4}-W\d{2})/) || [])[1];
  if (h) al("data/bulten/haftalik/" + h + ".json").then(function (b) { if (b && b.durum === "yayinda") sayi(b); else al("data/bulten/haftalik/liste.json").then(liste); });
  else al("data/bulten/haftalik/liste.json").then(liste);
})();
