/* gunluk.html: site/gunluk.json'dan iki tablo (toplu ölümler, asker ölümleri); bölgeye ve türe göre süzgeç. */
(function () {
  "use strict";
  var EN = document.documentElement.lang === "en" || /[?&]dil=en/.test(location.search) || (window.DIL && window.DIL === "en");
  var AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  var AY_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function el(t, c, m) { var e = document.createElement(t); if (c) e.className = c; if (m != null) e.textContent = m; return e; }
  function tarih(s) { var p = s.split("-"); return +p[2] + " " + (EN ? AY_EN : AY)[+p[1] - 1] + " " + p[0]; }
  function ad(sozluk, k) { var v = sozluk[k]; return v ? v[EN ? 1 : 0] : k; }
  function kur(bolum, D) {
    var anahtar = bolum.dataset.tablo, V = (D[anahtar] || []).slice().sort(function (a, b) { return a.tarih < b.tarih ? -1 : 1; });
    var suz = bolum.querySelector(".gl-suz"), tablo = bolum.querySelector("table"), secim = { bolge: "", tur: "" };
    function secici(alan, etiket, sozluk) {
      var lab = el("label", null, etiket), s = el("select");
      s.appendChild(el("option", null, EN ? "All" : "Hepsi")).value = "";
      var gorulen = []; V.forEach(function (o) { if (gorulen.indexOf(o[alan]) < 0) gorulen.push(o[alan]); });
      Object.keys(sozluk).forEach(function (k) { if (gorulen.indexOf(k) >= 0) { var op = el("option", null, ad(sozluk, k)); op.value = k; s.appendChild(op); } });
      s.addEventListener("change", function () { secim[alan] = s.value; ciz(); });
      lab.appendChild(s); suz.appendChild(lab);
    }
    secici("bolge", EN ? "Area" : "Bölge", D.bolgeler);
    secici("tur", EN ? "Type" : "Tür", D.turler);
    var sayac = el("span", "gl-sayi"); suz.appendChild(sayac);
    var bas = el("thead"), tr = el("tr");
    [EN ? "Date" : "Tarih", EN ? "Place" : "Yer", EN ? "Type" : "Tür", EN ? "Killed" : "Ölü", EN ? "What happened" : "Ne oldu", EN ? "Sources" : "Kaynaklar"].forEach(function (b) { tr.appendChild(el("th", null, b)); });
    bas.appendChild(tr); tablo.appendChild(bas);
    var govde = el("tbody"); tablo.appendChild(govde);
    function ciz() {
      govde.textContent = "";
      var g = V.filter(function (o) { return (!secim.bolge || o.bolge === secim.bolge) && (!secim.tur || o.tur === secim.tur); });
      sayac.textContent = g.length + (EN ? " incidents" : " olay");
      if (!g.length) { var r = el("tr", "gl-bos"), td = el("td", null, EN ? "No incidents match." : "Eşleşen olay yok."); td.colSpan = 6; r.appendChild(td); govde.appendChild(r); return; }
      g.forEach(function (o) {
        var r = el("tr"), y = el("td", "y"), k = el("td", "k");
        y.append(el("b", null, EN ? o.yer_en : o.yer), el("span", null, ad(D.bolgeler, o.bolge)));
        (o.kaynaklar || []).forEach(function (q) { var a = el("a", null, q.ad); a.href = q.url; a.target = "_blank"; a.rel = "noopener"; k.appendChild(a); });
        if (o.kaynak_sayi) k.appendChild(el("small", null, (EN ? "Figure: " + (o.kaynak_sayi_en || o.kaynak_sayi) : "Sayı: " + o.kaynak_sayi)));
        var tt = el("td"); tt.appendChild(el("span", "gl-tur", ad(D.turler, o.tur)));
        r.append(el("td", "t", tarih(o.tarih)), y, tt, el("td", "o", EN ? o.olu_metin_en : o.olu_metin), el("td", null, EN ? o.ozet_en : o.ozet), k);
        govde.appendChild(r);
      });
    }
    ciz();
  }
  fetch("site/gunluk.json?v=2", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (D) {
    document.querySelectorAll(".gl-bolum").forEach(function (b) { kur(b, D); });
  }).catch(function () {
    document.querySelectorAll(".gl-tablo").forEach(function (t) { t.textContent = EN ? "Could not load." : "Yüklenemedi."; });
  });
})();
