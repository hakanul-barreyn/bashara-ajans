/* Sayfa sonunda "Okumaya devam et" şeridi: taslak4.js kullanmayan sayfalar için (analizler, açıklamalar).
   Kendi stilini taşır; renkler sayfanın değişkenlerinden, yoksa yedek değerlerden. */
(function () {
  "use strict";
  if (document.querySelector(".t4-devam")) return;
  var EN = document.documentElement.lang === "en" || /[?&]dil=en/.test(location.search) || (window.DIL && window.DIL === "en");
  var B = [["index.html", "Ana sayfa", "Front page", "الرئيسية"], ["gundem.html", "Gündem", "Agenda", "الأجندة"], ["gorus.html", "Görüş ve analiz", "Opinion and analysis", "رأي وتحليل"],
    ["analizler.html", "Analiz arşivi", "Analysis archive", "أرشيف التحليل"], ["dosyalar.html", "Gelişmeler", "Developments", "تطورات"], ["karsilastirmalar.html", "Kim nasıl yazdı", "Who wrote what", "مقارنة"],
    ["aciklamalar.html", "Tarafların açıklamaları", "Statements", "بيانات"], ["bolgeler.html", "Bölgeler", "Regions", "المناطق"], ["dunya-basini.html", "Dünya basını", "World press", "الصحافة العالمية"],
    ["bm.html", "BM'de bu hafta", "UN this week", "الأمم المتحدة"], ["bulten.html", "Haftalık bülten", "Weekly bulletin", "النشرة الأسبوعية"], ["tarihce.html", "Tarihçe", "History", "تاريخ"]];
  var bu = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  var st = document.createElement("style");
  st.textContent = ".t4-devam{max-width:1200px;margin:48px auto 0;padding:34px max(16px,env(safe-area-inset-left,0px)) 40px;border-top:1px solid var(--cizgi,#dcded9)}" +
    ".t4-devam h2{font-family:var(--serif,Georgia,serif);font-size:clamp(1.4rem,1.1rem + 1vw,1.8rem);margin:0 0 16px}" +
    ".t4-devam-izgara{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}" +
    ".t4-devam-k{display:grid;grid-template-columns:1fr auto;align-items:center;gap:2px 10px;padding:14px 16px;background:var(--kart,#fff);border-radius:12px;text-decoration:none;color:inherit;transition:transform .15s}" +
    ".t4-devam-k:hover{transform:translateY(-2px)}.t4-devam-ad{font-weight:600}.t4-devam-ar{grid-column:1;font-size:.9rem;color:var(--vurgu,#2f7a5b);text-align:left}" +
    ".t4-devam-ok{grid-row:1/3;grid-column:2;font-size:1.2rem;opacity:.6}.t4-devam-yukari{margin-top:20px;background:none;border:0;font:inherit;font-weight:600;font-size:.85rem;opacity:.7;cursor:pointer;padding:6px 0;color:inherit}";
  document.head.appendChild(st);
  function el(t, c, m) { var e = document.createElement(t); if (c) e.className = c; if (m != null) e.textContent = m; return e; }
  var sec = el("section", "t4-devam"), g = el("div", "t4-devam-izgara");
  sec.setAttribute("aria-label", EN ? "Keep reading" : "Okumaya devam et");
  sec.appendChild(el("h2", null, EN ? "Keep reading" : "Okumaya devam et"));
  B.filter(function (x) { return x[0] !== bu; }).forEach(function (x) {
    var a = el("a", "t4-devam-k"); a.href = x[0];
    var ar = el("span", "t4-devam-ar", x[3]); ar.lang = "ar"; ar.dir = "rtl";
    var ok = el("span", "t4-devam-ok", "→"); ok.setAttribute("aria-hidden", "true");
    a.append(el("span", "t4-devam-ad", EN ? x[2] : x[1]), ar, ok); g.appendChild(a);
  });
  var top = el("button", "t4-devam-yukari", EN ? "↑ Back to top" : "↑ Başa dön"); top.type = "button";
  top.onclick = function () { window.scrollTo({ top: 0, behavior: "smooth" }); };
  sec.append(g, top);
  var main = document.querySelector("main"); (main ? main.parentNode : document.body).insertBefore(sec, main ? main.nextSibling : null);
})();
