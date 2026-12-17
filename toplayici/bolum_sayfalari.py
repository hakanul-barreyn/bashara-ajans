"""Ana sayfa ve bölüm sayfaları: taslak4.html tek kaynak; yayın hazırlığında (yayin_hazirla.py) her seferinde üretilir.

Üretilenler: index.html (ana sayfa, indekslenir), gundem.html, dosyalar.html, gorus.html, bolgeler.html, bm.html,
insan.html, kultur.html. Her biri taslak4.html'in künyesini, menüsünü ve alt kuşağını kullanır; bölüm sayfaları
<main> yerine kendi bölümlerini koyar ve <body data-sayfa="..."> ile taslak4.js'e uzun liste çizdirir.
Arama motoru ve betiksiz okur için ana sayfa, Gündem ve Süren dosyalar sunucuda önceden çizilir (betik üzerine yazar).
Eski ana sayfa akis.html olarak durur (#h-, #o- adresleri oraya gider).

Kullanım: python3 toplayici/bolum_sayfalari.py [kök]
"""
import datetime as dt
import html
import json
import os
import re
import sys

KOK = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 and __name__ == "__main__" else os.path.join(os.path.dirname(__file__), ".."))
SITE = "https://alborotonews.com/"


def _yayin_sayisi():
    """Açıklamalardaki yayın sayısı kaynak listesinden (silahlı grup kanalları sayılmaz), onluğa yuvarlanır."""
    try:
        L = json.load(open(os.path.join(KOK, "kaynaklar.json"), encoding="utf-8"))
        L = L if isinstance(L, list) else L.get("kaynaklar", [])
        return f"{len([k for k in L if not k.get('silahli')]) // 10 * 10}'ü aşkın"
    except Exception:
        return "yüzlerce"


YAYIN = _yayin_sayisi()
E = lambda x: html.escape(str(x or ""), quote=True)

LD_KURUM = {"@context": "https://schema.org", "@graph": [
    {"@type": "NewsMediaOrganization", "@id": SITE + "#kurum", "name": "Alboroto", "alternateName": ["Alboroto News", "Alboroto Haber", "alborotonews"],
     "url": SITE, "logo": {"@type": "ImageObject", "url": SITE + "site/simge-512.png", "width": 512, "height": 512},
     "description": f"Gazze, Filistin ve bölge haberlerini {YAYIN} yayından derleyip karşılaştıran bağımsız haber sitesi.",
     "email": "iletisim@alborotonews.com", "correctionsPolicy": SITE + "duzeltmeler.html", "ethicsPolicy": SITE + "hakkimizda.html",
     "knowsLanguage": ["tr", "en"], "foundingDate": "2026"},
    {"@type": "WebSite", "@id": SITE + "#site", "name": "Alboroto", "alternateName": ["Alboroto News", "Alboroto Haber"], "url": SITE,
     "inLanguage": ["tr", "en"], "publisher": {"@id": SITE + "#kurum"}}]}

# Bölüm başlıklarının altındaki Arapça ad (tarihçedeki gibi; ekran okuyucudan gizli)
AR_BAS = {"gundem": "أهم الأخبار", "dosyalar": "تطورات", "gorus": "رأي وتحليل", "bolgeler": "المناطق", "karsilastirma": "من كتب ماذا",
          "dunya": "الصحافة العالمية", "bm": "الأمم المتحدة هذا الأسبوع", "insan": "إنسان", "kultur": "التراث"}

# ad, data-sayfa, başlık (title), açıklama, sayfa başlığı TR/EN, giriş TR/EN, şerit rengi, içerik kutusu
SAYFALAR = [
    ("gundem.html", "gundem", "Gündem: Son Dakika Bölge Haberleri",
     "Gazze, Batı Şeria, Kudüs, Lübnan, Yemen ve İran'dan günün öne çıkan haberleri.",
     ("Gündem", "Top stories"), ("Dünya basınının son iki günde en çok yazdığı olaylar. Her olayın kendi sayfasında kimin nasıl yazdığı yan yana.",
                                 "The events the world's press covered most in the last two days. Each event page compares who wrote what."),
     "", '<div class="t4-mozaik uc" id="t4GundemListe">{on}</div>'),
    ("dosyalar.html", "dosyalar", "Gelişmeler: Gazze Ateşkesi, Batı Şeria, Lübnan",
     "Süren olayların son gelişmeleri, tarih sırasıyla ve kaynaklarıyla.",
     ("Gelişmeler", "Developments"), ("Haftalardır süren olaylar, gelişme sırasıyla. Her dosyanın kendi sayfasında olay ağacı ve kaynaklar var.",
                                             "Stories that have been running for weeks, in order. Each has its own page with the story tree and sources."),
     "kirmizi", '<div class="t4-mozaik uc t4-dosyalar" id="t4Dosyalar">{on}</div>'),
    ("gorus.html", "gorus", "Görüş ve Analiz",
     "Bölge basınından ve düşünce kuruluşlarından analiz ve köşe yazıları, Türkçe başlıklarla.",
     ("Görüş ve analiz", "Opinion and analysis"), ("Bölge basınından ve düşünce kuruluşlarından son iki haftanın analiz ve görüş yazıları; başlıklar Türkçe, yazılar kaynağında.",
                                                    "Analysis and opinion from the region's press and think tanks over the last two weeks; articles at their source."),
     "kisa", '<div class="t4-gorus" id="t4Gorus"></div>'),
    ("bolgeler.html", "bolgeler", "Bölgeler: Gazze, Kudüs, Lübnan, Yemen, İran Haberleri",
     "Gazze, Kudüs, Batı Şeria, Lübnan, Yemen, İran, Suriye ve Irak'tan son haberler.",
     ("Bölgeler", "Regions"), ("Her bölgenin bugünkü olayları ve son başlıkları.", "Today's events and latest headlines for each region."),
     "", '<div class="t4-bolgeler" id="t4Bolgeler"></div>'),
    ("karsilastirmalar.html", "karsilastirma", "Karşılaştırmalar: Aynı Olay, Farklı Basın",
     "Bir olayı Türk, Arap, İsrail, İran ve Batı basını nasıl manşet yaptı? Başlıklar yan yana.",
     ("Kim nasıl yazdı", "Who wrote what"), ("Aynı olay, farklı kamplardan başlıklar. Her kamptan bir başlık; başlıklar kaynağın kendi kelimeleriyle.",
                                            "One story, headlines from different camps, in each outlet’s own words."),
     "kisa", '<section class="t4-soylem" id="t4Soylem" hidden></section><div id="t4Kars"></div>'),
    ("dunya-basini.html", "dunya", "Dünya Basını: Filistin Haberleri",
     "ABD, Avrupa, Asya, Afrika ve Latin Amerika basınından Filistin ve bölge haberleri, Türkçe.",
     ("Dünya basını", "World press"), ("On iki ülke ve bölgenin basınından Gazze-Filistin ve bölge başlıkları, ABD'den Latin Amerika'ya. Başlıklar Türkçe, haberler kaynağında.",
                                       "Gaza, Palestine and regional headlines from the press of twelve countries and regions, from the US to Latin America."),
     "kisa", '<div class="t4-dunya" id="t4Dunya"></div>'),
    ("bm.html", "bm", "BM Haberleri: Birleşmiş Milletler'de Filistin",
     "Genel Kurul ve Güvenlik Konseyi oylamaları, UNRWA ve BM kuruluşlarının Filistin açıklamaları.",
     ("BM'de bu hafta", "UN this week"), ("Genel Kurul ve Güvenlik Konseyi oylamaları, BM kuruluşlarının raporları ve açıklamaları. Türkiye'de Türkçe izlenemeyen gündem, tek sayfada.",
                                          "General Assembly and Security Council votes, UN agency reports and statements, in one place."),
     "", '<div class="t4-bm" id="t4Bm"></div>'),
    ("insan.html", "insan", "İnsan: Gazze'den Hayat Hikâyeleri",
     "Gazze, Batı Şeria, Kudüs ve Lübnan'dan insan hikâyeleri.",
     ("İnsan", "People"), ("Rakamların arkasındaki hayatlar: Filistin ve bölgeden, editör seçkisiyle.",
                                             "The lives behind the numbers, from Palestine and the region, selected by our editors."),
     "kisa", '<div class="t4-mozaik uc" id="t4Insan"></div>'),
    ("kultur.html", "kultur", "Kültür: Filistin Sanatı, Mirası ve Edebiyatı",
     "Filistin sanatı, edebiyatı ve kültürel mirası; sergiler, filmler, kitaplar.",
     ("El-Turas", "Al-Turath"), ("Filistin sanatı, mirası, edebiyatı ve bölgenin kültür gündemi.",
                                               "Palestinian art, heritage and literature, and the region's cultural agenda."),
     "kisa", '<div class="t4-kultur" id="t4Kultur"></div><div class="tr-kalici" id="turas"></div><script src="site/sayfa-turas.js?v=2" defer></script>'),
]


def oku(yol, v=None):
    try:
        return json.load(open(os.path.join(KOK, yol), encoding="utf-8"))
    except Exception:
        return v


def bas_blok(ad, baslik, aciklama, resim=None):
    adres = SITE + ("" if ad == "index.html" else ad)
    r = resim or SITE + "site/paylas-amblem.png"
    return (f'<title>{html.escape(baslik if ad == "index.html" else baslik + " - Alboroto Haber", quote=False)}</title>\n'
            f'<meta name="description" content="{E(aciklama)}">\n'
            f'<link rel="canonical" href="{E(adres)}">\n'
            '<meta property="og:type" content="website">\n<meta property="og:site_name" content="Alboroto">\n'
            f'<meta property="og:title" content="{E(baslik)}">\n<meta property="og:description" content="{E(aciklama)}">\n'
            f'<meta property="og:url" content="{E(adres)}">\n<meta property="og:image" content="{E(r)}">\n'
            '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
            '<meta name="twitter:card" content="summary_large_image">\n'
            '<link rel="apple-touch-icon" href="site/simge-192.png">\n<link rel="manifest" href="manifest.webmanifest">\n'
            '<link rel="alternate" type="application/rss+xml" title="Alboroto" href="data/rss.xml">')


# ---------------------------------------------------------------- sunucuda ön çizim (betik üzerine yazar)
def _veri():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import almanak
    import yayin_hazirla as yh
    K = {k["id"]: k for k in (oku("kaynaklar.json", []) or [])}
    onde = lambda i: K.get(i) and not K[i].get("geri") and not K[i].get("silahli") and not K[i].get("dusunce")

    def kamplar(ids):
        say = {}
        for i in set(ids or []):
            if onde(i):
                c = almanak.kamp(K[i])
                say[c] = say.get(c, 0) + 1
        return say

    def meta(ids):
        say = kamplar(ids); n = sum(say.values())
        return " · ".join([f"{n} yayın"] + [f"{c} {say[c]}" for c in sorted(say, key=lambda c: -say[c])[:3]]) if n else ""

    simdi = dt.datetime.now(dt.timezone.utc)

    def yas(o):
        try:
            return (simdi - dt.datetime.fromisoformat(str(o.get("son")).replace("Z", "+00:00"))).total_seconds() / 3600
        except Exception:
            return 0

    def bolgeO(o):
        return yh.bolge(o.get("baslik")) or yh.bolge(o.get("yer_ad"))

    def etiket(o):   # gösterimde Gazze, Kudüs ve Batı Şeria tek "Filistin" (taslak4.js GRUP)
        b = bolgeO(o)
        return "Filistin" if b in ("Gazze", "Kudüs", "Batı Şeria") else b

    def puan(o):   # taslak4.js puan() ile aynı
        say = kamplar(o.get("kaynaklar"))
        return (len(say) * 4 + min(sum(say.values()), 10) + min(say.get("Filistin", 0), 3) * 2
                + (5 if bolgeO(o) in ("Gazze", "Batı Şeria", "Kudüs") else 0) + (2 if o.get("gorsel") else 0) - min(yas(o) / 4, 10))
    g = (oku("data/gundem.json", {}) or {}).get("olaylar") or []
    OL = sorted([o for o in g if sum(kamplar(o.get("kaynaklar")).values()) >= 2 and bolgeO(o)], key=puan, reverse=True)
    return OL, meta, etiket, oku("data/olay-spot.json", {}) or {}


def olay_adres(o):
    """taslak4.js olayAdres ile aynı: olayın kendi sayfası, yoksa ilk haberinin sayfası (h/<kimlik>.html her zaman var)."""
    s_ = o.get("sayfa") or ""
    if s_.startswith("h/"):
        return s_
    return f'h/{o["haberler"][0]}.html' if o.get("haberler") else "gundem.html"


def on_ciz_parcalari():
    try:
        OL, meta, bolgeO, SPOT = _veri()
    except Exception as e:   # noqa: BLE001
        print(f"::warning::bolum_sayfalari ön çizim: {e}")
        return {}
    p = {}
    M = oku("data/manset.json", None)   # Al Jazeera ve Jerusalem Post başlık çifti (manset.py); taslak4.js ikiliCiz ile aynı yapı
    if OL or M:
        mo = None
        if M and M.get("aj") and M.get("jp"):
            mo = next((o for o in OL if o["id"] == M.get("olay")), None)
            def sat(h):
                return f'<a class="t4-iki-s" href="h/{E(h["id"])}.html"><span class="t4-iki-k">{E(h["ad"])}</span><span class="t4-iki-b">{E(h.get("tr") or h.get("en"))}</span></a>'
            ust = (f'<span class="t4-yer">{E(bolgeO(mo))}</span><a href="{E(olay_adres(mo))}"><h1>{E(mo["baslik"])}</h1></a>' if mo
                   else f'<a href="h/{E(M["aj"]["id"])}.html"><h1>{E(M["aj"].get("tr") or M["aj"].get("en"))}</h1></a>')
            p["manset"] = (f'<div class="t4-manset-m">{ust}<div class="t4-iki">{(sat(M["aj"]) if mo else "") + sat(M["jp"])}</div>'
                           f'<p class="t4-meta">İki yayın, aynı konu</p></div>')
            kalan = [o for o in OL if not mo or o["id"] != mo["id"]][:4]
        else:
            m = OL[0]
            sp = (SPOT.get(m["id"]) or {}).get("tr")
            p["manset"] = (f'<div class="t4-manset-m"><span class="t4-yer">{E(bolgeO(m))}</span><a href="{E(olay_adres(m))}"><h1>{E(m["baslik"])}</h1></a>'
                           + (f'<p class="t4-spot">{E(sp)}</p>' if sp else "") + f'<p class="t4-meta">Alboroto · {E(meta(m.get("kaynaklar")))}</p></div>')
            kalan = OL[1:5]
        p["dortlu"] = "".join(f'<a href="{E(olay_adres(o))}"><span class="t4-yer">{E(bolgeO(o))}</span><span class="t4-baslik">{E(o["baslik"])}</span>'
                              f'<span class="t4-meta">{E(meta(o.get("kaynaklar")))}</span></a>' for o in kalan)
    if OL:
        p["gundem"] = "".join(f'<a class="t4-kart" href="{E(olay_adres(o))}"><div><span class="t4-yer">{E(bolgeO(o))}</span><span class="t4-baslik">{E(o["baslik"])}</span>'
                              + (f'<span class="t4-ozet">{E((SPOT.get(o["id"]) or {}).get("tr"))}</span>' if (SPOT.get(o["id"]) or {}).get("tr") else "")
                              + f'<span class="t4-meta">{E(meta(o.get("kaynaklar")))}</span></div></a>' for o in OL[:40])
    dos = ((oku("data/dosyalar-site.json", {}) or {}).get("dosyalar") or [])
    p["dosyalar"] = "".join(f'<a class="t4-kart" href="d/{E(x["id"])}.html"><span class="t4-suruyor">Sürüyor</span><span class="t4-baslik">{E(x["ad"])}</span>'
                            + (f'<ul class="t4-dos-son"><li><span>{E(x.get("son_b"))}</span></li></ul>' if x.get("son_b") else "") + "</a>" for x in dos)
    return p


# ---------------------------------------------------------------- canlı takip dosyaları (site/takip.json): d/<kimlik>.html
AY_TR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]
AY_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def _tarih(t, en=False):
    try:
        d = dt.date.fromisoformat(str(t)[:10])
    except ValueError:
        return str(t or "")
    return f"{d.day} {(AY_EN if en else AY_TR)[d.month - 1]} {d.year}"



def arka_html(bloklar, en=False):
    """Bir dosyanın "Arka plan" bölümü: tarihî ve siyasi zemin. okuma: True olan bölüm Alboroto'nun yorumudur ve öyle etiketlenir;
    kaynakca: True olan bölüm analizlerin listesidir; soru/soru_en okura bırakılan kapanış sorusudur. Hem elle takip edilen dosyalar (site/takip.json) hem otomatik dosyalar
    (site/dosya-arka.json, yayin_hazirla.dosya_sayfalari) bunu kullanır."""
    ap = ""
    for blk in bloklar or []:
        bas = E(blk.get("b_en" if en else "b") or blk.get("b"))
        if blk.get("kaynakca"):
            li = "".join(f'<li><a href="{E(k.get("u"))}" target="_blank" rel="noopener">{E(k.get("ad"))}</a></li>' for k in (blk.get("liste") or []) if k.get("u"))
            ap += f'<section class="t4-takip-ap kaynakca"><h3>{bas}</h3><ul>{li}</ul></section>'
            continue
        pp = blk.get("p_en" if en else "p") or blk.get("p") or []
        kw = " · ".join(f'<a href="{E(k.get("u"))}" target="_blank" rel="noopener">{E(k.get("ad"))}</a>' for k in (blk.get("w") or []) if k.get("u"))
        et = (f'<span class="t4-takip-okuma">{"Alboroto reading" if en else "Alboroto okuması"}</span>' if blk.get("okuma") else "")
        ap += (f'<section class="t4-takip-ap{" okuma" if blk.get("okuma") else ""}">{et}<h3>{bas}</h3>'
               + "".join(f"<p>{E(p_)}</p>" for p_ in pp)
               + (f'<p class="t4-takip-soru">{E(blk.get("soru_en" if en else "soru") or blk.get("soru"))}</p>' if blk.get("soru") else "")
               + (f'<p class="t4-takip-kaynak">{"Sources" if en else "Kaynaklar"}: {kw}</p>' if kw else "") + "</section>")
    return f'<div class="t4-takip-arka"><h2>{"Background" if en else "Arka plan"}</h2>{ap}</div>' if ap else ""


def oto_dosya_sayfalari(kaynak, bas_koy):
    """Otomatik dosyaların sayfaları (dosyalar.py → data/d → d/) kendi "mk" kabuğuyla geliyor. Okur iki ayrı tasarım görmesin diye
    içeriği (main.br) taslak4 kabuğuna, elle takip edilen dosyalarla (takip_sayfalari) aynı düzene taşır: solda başlık, sağda beyaz kart.
    İçerik ve dosya.js aynen kalır; d/index.html (dosya listesi) dokunulmaz."""
    klasor = os.path.join(KOK, "d")
    if not os.path.isdir(klasor):
        return []
    cikti = []
    for dosya_ad in sorted(os.listdir(klasor)):
        if not dosya_ad.endswith(".html") or dosya_ad == "index.html":
            continue
        s = open(os.path.join(klasor, dosya_ad), encoding="utf-8").read()
        if "<!--T4KABUK-->" in s or '<main class="br">' not in s:
            continue
        did = dosya_ad[:-5]
        ad = f"d/{dosya_ad}"
        govde = s[s.index('<main class="br">') + len('<main class="br">'):s.index("</main>")]
        sonra = s[s.index("</main>") + len("</main>"):s.rindex("</body>")]
        # <base href="../"> altında göreli adresler kökten çözülür: ../x → x, sayfa içi #çapa → d/<kimlik>.html#çapa
        def duzelt(t):
            t = t.replace('href="../', 'href="').replace('src="../', 'src="')
            return re.sub(r'href="#', f'href="{ad}#', t)
        govde, sonra = duzelt(govde), duzelt(sonra)
        m = re.search(r"<h1>(.*?)</h1>", govde, re.S)
        baslik = html.unescape(re.sub(r"<[^>]+>", "", m.group(1))) if m else did
        md = re.search(r'<meta name="description" content="([^"]*)"', s)
        mi = re.search(r'<meta property="og:image" content="([^"]*)"', s)
        aciklama = html.unescape(md.group(1)) if md else baslik
        bas = bas_koy(kaynak, bas_blok(ad, baslik, aciklama, html.unescape(mi.group(1)) if mi else None))
        css = re.findall(r'<link rel="stylesheet" href="\.\./(site/(?:haber|dosya)\.css[^"]*)">', s)
        bas = bas.replace("<head>", '<head>\n<base href="../">', 1).replace('<body class="t4">', '<body class="t4" data-sayfa="dosya">', 1)
        bas = bas.replace("</head>", "".join(f'<link rel="stylesheet" href="{c}">\n' for c in css) + "</head>", 1)
        ana = (f'<main class="t4-sayfa t4-bolum-sayfa">\n  <section class="t4-bolum t4-solbas" aria-labelledby="t4SayfaBas">\n'
               f'    <header class="t4-bas"><i class="t4-serit kirmizi"></i><span class="t4-canli">Süren dosya</span>'
               f'<h1 id="t4SayfaBas">{E(baslik)}</h1>'
               f'<nav><a href="dosyalar.html" data-tr="Bütün dosyalar" data-en="All stories">Bütün dosyalar</a></nav></header>\n'
               f'    <div class="t4-kart t4-oto"><!--T4KABUK--><div class="br">{govde}</div></div>\n  </section>\n</main>')
        bas = re.sub(r'<main class="t4-sayfa">.*?</main>', lambda _m: ana, bas, count=1, flags=re.S)
        bas = bas.replace("</body>", sonra + "</body>", 1)
        cikti.append((ad, _menu_isaretle(bas, "dosyalar.html")))
    return cikti

def takip_sayfalari(kaynak, bas_koy):
    """Elle takip edilen dosyalar (site/takip.json) için taslak4 kabuğunda bir sayfa: özet ve tarih sırasıyla gelişmeler,
    her gelişmenin kaynakları. Sayfa d/ altında durduğu için göreli adresler <base href="../"> ile köke bağlanır."""
    T = oku("site/takip.json", {}) or {}
    cikti = []
    for x in T.get("dosyalar", []):
        if not x.get("id") or not x.get("gelismeler"):
            continue
        ad = f'd/{x["id"]}.html'
        G = sorted(x["gelismeler"], key=lambda g: str(g.get("t")), reverse=True)

        def dil(en):
            li = []
            for g in G:
                m = g.get("me" if en else "m") or []
                w = " · ".join(f'<a href="{E(k.get("u"))}" target="_blank" rel="noopener">{E(k.get("ad"))}</a>' for k in (g.get("w") or []) if k.get("u"))
                li.append(f'<li><time datetime="{E(str(g.get("t"))[:10])}">{E(_tarih(g.get("t"), en))}</time>'
                          f'<h2>{E(g.get("be" if en else "b") or g.get("b"))}</h2>'
                          + "".join(f"<p>{E(p_)}</p>" for p_ in m)
                          + (f'<p class="t4-takip-kaynak">{"Sources" if en else "Kaynaklar"}: {w}</p>' if w else "") + "</li>")
            oz = x.get("ozet_en" if en else "ozet") or ""
            # arka plan: dosyanın tarihî ve siyasi zemini; "okuma": True olan bölüm Alboroto'nun yorumudur ve öyle etiketlenir
            ap = arka_html(x.get("arka_plan"), en)
            return (f'<div class="t4-dil-{"en" if en else "tr"}" lang="{"en" if en else "tr"}">'
                    + (f'<p class="t4-takip-ozet">{E(oz)}</p>' if oz else "")
                    + ap
                    + (f'<h2 class="t4-takip-gel">{"Developments" if en else "Gelişmeler"}</h2>' if ap else "")
                    + f'<ol class="t4-takip-liste">{"".join(li)}</ol></div>')
        bas = bas_koy(kaynak, bas_blok(ad, x.get("ad") or x["id"], (x.get("ozet") or "")[:200]))
        bas = bas.replace("<head>", '<head>\n<base href="../">', 1).replace('<body class="t4">', '<body class="t4" data-sayfa="dosya">', 1)
        ana = (f'<main class="t4-sayfa t4-bolum-sayfa">\n  <section class="t4-bolum t4-solbas" aria-labelledby="t4SayfaBas">\n'
               f'    <header class="t4-bas"><i class="t4-serit kirmizi"></i><span class="t4-canli" data-tr="Canlı takip" data-en="Live coverage">Canlı takip</span>'
               f'<h1 id="t4SayfaBas" data-tr="{E(x.get("ad"))}" data-en="{E(x.get("ad_en") or x.get("ad"))}">{E(x.get("ad"))}</h1>'
               f'<nav><a href="dosyalar.html" data-tr="Bütün dosyalar" data-en="All stories">Bütün dosyalar</a></nav></header>\n'
               f'    <div class="t4-kart t4-takip">{dil(False)}{dil(True)}</div>\n  </section>\n</main>')
        bas = re.sub(r'<main class="t4-sayfa">.*?</main>', lambda _m: ana, bas, count=1, flags=re.S)
        cikti.append((ad, _menu_isaretle(bas, "dosyalar.html")))
    return cikti


# ---------------------------------------------------------------- üretim
def _menu_isaretle(s, ad):
    return s.replace(f'<a href="{ad}" data-tr=', f'<a href="{ad}" aria-current="page" data-tr=')


def uret():
    yol = os.path.join(KOK, "taslak4.html")
    if not os.path.exists(yol):
        return
    kaynak = open(yol, encoding="utf-8").read()
    if "<!--BAS-->" not in kaynak:
        print("::warning::bolum_sayfalari: taslak4.html'de <!--BAS--> işareti yok")
        return
    P = on_ciz_parcalari()
    bugun = dt.datetime.now(dt.timezone.utc).date()
    gun = f"{(bugun - dt.date(2024, 12, 27)).days:,}".replace(",", ".")
    yaz = []

    def bas_koy(s, blok):
        return re.sub(r"<!--BAS-->.*?<!--/BAS-->", lambda _m: blok, s, flags=re.S)

    # ana sayfa
    s = bas_koy(kaynak, bas_blok("index.html", "Alboroto Haber - Son Dakika Gazze ve Filistin Haberleri",
                                 "Gazze, Filistin ve bölgeden son dakika haberler. Aynı olayı Türk, Arap, İsrail ve dünya basını nasıl verdi, yan yana okuyun.")
                + f'\n<script type="application/ld+json">{json.dumps(LD_KURUM, ensure_ascii=False)}</script>')
    s = s.replace('<body class="t4">', '<body class="t4" data-sayfa="ana">', 1)
    s = s.replace('<b data-sayac="gun">—</b>', f'<b data-sayac="gun">{gun}</b>')
    if P.get("manset"):
        s = re.sub(r'(<div class="t4-manset" id="t4Manset">).*?(</div>\s*<div class="t4-dortlu")', lambda m: m.group(1) + P["manset"] + "</div>\n      <div class=\"t4-dortlu\"", s, count=1, flags=re.S)
        s = s.replace('<div class="t4-dortlu" id="t4Dortlu"></div>', f'<div class="t4-dortlu" id="t4Dortlu">{P.get("dortlu", "")}</div>', 1)
    if P.get("dosyalar"):
        s = s.replace('<div class="t4-mozaik uc t4-dosyalar" id="t4Dosyalar"></div>', f'<div class="t4-mozaik uc t4-dosyalar" id="t4Dosyalar">{P["dosyalar"]}</div>', 1)
    yaz.append(("index.html", s))

    # bölüm sayfaları
    for ad, kod, baslik, aciklama, (h_tr, h_en), (g_tr, g_en), renk, kutu in SAYFALAR:
        s = bas_koy(kaynak, bas_blok(ad, baslik, aciklama))
        s = s.replace('<body class="t4">', f'<body class="t4" data-sayfa="{kod}">', 1)
        on = P.get("gundem" if kod == "gundem" else "dosyalar" if kod == "dosyalar" else "", "")
        sinif = "t4-bolum" if kod == "bolgeler" else "t4-bolum t4-solbas"
        ar = f'<span class="t4-ar" lang="ar" dir="rtl" aria-hidden="true">{AR_BAS[kod]}</span>' if kod in AR_BAS else ""
        ana = (f'<main class="t4-sayfa t4-bolum-sayfa">\n  <section class="{sinif}" aria-labelledby="t4SayfaBas">\n'
               f'    <header class="t4-bas"><i class="t4-serit {renk}"></i><h1 id="t4SayfaBas" data-tr="{E(h_tr)}" data-en="{E(h_en)}">{E(h_tr)}</h1>{ar}'
               f'<p class="t4-bas-not" data-tr="{E(g_tr)}" data-en="{E(g_en)}">{E(g_tr)}</p></header>\n'
               f'    {kutu.replace("{on}", on)}\n  </section>\n</main>')
        s = re.sub(r'<main class="t4-sayfa">.*?</main>', lambda _m: ana, s, count=1, flags=re.S)
        yaz.append((ad, _menu_isaretle(s, ad)))
    yaz += oto_dosya_sayfalari(kaynak, bas_koy)
    yaz += takip_sayfalari(kaynak, bas_koy)
    for ad, s in yaz:
        os.makedirs(os.path.dirname(os.path.join(KOK, ad)) or KOK, exist_ok=True)
        open(os.path.join(KOK, ad), "w", encoding="utf-8").write(s)
    print(f"Bölüm sayfaları: {', '.join(a for a, _ in yaz)} (ön çizim: {', '.join(k for k, v in P.items() if v) or 'yok'})")


if __name__ == "__main__":
    uret()
