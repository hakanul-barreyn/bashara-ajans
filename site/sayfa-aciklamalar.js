/* aciklamalar.html: data/aciklamalar.json'dan tarafların açıklamaları; tarafa ve türe göre süzgeç. */
(function () {
  "use strict";
  var EN = document.documentElement.lang === "en" || /[?&]dil=en/.test(location.search) || (window.DIL && window.DIL === "en");
  var TUR = { askeri: ["Askerî iddia", "Military claim"], siyasi: ["Siyasi", "Political"], insani: ["İnsani", "Humanitarian"], diger: ["Diğer", "Other"] };
  var AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  var AY_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function el(t, c, m) { var e = document.createElement(t); if (c) e.className = c; if (m != null) e.textContent = m; return e; }
  function zaman(s) {
    var d = new Date(s); if (isNaN(d)) return "";
    var t = new Date(d.getTime() + 3 * 3600e3), hh = String(t.getUTCHours()).padStart(2, "0") + "." + String(t.getUTCMinutes()).padStart(2, "0");
    return EN ? t.getUTCDate() + " " + AY_EN[t.getUTCMonth()] + " · " + hh : t.getUTCDate() + " " + AY[t.getUTCMonth()] + " · " + hh;
  }
  var liste = document.querySelector(".ac-liste"), suz = document.querySelector(".ac-suz"), V = [], secili = "";
  function ciz() {
    liste.textContent = "";
    var g = V.filter(function (a) { return !secili || a.taraf === secili; });
    if (!g.length) { liste.appendChild(el("li", "ac-bos", EN ? "No statements in the last 14 days." : "Son 14 günde açıklama yok.")); return; }
    g.forEach(function (a) {
      var li = el("li", "ac-oge" + (a.metin ? " ac-haber" : "")), ust = el("div", "ac-ust");
      li.id = "a-" + a.id;
      ust.append(el("span", "ac-taraf", EN ? a.taraf_en : a.taraf), el("time", null, zaman(a.tarih)), el("span", "ac-tur", (TUR[a.tur] || TUR.diger)[EN ? 1 : 0]));
      if (a.metin) ust.appendChild(el("span", "ac-etiket", EN ? "Edited story" : "Haber"));
      var h = el("h2"), ba = el("a", null, EN && a.baslik_en ? a.baslik_en : a.baslik); ba.href = "#a-" + a.id; h.appendChild(ba);
      li.append(ust, h);
      var M = EN && a.metin_en ? a.metin_en : a.metin;
      if (M) M.forEach(function (p) { li.appendChild(el("p", null, p)); });
      else li.appendChild(el("p", null, EN && a.ozet_en ? a.ozet_en : a.ozet));
      if (a.kaynaklar && a.kaynaklar.length) {
        var k = el("p", "ac-kaynak", EN ? "Context: " : "Bağlam: ");
        a.kaynaklar.forEach(function (x, i) { if (i) k.appendChild(document.createTextNode(" · ")); var l = el("a", null, x.ad); l.href = x.url; l.target = "_blank"; l.rel = "noopener"; k.appendChild(l); });
        li.appendChild(k);
      }
      liste.appendChild(li);
    });
  }
  function al(u, bos) { return fetch(u, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : bos; }).catch(function () { return bos; }); }
  Promise.all([al("data/aciklamalar.json", { aciklamalar: [] }), al("site/aciklama-haber.json?v=1", {})])
    .then(function (R) {
      var d = R[0], E = R[1] || {};
      // editörün haberleştirdiği kayıtlar: otomatik özetin yerine geçer; 14 günlük pencereden düşse de sayfada kalır
      V = (d.aciklamalar || []).map(function (a) { return E[a.id] ? Object.assign({}, a, E[a.id], { id: a.id }) : a; });
      Object.keys(E).forEach(function (i) { if (i.charAt(0) !== "_" && !V.some(function (a) { return a.id === i; })) V.push(Object.assign({ id: i }, E[i])); });
      V.sort(function (p, q) { return String(q.tarih).localeCompare(String(p.tarih)); });
      var taraflar = []; V.forEach(function (a) { if (taraflar.indexOf(a.taraf) < 0) taraflar.push(a.taraf); });
      if (taraflar.length > 1) {
        [""].concat(taraflar).forEach(function (t) {
          var b = el("button", null, t ? (EN ? (V.find(function (a) { return a.taraf === t; }) || {}).taraf_en || t : t) : (EN ? "All" : "Tümü"));
          b.type = "button"; b.setAttribute("aria-pressed", String(t === secili));
          b.onclick = function () { secili = t; suz.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); ciz(); };
          suz.appendChild(b);
        });
      }
      ciz();
      git();
    });
  function git() {   // #a-<kimlik> bağlantısıyla gelindiyse o kayda in
    var m = /^#a-[0-9a-f]{6,}$/.test(location.hash) && document.getElementById(location.hash.slice(1));
    if (m) { m.classList.add("ac-secili"); m.scrollIntoView({ block: "start" }); }
  }
  window.addEventListener("hashchange", function () { liste.querySelectorAll(".ac-secili").forEach(function (x) { x.classList.remove("ac-secili"); }); git(); });
})();
