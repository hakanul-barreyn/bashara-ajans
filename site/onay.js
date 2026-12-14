// Video kapakları için izin (KVKK): kapaklar YouTube'un (Google) sunucusundan gelir; izin verilmeden yüklenmez.
// Kutu yalnızca sayfada video varsa çıkar. Seçim tarayıcıda saklanır; [data-cerez] öğesine tıklanınca yeniden sorulur.
// Kapak hqdefault (her videoda bulunur); gelmezse ya da YouTube'un 120 piksellik "kapak yok" resmi gelirse kutu kapaksız kalır.
(function () {
  var ANAHTAR = "alb-video-onay", EN = (document.documentElement.lang || "").indexOf("en") === 0;
  function oku() { try { return localStorage.getItem(ANAHTAR); } catch (e) { return null; } }
  function yaz(v) { try { localStorage.setItem(ANAHTAR, v); } catch (e) {} }
  function kapakUrl(id) { return "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg"; }
  function kapakKoy(kutu, id) {
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || "") || kutu.querySelector("img.yt-kapak")) return;
    var im = new Image(); im.className = "yt-kapak"; im.alt = ""; im.decoding = "async"; im.referrerPolicy = "no-referrer";
    im.onload = function () { if (im.naturalWidth <= 120) return im.remove(); kutu.classList.add("kapakli"); };
    im.onerror = function () { im.remove(); };
    im.src = kapakUrl(id);
    kutu.insertBefore(im, kutu.firstChild);
  }
  function kapaklar() {
    document.querySelectorAll(".mk-video").forEach(function (f) { var b = f.querySelector(".mk-video-ac"); if (b) kapakKoy(b, f.getAttribute("data-yt")); });
    document.querySelectorAll("[data-yt-kapak]").forEach(function (k) { kapakKoy(k, k.getAttribute("data-yt-kapak")); });
  }
  function videoVar() { return document.querySelector(".mk-video, [data-yt-kapak]"); }
  function kutuAc() {
    if (document.getElementById("albOnay")) return;
    var d = document.createElement("div"); d.id = "albOnay"; d.className = "alb-onay"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", EN ? "Video thumbnails" : "Video kapakları");
    var p = document.createElement("p");
    p.textContent = EN ? "Video thumbnails on this page load from YouTube (Google). If you allow it, your IP address and browser details are sent to Google. YouTube may set cookies when you play a video."
      : "Bu sayfadaki video kapakları YouTube’dan (Google) yüklenir. İzin verirseniz IP adresiniz ve tarayıcı bilgileriniz Google’a iletilir. Videoyu oynattığınızda YouTube çerez kullanabilir.";
    var kab = document.createElement("button"); kab.type = "button"; kab.className = "alb-onay-evet"; kab.textContent = EN ? "Accept" : "Kabul et";
    var red = document.createElement("button"); red.type = "button"; red.className = "alb-onay-hayir"; red.textContent = EN ? "Decline" : "Reddet";
    kab.onclick = function () { yaz("evet"); d.remove(); kapaklar(); try { window.dispatchEvent(new Event("alb-onay")); } catch (e) {} };
    red.onclick = function () { yaz("hayir"); d.remove(); };
    var dg = document.createElement("div"); dg.className = "alb-onay-dugme"; dg.append(red, kab);
    d.append(p, dg); document.body.appendChild(d);
  }
  function basla() {
    if (!videoVar()) return;
    var o = oku();
    if (o === "evet") kapaklar(); else if (o !== "hayir") kutuAc();
  }
  window.albVideoOnay = basla;   // ana sayfa video şeridi çizilince yeniden çağrılır
  document.addEventListener("click", function (e) {
    var c = e.target.closest && e.target.closest("[data-cerez]"); if (!c) return;
    e.preventDefault(); try { localStorage.removeItem(ANAHTAR); } catch (x) {}
    document.querySelectorAll("img.yt-kapak").forEach(function (i) { i.remove(); });
    document.querySelectorAll(".kapakli").forEach(function (k) { k.classList.remove("kapakli"); });
    if (videoVar()) kutuAc();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", basla); else basla();
})();
