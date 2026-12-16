// Video kapakları için izin (KVKK): kapaklar YouTube'un (Google) sunucusundan gelir; izin verilmeden yüklenmez.
// Kutu yalnızca sayfada video varsa çıkar. Seçim tarayıcıda saklanır; [data-cerez] öğesine tıklanınca yeniden sorulur.
// Kapak hqdefault (her videoda bulunur); gelmezse ya da YouTube'un 120 piksellik "kapak yok" resmi gelirse kutu kapaksız kalır.
(function () {
  var ANAHTAR = "alb-video-onay", EN = (document.documentElement.lang || "").indexOf("en") === 0;
  function oku() { try { return localStorage.getItem(ANAHTAR); } catch (e) { return null; } }
  function yaz(v) { try { localStorage.setItem(ANAHTAR, v); } catch (e) {} }
  function kapakUrl(id) { return "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg"; }
  // Kapak katmanı: [data-yt-kapak] kutusunun en altına konur. Dikey (Shorts) videoda YouTube kapağı yanları siyah 4:3 bir resim:
  // görüntünün kendisi ortadaki 9:16 pencerede gösterilir, yanlar aynı resmin bulanık hâliyle dolar.
  // [data-yt-anim] varsa hareketli kapak: YouTube'un videodan aldığı üç kare (hq1–hq3) kapağın üstünde sırayla belirir.
  // Oynatıcı yüklenmez, video oynamaz; yalnızca birkaç resim. Kutu ekrandayken döner, hareket azaltma tercihinde durur.
  var STIL = ".yt-katman{position:absolute;inset:0;z-index:-2;overflow:hidden;display:block}" +
    ".yt-katman img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}" +
    ".yt-arka{filter:blur(18px) brightness(.55);transform:scale(1.15)}" +
    ".yt-on{position:absolute;top:0;bottom:0;left:50%;transform:translateX(-50%);aspect-ratio:9/16;height:100%;overflow:hidden;display:block}" +
    ".yt-on img{left:50%;width:auto;min-width:0;height:100%;transform:translateX(-50%);object-fit:fill;aspect-ratio:4/3;inset:auto;top:0}" +
    ".yt-kare{opacity:0;transition:opacity 1s ease}.yt-kare.aktif{opacity:1;animation:ytKen 3.2s ease-out both}" +
    "@keyframes ytKen{from{transform:scale(1)}to{transform:scale(1.06)}}" +
    ".yt-on .yt-kare.aktif{animation:none}" +
    "@media (prefers-reduced-motion:reduce){.yt-kare{transition:none}.yt-kare.aktif{animation:none}}";
  function stilKoy() { if (document.getElementById("ytKatmanStil")) return; var st = document.createElement("style"); st.id = "ytKatmanStil"; st.textContent = STIL; document.head.appendChild(st); }
  function resim(u, sinif, ok, hata) {
    var im = new Image(); im.className = sinif; im.alt = ""; im.decoding = "async"; im.referrerPolicy = "no-referrer";
    im.onload = function () { if (im.naturalWidth <= 120) { im.remove(); if (hata) hata(); } else if (ok) ok(im); };   // 120 px: YouTube'un "resim yok" yer tutucusu
    im.onerror = function () { im.remove(); if (hata) hata(); };
    im.src = u; return im;
  }
  var ANIM = [], GOZ = null, HAREKET = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  function kapakKoy(kutu, id) {
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || "") || kutu.querySelector(".yt-katman, img.yt-kapak")) return;
    stilKoy();
    var dikey = kutu.classList.contains("dikey"), kat = document.createElement("span"); kat.className = "yt-katman"; kat.setAttribute("aria-hidden", "true");
    var sahne = kat;
    if (dikey) { kat.appendChild(resim(kapakUrl(id), "yt-arka")); sahne = document.createElement("span"); sahne.className = "yt-on"; kat.appendChild(sahne); }
    sahne.appendChild(resim(kapakUrl(id), "yt-kapak", function () {
      kutu.classList.add("kapakli");
      if (kutu.hasAttribute("data-yt-anim") && HAREKET) kareler(kutu, sahne, id);
    }, function () { kat.remove(); }));
    kutu.insertBefore(kat, kutu.firstChild);
  }
  function kareler(kutu, sahne, id) {
    var L = [], bekle = 3;
    ["hq1", "hq2", "hq3"].forEach(function (k) {
      var im = resim("https://i.ytimg.com/vi/" + id + "/" + k + ".jpg", "yt-kare", function () { L.push(im); if (!--bekle) hazir(); }, function () { if (!--bekle) hazir(); });
      sahne.appendChild(im);
    });
    function hazir() {
      if (L.length < 2) return;
      ANIM.push({ kutu: kutu, L: L, i: -1, gor: false });
      if (!GOZ && window.IntersectionObserver) {
        GOZ = new IntersectionObserver(function (E) { E.forEach(function (e) { ANIM.forEach(function (a) { if (a.kutu === e.target) a.gor = e.isIntersecting; }); }); }, { threshold: 0.4 });
        setInterval(adim, 2600);
      }
      if (GOZ) GOZ.observe(kutu);
    }
  }
  function adim() {
    if (document.hidden) return;
    ANIM.forEach(function (a) {
      if (!a.gor) return;
      if (a.i >= 0) a.L[a.i].classList.remove("aktif");
      a.i = (a.i + 1) % (a.L.length + 1);   // son adımda kapağın kendisine döner
      if (a.i < a.L.length) a.L[a.i].classList.add("aktif");
    });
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
    document.querySelectorAll(".yt-katman, img.yt-kapak").forEach(function (i) { i.remove(); }); ANIM.length = 0;
    document.querySelectorAll(".kapakli").forEach(function (k) { k.classList.remove("kapakli"); });
    if (videoVar()) kutuAc();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", basla); else basla();
})();
