"""Yayından hemen önce (topla.yml ve hizli-yayin.yml, upload-pages-artifact'ten önce) çalışır.

1. Sürüm: kök dizindeki HTML'lerde site/*.css ve site/*.js bağlantılarının ?v= değeri dosya içeriğinin özetiyle değişir.
   Böylece tarayıcı eski dosyayı önbellekten göstermez; sürümü elle artırmak gerekmez.
2. Ön çizim (taslak2.html): manşet, kümeler, süren dosyalar, gelişmeler ve son haberler HTML olarak yazılır.
   Arama motorları ve paylaşım önizlemeleri içeriği JavaScript çalışmadan görür; sayfadaki betik veriyi yükleyince yerine yenisini koyar.
   Elle izlenen dosyalar için LiveBlogPosting yapısal verisi eklenir.
Hata olursa yayını durdurmaz: dosyaya dokunmadan çıkar.
"""
import datetime as dt
import glob
import hashlib
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import almanak  # noqa: E402

KOK = sys.argv[1] if len(sys.argv) > 1 else "."
E = lambda s: html.escape(str(s or ""), quote=True)
SITE = "https://alborotonews.com/"


def oku(yol, v=None):
    try:
        return json.load(open(os.path.join(KOK, yol), encoding="utf-8"))
    except Exception:
        return v


# ---------------------------------------------------------------- 1. sürüm
def surumle():
    ozet = {}
    def ozet_al(yol):
        if yol not in ozet:
            try:
                ozet[yol] = hashlib.md5(open(os.path.join(KOK, yol), "rb").read()).hexdigest()[:10]
            except OSError:
                ozet[yol] = None
        return ozet[yol]
    n = 0
    for f in glob.glob(os.path.join(KOK, "*.html")) + glob.glob(os.path.join(KOK, "en", "*.html")):
        s = open(f, encoding="utf-8").read()
        def yeni(m):
            v = ozet_al(m.group(1))
            return f"{m.group(1)}?v={v}" if v else m.group(0)
        t = re.sub(r"(site/[\w.-]+\.(?:css|js))\?v=[\w-]+", yeni, s)
        if t != s:
            open(f, "w", encoding="utf-8").write(t)
            n += 1
    print(f"Sürüm: {n} sayfada CSS/JS sürümü dosya özetine göre yazıldı")


# ---------------------------------------------------------------- 1b. olay spotları
def cumle2(t):
    c = [x for x in re.split(r"(?<=[.!?])\s+", (t or "").strip()) if x]
    return " ".join(c[:2])


# yapay zekâ haber yerine sayfanın kendisini anlatmışsa (menü, reklam, erişilemedi…) spot olamaz
BOZUK_OZET = re.compile(r"metnin (?:büyük )?(?:bölümü|kısmı)|menü|reklam|yorum bölüm|çerez|içermiyor|erişilemedi|sayfa(?:nın)? (?:içeriği|yüklen)|"
                        r"metinde (?:olaya|habere) (?:ilişkin|dair)|ayrıntı (?:yer )?(?:almıyor|bulunmuyor)|abonelik|giriş yap", re.I)


def spotlar():
    """data/olay-spot.json: gündemdeki her olay için başlığın altına girecek iki cümlelik giriş.
    Olayı yazan haberlerin Türkçe özetlerinden (masanın yapay zekâ özeti; kaynak metni değil), Filistin ve Arap basını öncelikli."""
    K = {k["id"]: k for k in (oku("kaynaklar.json", []) or [])}
    d = oku("data/haberler.json", {}) or {}
    H = {h["id"]: h for h in (d.get("haberler") if isinstance(d, dict) else d) or []}
    g = (oku("data/gundem.json", {}) or {}).get("olaylar") or []
    def on(h):   # kişisel Telegram kanalları sona; Filistin ve Arap basını öne
        k = K.get(h.get("kaynak")) or {}
        return (1 if "t.me/" in (k.get("url") or "") else 0, 0 if almanak.kamp(k) in ("Filistin", "Arap dünyası") else 1)
    cikti = {}
    for o in g:
        xs = [H[i] for i in o.get("haberler", []) if i in H and H[i].get("ozet_tr") and not H[i].get("ozet_spot")
              and not (K.get(H[i].get("kaynak")) or {}).get("silahli") and not BOZUK_OZET.search(H[i]["ozet_tr"])]
        if not xs:
            continue
        xs.sort(key=on)
        en = next((x.get("ozet_en") for x in xs if x.get("ozet_en")), None)
        cikti[o["id"]] = {"tr": cumle2(xs[0]["ozet_tr"]), "en": cumle2(en) if en else None}
    os.makedirs(os.path.join(KOK, "data"), exist_ok=True)
    json.dump(cikti, open(os.path.join(KOK, "data", "olay-spot.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(f"Spot: {len(cikti)}/{len(g)} olay")
    return cikti


# ---------------------------------------------------------------- 2. ön çizim
BOLGE = [("Gazze", r"Gazze|Han Yunus|Refah|Cebaliye|Deyr el-Belah|Nuseyrat|Beyt Lahiya|Mevasi"), ("Kudüs", r"Kudüs|Aksa"),
         ("Batı Şeria", r"Batı Şeria|Cenin|Nablus|Ramallah|El-Halil|Tulkerim|Tubas|yerleşimci"), ("Lübnan", r"Lübnan|Hizbullah|Beyrut"),
         ("Yemen", r"Yemen|Husi|Ensarullah|Hudeyde"), ("İran", r"(?<![a-zçğıöşü])[İI]ran|Tahran|Hürmüz"), ("Suriye", r"Suriye|Şam|Halep"),
         ("Irak", r"Irak|Bağdat"), ("İsrail", r"Netanyahu|Eisenkot|Knesset|Tel Aviv|İsrail")]


def bolge(s):
    for ad, rx in BOLGE:
        if re.search(rx, s or "", re.I):
            return ad
    return None


def saat(t):
    try:
        x = dt.datetime.fromisoformat(t) + dt.timedelta(hours=3)
        return x.strftime("%H.%M")
    except Exception:
        return ""


def on_ciz():
    for ad in ("taslak2.html", "taslak3.html"):
        on_ciz_sayfa(ad)


def on_ciz_sayfa(sayfa_adi):
    yol = os.path.join(KOK, sayfa_adi)
    if not os.path.exists(yol):
        return
    s = open(yol, encoding="utf-8").read()
    K = {k["id"]: k for k in (oku("kaynaklar.json", []) or [])}
    onde = lambda i: K.get(i) and not K[i].get("geri") and not K[i].get("silahli") and not K[i].get("dusunce")
    g = (oku("data/gundem.json", {}) or {}).get("olaylar") or []
    SPOT = oku("data/olay-spot.json", {}) or {}
    karar = (oku("data/dogrulama.json", {}) or {}).get("not_onay") or {}

    def kamplar(ids):
        say = {}
        for i in set(ids or []):
            if onde(i):
                c = almanak.kamp(K[i])
                say[c] = say.get(c, 0) + 1
        return say

    def meta(ids):
        say = kamplar(ids)
        n = sum(say.values())
        return " · ".join([f"{n} yayın"] + [f"{c} {say[c]}" for c in sorted(say, key=lambda c: -say[c])[:3]]) if n else ""

    def puan(o):
        say = kamplar(o.get("kaynaklar"))
        return len(say) * 4 + min(sum(say.values()), 10) + min(say.get("Filistin", 0), 3) * 2 + (5 if bolge(o["baslik"]) in ("Gazze", "Batı Şeria", "Kudüs") else 0)

    OL = sorted([o for o in g if sum(kamplar(o.get("kaynaklar")).values()) >= 2 and bolge(o.get("baslik", "") + " " + (o.get("yer_ad") or ""))],
                key=puan, reverse=True)
    parca = {}
    if OL:
        m = OL[0]
        notu = ""
        if m.get("not") and (karar.get(m["id"]) or {}).get("durum") != "reddedildi":
            notu = (f'<a class="t2-hh" href="{E(m.get("sayfa"))}"><span class="t2-hh-et">Haberin haberi</span>'
                    f'<span class="t2-hh-m">{E(m["not"])}</span><span class="t2-hh-a">Kim nasıl yazdı →</span></a>')
        bk = bolge(m["baslik"]) or ""
        cevre = [o for o in OL[1:] if bolge(o["baslik"]) == bk][:4]
        parca["kume1"] = (f'<div class="t2-kume-ana"><span class="t2-ust-et">{E(bk)}</span><a class="t2-manset-a" href="{E(m.get("sayfa"))}">'
                          f'<h1>{E(m["baslik"])}</h1><p class="t2-spot">{E((SPOT.get(m["id"]) or {}).get("tr"))}</p><p class="t2-meta">Alboroto · {E(meta(m.get("kaynaklar")))}</p></a>{notu}</div>'
                          '<div class="t2-cevre"><h2 class="t2-et">Aynı konuda</h2><ul class="t2-cevre-l">'
                          + "".join(f'<li><a href="{E(o.get("sayfa"))}"><span class="t2-cevre-b">{E(o["baslik"])}</span>'
                                    f'<span class="t2-meta">{E(meta(o.get("kaynaklar")))}</span></a></li>' for o in cevre) + "</ul></div>")
        kalan = [o for o in OL[1:] if o not in cevre]
        bloklar, kul = [], set()
        for o in kalan:
            b = bolge(o["baslik"])
            if not b or b in kul or len(bloklar) >= 2:
                continue
            kul.add(b)
            ic = [x for x in kalan if x is not o and bolge(x["baslik"]) == b][:3]
            bloklar.append(f'<section class="t2-kume"><h2 class="t2-et">{E(b.replace("i", "İ").upper())}</h2><div class="t2-kume-ic"><a class="t2-kume-ana" href="{E(o.get("sayfa"))}">'
                           f'<h3>{E(o["baslik"])}</h3><p class="t2-meta">{E(meta(o.get("kaynaklar")))}</p><p class="t2-kume-not">{E((SPOT.get(o["id"]) or {}).get("tr"))}</p></a><ul class="t2-cevre-l">'
                           + "".join(f'<li><a href="{E(x.get("sayfa"))}"><span class="t2-cevre-b">{E(x["baslik"])}</span></a></li>' for x in ic)
                           + "</ul></div></section>")
        parca["kumeA"] = "".join(bloklar)

    # süren dosyalar: elle izlenenler ve dosya sistemi
    takip = [x for x in ((oku("site/takip.json", {}) or {}).get("dosyalar") or []) if x.get("gelismeler")]
    dos = ((oku("data/dosyalar-site.json", {}) or {}).get("dosyalar") or [])
    kart = []
    for x in takip:
        G = sorted(x["gelismeler"], key=lambda g: g["t"], reverse=True)[:2]
        kart.append(f'<article class="t2-dos"><div class="t2-dos-ozet"><p class="t2-et">SÜRÜYOR</p><h3>{E(x["ad"])}</h3><ul class="t2-dos-son">'
                    + "".join(f'<li><span>{E(g["b"])}</span></li>' for g in G) + "</ul></div></article>")
    for x in dos[:6]:
        kart.append(f'<article class="t2-dos"><div class="t2-dos-ozet"><p class="t2-et">SÜRÜYOR</p><h3><a href="d/{E(x["id"])}.html">{E(x["ad"])}</a></h3>'
                    f'<ul class="t2-dos-son"><li><span>{E(x.get("son_b"))}</span></li></ul></div></article>')
    parca["canli"] = "".join(kart)

    # gelişmeler ve son haberler
    H = sorted(((oku("data/haberler-ilk.json", {}) or {}).get("haberler") or []), key=lambda h: h.get("tarih", ""), reverse=True)
    yabanci = re.compile(r"[Ѐ-ӿ֐-׿؀-ۿ぀-ヿ㄰-㆏一-鿿가-힯]")
    uygun = [h for h in H if onde(h.get("kaynak")) and h.get("baslik_tr") and len(h["baslik_tr"]) >= 12 and not yabanci.search(h["baslik_tr"])
             and bolge(h["baslik_tr"]) not in (None, "İsrail")]
    satir = lambda h: (f'<li><a href="{E(h["url"])}" target="_blank" rel="noopener"><time>{saat(h.get("tarih"))}</time>'
                       f'<span><b>{E(K[h["kaynak"]]["ad"])}: </b>{E(h["baslik_tr"])}</span></a></li>')
    gor, son = set(), []
    for h in uygun:
        if h["kaynak"] not in gor:
            gor.add(h["kaynak"]); son.append(h)
        if len(son) >= 6:
            break
    parca["son"] = "".join(satir(h) for h in son)
    parca["liste"] = "".join(satir(h) for h in [h for h in uygun if h not in son][:20])

    # tutuklu hekim sayacı (sayac.js ile aynı hesap; betik çalışmasa da sayı görünsün)
    bugun = dt.datetime.now(dt.timezone.utc).date()
    s = s.replace('<b data-sayac="gun">—</b>', f'<b data-sayac="gun">{(bugun - dt.date(2024, 12, 27)).days:,}</b>'.replace(",", "."))
    for ad, ic in parca.items():
        s = re.sub(r"<!--ON:" + ad + r"-->.*?<!--/ON-->", lambda _m: f"<!--ON:{ad}-->{ic}<!--/ON-->", s, flags=re.S)

    # yapısal veri: elle izlenen dosyalar canlı yayın (LiveBlogPosting)
    ld = []
    for x in takip:
        G = sorted(x["gelismeler"], key=lambda g: g["t"])
        tz = lambda t: t if len(t) > 10 else t + "T12:00:00+00:00"
        ld.append({"@context": "https://schema.org", "@type": "LiveBlogPosting", "headline": x["ad"],
                   "description": (x.get("ozet") or "")[:300], "url": SITE + sayfa_adi + "#d-" + x["id"],
                   "coverageStartTime": tz(G[0]["t"]), "dateModified": tz(G[-1]["t"]),
                   "publisher": {"@type": "NewsMediaOrganization", "name": "Alboroto News", "url": SITE},
                   "liveBlogUpdate": [{"@type": "BlogPosting", "headline": g["b"], "datePublished": tz(g["t"]),
                                       "articleBody": " ".join(g.get("m") or [])} for g in reversed(G)]})
    blok = "".join(f'<script type="application/ld+json">{json.dumps(v, ensure_ascii=False)}</script>' for v in ld)
    s = re.sub(r"<!--ON:ld-->.*?<!--/ON-->", lambda _m: f"<!--ON:ld-->{blok}<!--/ON-->", s, flags=re.S)
    open(yol, "w", encoding="utf-8").write(s)
    print(f"Ön çizim: {sayfa_adi} ({', '.join(k for k, v in parca.items() if v)}; {len(ld)} canlı dosya yapısal verisi)")


def manset():
    """Manşet: Al Jazeera ve Jerusalem Post'un aynı konudaki en yeni başlık çifti (data/manset.json)."""
    import manset as mn
    m = mn.yaz(KOK)
    print("Manşet:", (m["aj"].get("tr") or "")[:60] + " | " + (m["jp"].get("tr") or "")[:60] if m else "eşleşme yok, Gündem'in ilk olayı")


def panel():
    """Yazı işleri paneli: yayındaki yazılar, elle karşılaştırma/manşet, onaylı fotoğraflar (toplayici/panel_uygula.py)."""
    import panel_uygula
    panel_uygula.uygula(KOK)


def dosya_sayfalari():
    """Otomatik süren dosyaların sayfaları (dosyalar.py, veri dalında data/d/) kök d/ altına.
    topla.yml bunu kendisi kopyalıyordu, hizli-yayin.yml kopyalamıyordu: her hızlı yayından sonra d/<dosya>.html 404 veriyordu.
    Elle takip edilen dosyaların sayfaları (site/takip.json) sonra bolumler() ile aynı klasöre yazılır."""
    import shutil
    kay = os.path.join(KOK, "data", "d")
    if not os.path.isdir(kay):
        print("::warning::data/d yok: otomatik dosya sayfaları kopyalanamadı")
        return
    hedef = os.path.join(KOK, "d")
    os.makedirs(hedef, exist_ok=True)
    n = 0
    for ad in os.listdir(kay):
        if ad.endswith(".html"):
            shutil.copyfile(os.path.join(kay, ad), os.path.join(hedef, ad)); n += 1
    print(f"Dosya sayfaları: {n} sayfa d/ altına kopyalandı")
    # elle yazılmış arka plan (site/dosya-arka.json): otomatik dosya sayfasında "Kim anlattı" bölümünün önüne
    try:
        import bolum_sayfalari as bs
        A = json.load(open(os.path.join(KOK, "site", "dosya-arka.json"), encoding="utf-8"))
    except Exception as e:   # noqa: BLE001
        print(f"::warning::dosya-arka.json okunamadı: {e}")
        return
    for did, v in A.items():
        yol = os.path.join(hedef, f"{did}.html")
        if not os.path.exists(yol):
            continue
        s = open(yol, encoding="utf-8").read()
        if "<!--ARKA-->" in s or '<section class="br-kim">' not in s:
            continue
        blok = f'<!--ARKA--><section class="br-arka">{bs.arka_html(v.get("arka_plan"))}</section>'
        open(yol, "w", encoding="utf-8").write(s.replace('<section class="br-kim">', blok + '<section class="br-kim">', 1))
        print(f"Arka plan eklendi: d/{did}.html")


def bolumler():
    """Ana sayfa (index.html) ve bölüm sayfaları taslak4.html'den (toplayici/bolum_sayfalari.py)."""
    import bolum_sayfalari as bs
    bs.KOK = KOK
    bs.uret()


def tarihce():
    """Tarihçenin arama motorlarının okuyabildiği sabit sürümü: tarihce/<kuşak>.html ve tarihce.html'de dizin (toplayici/tarihce_statik.py)."""
    import tarihce_statik
    tarihce_statik.uret(KOK)


if __name__ == "__main__":
    for f in (spotlar, manset, panel, dosya_sayfalari, bolumler, tarihce, on_ciz, surumle):   # önce sayfalar ve ön çizim, sonra sürüm (sürüm bütün HTML'lere)
        try:
            f()
        except Exception as e:   # noqa: BLE001
            print(f"::warning::yayin_hazirla {f.__name__}: {e}")
