// Okuma listesi: "okudum" işaretleri bu tarayıcıda saklanır; arama ve okunanları gizleme.
(function () {
  "use strict";
  var ANAHTAR = "alboroto-okuma-ateskese";
  var okunan = {};
  try { okunan = JSON.parse(localStorage.getItem(ANAHTAR) || "{}") || {}; } catch (e) { okunan = {}; }
  var kutular = document.querySelectorAll("input[data-dn]");
  var toplam = document.querySelectorAll(".ok-satir").length;
  function kaydet() { try { localStorage.setItem(ANAHTAR, JSON.stringify(okunan)); } catch (e) { /* özel pencere */ } }
  function boya() {
    var n = 0;
    Object.keys(okunan).forEach(function (k) { if (okunan[k] && document.getElementById("dn" + k)) n++; });
    kutular.forEach(function (k) {
      var on = !!okunan[k.getAttribute("data-dn")]; k.checked = on;
      var kap = k.closest(".ok-satir, .ok-kart"); if (kap) kap.classList.toggle("okundu", on);
    });
    document.getElementById("okSayac").textContent = n + " / " + toplam + " okundu";
    document.getElementById("okCubuk").style.width = (toplam ? (100 * n / toplam) : 0) + "%";
    suz();
  }
  kutular.forEach(function (k) {
    k.addEventListener("change", function () { okunan[k.getAttribute("data-dn")] = k.checked; kaydet(); boya(); });
  });
  var ara = document.getElementById("okAra"), gizle = document.getElementById("okGizle");
  function suz() {
    var q = (ara.value || "").trim().toLocaleLowerCase("tr");
    document.querySelectorAll(".ok-bolum").forEach(function (b) {
      var gorunen = 0;
      b.querySelectorAll(".ok-satir").forEach(function (s) {
        var uy = (!q || s.textContent.toLocaleLowerCase("tr").indexOf(q) >= 0) && !(gizle.checked && s.classList.contains("okundu"));
        s.classList.toggle("ok-gizli", !uy); if (uy) gorunen++;
      });
      b.classList.toggle("ok-gizli", gorunen === 0);
      if (q && gorunen) b.open = true;
    });
  }
  ara.addEventListener("input", suz); gizle.addEventListener("change", suz);
  boya();
})();
