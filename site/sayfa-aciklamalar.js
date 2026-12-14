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
      // Masa haberi yazdıysa onun metni; yoksa yalnızca başlığı biz çeviririz, metnin kendisi Google Çeviri'de okunur
      if (M) M.forEach(function (p) { li.appendChild(el("p", null, p)); });
      else if (a.orj) li.appendChild(ceviriDugme(a));
      else li.appendChild(el("p", null, EN && a.ozet_en ? a.ozet_en : a.ozet));
      if (a.orj) li.appendChild(ozgunKutu(a));
      if (a.kaynaklar && a.kaynaklar.length) {
        var k = el("p", "ac-kaynak", EN ? "Context: " : "Bağlam: ");
        a.kaynaklar.forEach(function (x, i) { if (i) k.appendChild(document.createTextNode(" · ")); var l = el("a", null, x.ad); l.href = x.url; l.target = "_blank"; l.rel = "noopener"; k.appendChild(l); });
        li.appendChild(k);
      }
      liste.appendChild(li);
    });
  }
  // Özgün metin: düğmeyle açılır; yalnızca metin (bağlantılar ve kanal adresleri toplayıcıda ayıklandı). Okur kopyalayıp kendisi çevirebilir.
  var DIL_AD = { ar: ["Arapça", "Arabic"], en: ["İngilizce", "English"], he: ["İbranice", "Hebrew"], fa: ["Farsça", "Persian"], tr: ["Türkçe", "Turkish"] };
  function parcala(t, n) {
    var P = [], g = "";
    String(t).split(/(\n+|(?<=[.!؟?。])\s+)/).forEach(function (x) {
      if (!x) return;
      if ((g + x).length > n && g.trim()) { P.push(g.trim()); g = ""; }
      g += x;
      while (g.length > n) { P.push(g.slice(0, n)); g = g.slice(n); }
    });
    if (g.trim()) P.push(g.trim());
    return P;
  }
  function gceviri(t) { return "https://translate.google.com/?sl=auto&tl=" + (EN ? "en" : "tr") + "&op=translate&text=" + encodeURIComponent(t); }
  function ceviriDugme(a) {
    var d = el("div", "ac-gcev"), P = parcala(a.orj, 1200);
    P.forEach(function (p, i) {
      var l = el("a", "ac-gcev-dugme", (EN ? "Read in Google Translate" : "Google Çeviri'de oku") + (P.length > 1 ? " (" + (i + 1) + "/" + P.length + ")" : "") + " ↗");
      l.href = gceviri(p); l.target = "_blank"; l.rel = "noopener noreferrer"; d.appendChild(l);
    });
    d.appendChild(el("p", "ac-gcev-not", EN ? "The group’s own statement, unverified. The translation is Google’s machine translation, not Alboroto’s."
      : "Örgütün kendi açıklaması; doğrulanmadı. Çeviri Google'ın makine çevirisidir, Alboroto'nun değil."));
    return d;
  }
  function ozgunKutu(a) {
    var d = el("div", "ac-orj"), dil = (DIL_AD[a.orj_dil] || DIL_AD.ar)[EN ? 1 : 0];
    var ac = el("button", "ac-orj-ac", (EN ? "Show original text (" : "Özgün metni göster (") + dil + ")"); ac.type = "button"; ac.setAttribute("aria-expanded", "false");
    var ic = el("div", "ac-orj-ic"); ic.hidden = true;
    var q = el("blockquote", "ac-orj-metin", a.orj); q.lang = a.orj_dil || "ar"; q.dir = /^(ar|he|fa)$/.test(a.orj_dil || "ar") ? "rtl" : "ltr";
    var arac = el("div", "ac-orj-arac");
    var kop = el("button", null, EN ? "Copy" : "Kopyala"); kop.type = "button";
    kop.onclick = function () {
      var bitti = function () { kop.textContent = EN ? "Copied" : "Kopyalandı"; setTimeout(function () { kop.textContent = EN ? "Copy" : "Kopyala"; }, 1800); };
      try { navigator.clipboard.writeText(a.orj).then(bitti, sec); } catch (e) { sec(); }
      function sec() { var r = document.createRange(); r.selectNodeContents(q); var w = getSelection(); w.removeAllRanges(); w.addRange(r); }
    };
    arac.appendChild(kop);
    ic.append(q, arac, el("p", "ac-orj-not", EN ? "The group’s own text, unedited and unverified. Links and channel addresses removed." : "Örgütün kendi metni; düzenlenmedi, doğrulanmadı. Bağlantılar ve kanal adresleri çıkarıldı."));
    ac.onclick = function () { ic.hidden = !ic.hidden; ac.setAttribute("aria-expanded", String(!ic.hidden)); ac.textContent = ic.hidden ? (EN ? "Show original text (" : "Özgün metni göster (") + dil + ")" : (EN ? "Hide original text" : "Özgün metni gizle"); };
    d.append(ac, ic); return d;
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
