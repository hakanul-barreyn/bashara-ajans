"""Yazı işleri panelinin (panel.alborotonews.com) kararlarını yayın sırasında siteye uygular.

İş akışları "panel" dalını data/panel/ altına açar. Bu betik:
  - yayındaki yazıları yazi/<adres>.html olarak yazar, data/yazilar.json ve yazilar.html listesini çıkarır;
  - süresi dolmamış, manşete işaretlenmiş elle karşılaştırmayı data/manset.json'a yazar (otomatik çiftin yerine);
    bütün karşılaştırmaları data/karsilastirmalar.json olarak yayınlar (yalnız başlık ve bağlantı; haber metni yok);
  - editörün onayladığı bulanıklaştırılmış fotoğrafları görsel bankasının site listesine ekler.
Yazı metni HTML kabul etmez: önce kaçırılır, sonra küçük bir biçim kümesi uygulanır (panel önizlemesiyle aynı kurallar).
"""
import datetime as dt
import glob
import html
import json
import os
import re

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TUR_AD = {"haber": ("Haber", "News"), "analiz": ("Analiz", "Analysis"), "gorus": ("Görüş", "Opinion"), "dosya": ("Dosya yazısı", "Feature")}


def oku(yol, v=None):
    try:
        return json.load(open(yol, encoding="utf-8"))
    except (OSError, ValueError):
        return v


def _e(s):
    return html.escape(str(s or ""), quote=True)


# ---------------------------------------------------------------- yazı biçimi
_SATIR_ICI = re.compile(r"\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\((https?://[^\s)]+)\)")


def satir_ici(s):
    out, son = [], 0
    for m in _SATIR_ICI.finditer(s):
        out.append(_e(s[son:m.start()]))
        if m.group(1):
            out.append("<strong>" + _e(m.group(1)) + "</strong>")
        elif m.group(2):
            out.append("<em>" + _e(m.group(2)) + "</em>")
        else:
            out.append(f'<a href="{_e(m.group(4))}" rel="noopener noreferrer nofollow" target="_blank">{_e(m.group(3))}</a>')
        son = m.end()
    out.append(_e(s[son:]))
    return "".join(out)


def bicimle(metin):
    parca = []
    for blok in re.split(r"\n\s*\n", str(metin or "")):
        blok = blok.strip("\n")
        if not blok.strip():
            continue
        satirlar = blok.split("\n")
        if re.match(r"^###\s", blok):
            parca.append("<h3>" + satir_ici(re.sub(r"^###\s+", "", blok)) + "</h3>")
        elif re.match(r"^##\s", blok):
            parca.append('<h2 class="yz-ara">' + satir_ici(re.sub(r"^##\s+", "", blok)) + "</h2>")
        elif all(re.match(r"^>\s?", x) for x in satirlar):
            parca.append("<blockquote>" + satir_ici(" ".join(re.sub(r"^>\s?", "", x) for x in satirlar)) + "</blockquote>")
        elif all(re.match(r"^[-*]\s", x) for x in satirlar):
            parca.append("<ul>" + "".join("<li>" + satir_ici(re.sub(r"^[-*]\s+", "", x)) + "</li>" for x in satirlar) + "</ul>")
        else:
            parca.append("<p>" + "<br>".join(satir_ici(x) for x in satirlar) + "</p>")
    return "\n".join(parca)


# ---------------------------------------------------------------- sayfa kabuğu (haber sayfalarının başlığıyla aynı)
def _kusak():
    try:
        s = open(os.path.join(KOK, "toplayici", "sayfalar.py"), encoding="utf-8").read()
        i, j = s.index('<header class="mk-bas mk-ust4">'), s.index("</header>", s.index('<header class="mk-bas mk-ust4">')) + 9
        return s[i:j].replace('{_e(M["ad"])}', "Alboroto")
    except (OSError, ValueError):
        return '<header class="mk-bas"><a href="../">Alboroto</a></header>'


SITE = "https://alborotonews.com/"


def _tarih(t):
    A = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]
    try:
        d = dt.datetime.fromisoformat(str(t).replace("Z", "+00:00"))
        return f"{d.day} {A[d.month - 1]} {d.year}"
    except ValueError:
        return ""


def kabuk(baslik, aciklama, adres, govde, kanon_tur="article", yayin=None):
    ld = {"@context": "https://schema.org", "@type": "NewsArticle" if kanon_tur == "article" else "CollectionPage", "headline": baslik[:110],
          "description": aciklama[:200], "inLanguage": "tr", "mainEntityOfPage": SITE + adres,
          "publisher": {"@type": "Organization", "name": "Alboroto", "logo": {"@type": "ImageObject", "url": SITE + "site/logo.svg"}}}
    if yayin:
        ld["datePublished"] = yayin
    ust = "../" if "/" in adres else ""
    return f"""<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://gc.zgo.at; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' https: data:; connect-src 'self' https://zbshaber.goatcounter.com; object-src 'none'; base-uri 'self'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{_e(baslik)} | Alboroto</title>
<meta name="description" content="{_e(aciklama)}">
<link rel="canonical" href="{SITE}{_e(adres)}">
<meta property="og:type" content="{kanon_tur}"><meta property="og:site_name" content="Alboroto"><meta property="og:title" content="{_e(baslik)}">
<meta property="og:description" content="{_e(aciklama)}"><meta property="og:url" content="{SITE}{_e(adres)}"><meta property="og:image" content="{SITE}site/paylas-2026.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False).replace("</", "<\\/")}</script>
<link rel="icon" href="{ust}site/amblem.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+Display:wdth,wght@62.5,800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700;8..60,800&display=swap">
<link rel="stylesheet" href="{ust}site/stil.css">
<link rel="stylesheet" href="{ust}site/haber.css">
<style>
.yz-ust{{font:700 .78rem/1.2 "Plus Jakarta Sans",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#1f6e4b;margin:0 0 12px}}
.yz-spot{{font-family:"Source Serif 4",Georgia,serif;font-size:1.28rem;line-height:1.5;color:#3d4541;margin:16px 0 0;max-width:62ch}}
.yz-imza{{font:500 .9rem/1.4 "Plus Jakarta Sans",system-ui,sans-serif;color:#6a716d;margin:18px 0 0;padding-bottom:18px;border-bottom:1px solid #e4e1d9}}
.yz-imza b{{color:#161a18}}
.mk-metin h2.yz-ara{{font-family:"Source Serif 4",Georgia,serif;font-size:1.45rem;margin:1.6em 0 .5em}}
.mk-metin blockquote{{margin:1.4em 0;padding:4px 0 4px 18px;border-left:3px solid #1f6e4b;color:#3d4541;font-style:italic}}
.mk-metin ul{{padding-left:1.2em}}.mk-metin a{{color:#1f6e4b}}
.yz-kaynak{{margin-top:30px;padding-top:16px;border-top:1px solid #e4e1d9;font:500 .85rem/1.6 "Plus Jakarta Sans",system-ui,sans-serif;color:#6a716d}}
.yz-kaynak ol{{padding-left:1.2em;margin:6px 0 0}}.yz-kaynak a{{color:#1f6e4b;word-break:break-word}}
.yz-liste{{list-style:none;margin:24px 0 0;padding:0;display:grid;gap:0;max-width:760px}}
.yz-liste li{{border-top:1px solid #e4e1d9;padding:18px 0}}.yz-liste a{{color:inherit;text-decoration:none}}
.yz-liste h2{{margin:4px 0 6px;font-family:"Source Serif 4",Georgia,serif;font-size:1.35rem;line-height:1.25}}
.yz-liste p{{margin:0;color:#3d4541}}
</style>
</head>
<body class="mk-govde">
{_kusak().replace('href="../', 'href="' + ust)}
<div class="mk-sayfa">
{govde}
</div>
</body>
</html>
"""


def yazi_sayfasi(y):
    tur = TUR_AD.get(y.get("tur"), TUR_AD["haber"])[0]
    imza = y.get("imza") or y.get("yazar") or "Alboroto"
    kaynak = ""
    if y.get("kaynaklar"):
        li = []
        for k in y["kaynaklar"]:
            ad, url = _e(k.get("ad") or k.get("url")), str(k.get("url") or "")
            li.append(f'<li><a href="{_e(url)}" rel="noopener noreferrer nofollow" target="_blank">{ad}</a></li>' if url.startswith(("http://", "https://")) else f"<li>{ad}</li>")
        kaynak = '<div class="yz-kaynak"><b>Kaynaklar</b><ol>' + "".join(li) + "</ol></div>"
    govde = f"""<article class="mk-makale">
<p class="yz-ust">{_e(tur)}</p>
<h1 class="mk-baslik">{_e(y["baslik"])}</h1>
{f'<p class="yz-spot">{_e(y["spot"])}</p>' if y.get("spot") else ""}
<p class="yz-imza"><b>{_e(imza)}</b> · <time datetime="{_e(y.get("yayin"))}">{_tarih(y.get("yayin"))}</time></p>
<div class="mk-metin">{bicimle(y.get("govde"))}</div>
{kaynak}
</article>"""
    return kabuk(y["baslik"], y.get("spot") or y["baslik"], "yazi/" + y["adres"] + ".html", govde, yayin=y.get("yayin"))


def yazilar(kok, pk):
    L = []
    for f in glob.glob(os.path.join(pk, "yazilar", "*.json")):
        y = oku(f)
        if not y or y.get("durum") != "yayinda" or not re.fullmatch(r"[a-z0-9-]{3,80}", str(y.get("adres") or "")) or not y.get("baslik"):
            continue
        L.append(y)
    L.sort(key=lambda y: y.get("yayin") or "", reverse=True)
    d = os.path.join(kok, "yazi")
    os.makedirs(d, exist_ok=True)
    for y in L:
        open(os.path.join(d, y["adres"] + ".html"), "w", encoding="utf-8").write(yazi_sayfasi(y))
    ozet = [{"id": y["id"], "adres": "yazi/" + y["adres"] + ".html", "baslik": y["baslik"], "baslik_en": y.get("baslik_en") or None,
             "spot": y.get("spot") or "", "tur": y.get("tur"), "imza": y.get("imza") or y.get("yazar"), "yayin": y.get("yayin")} for y in L]
    json.dump({"guncellendi": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "yazilar": ozet},
              open(os.path.join(kok, "data", "yazilar.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    li = "".join(f'<li><a href="{_e(x["adres"])}"><span class="yz-ust">{_e(TUR_AD.get(x["tur"], TUR_AD["haber"])[0])} · {_e(x["imza"])} · {_tarih(x["yayin"])}</span>'
                 f'<h2>{_e(x["baslik"])}</h2><p>{_e(x["spot"])}</p></a></li>' for x in ozet)
    govde = ('<article class="mk-makale"><h1 class="mk-baslik">Yazılar</h1><p class="yz-spot">Alboroto masasının ve yazarlarının haber, analiz ve görüş yazıları.</p>'
             + (f'<ul class="yz-liste">{li}</ul>' if li else '<p class="yz-spot">Henüz yazı yok.</p>') + "</article>")
    open(os.path.join(kok, "yazilar.html"), "w", encoding="utf-8").write(kabuk("Yazılar", "Alboroto yazıları", "yazilar.html", govde, "website"))
    return len(L)


# ---------------------------------------------------------------- karşılaştırmalar ve elle manşet
def karsilastirmalar(kok, pk):
    L = oku(os.path.join(pk, "karsilastirmalar.json"), []) or []
    kaynak = {k["id"]: k.get("ad") for k in oku(os.path.join(kok, "kaynaklar.json"), [])}
    simdi = dt.datetime.now(dt.timezone.utc).isoformat()
    acik = []
    for k in L:
        satir = [{"id": s.get("h"), "k": s.get("k"), "ad": kaynak.get(s.get("k"), ""), "tr": s.get("tr") or s.get("orj") or "", "en": s.get("en") or (s.get("orj") or ""),
                  "url": s.get("url") if str(s.get("url") or "").startswith("http") else None, "tarih": s.get("t")} for s in k.get("satirlar", [])]
        acik.append({"id": k.get("id"), "satirlar": satir, "not": k.get("not") or "", "not_en": k.get("not_en") or "", "baslangic": k.get("baslangic"),
                     "bitis": k.get("bitis"), "etkin": str(k.get("bitis") or "") > simdi, "manset": bool(k.get("manset"))})
    acik.sort(key=lambda k: k["baslangic"] or "", reverse=True)
    json.dump({"karsilastirmalar": acik[:100]}, open(os.path.join(kok, "data", "karsilastirmalar.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    m = next((k for k in acik if k["etkin"] and k["manset"] and len(k["satirlar"]) >= 2), None)
    if m:
        S = m["satirlar"]
        man = {"guncellendi": simdi, "elle": True, "olay": None, "not": m["not"], "not_en": m["not_en"], "satirlar": S, "aj": S[0], "jp": S[1]}
        json.dump(man, open(os.path.join(kok, "data", "manset.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return len(acik), bool(m)


# ---------------------------------------------------------------- fotoğraf onayı
def fotolar(kok, pk):
    o = oku(os.path.join(pk, "foto-onay.json"), {}) or {}
    onay = set(o.get("onay") or [])
    banka = oku(os.path.join(kok, "data", "gorsel", "banka", "banka.json"), {}) or {}
    yol = os.path.join(kok, "data", "gorsel", "banka", "site.json")
    site = oku(yol, None)
    if not onay or site is None:
        return 0
    liste = site.get("gorseller", site) if isinstance(site, dict) else site
    var = {g.get("id") for g in liste}
    alan = ("id", "tur", "url", "yol", "insani", "yer", "konu", "yil", "kalite", "odak", "atif", "ac", "ac_en", "tarih")
    ek = [{k: g[k] for k in alan if g.get(k) not in (None, "", [])} for g in banka.get("gorseller", [])
          if g.get("tur") == "bulanik" and g.get("id") in onay and g.get("id") not in var]
    if ek:
        liste.extend(ek)
        json.dump(site, open(yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return len(ek)


def uygula(kok=KOK):
    pk = os.path.join(kok, "data", "panel")
    if not os.path.isdir(pk):
        print("Panel: panel dalı yok, atlandı")
        return
    os.makedirs(os.path.join(kok, "data"), exist_ok=True)
    for ad, f in (("yazılar", yazilar), ("karşılaştırmalar", karsilastirmalar), ("onaylı fotoğraf", fotolar)):
        try:
            print(f"Panel {ad}:", f(kok, pk))
        except Exception as e:   # noqa: BLE001  bir bölümün hatası yayını durdurmaz
            print(f"Panel {ad} hatası:", e)
    import shutil
    shutil.rmtree(pk, ignore_errors=True)   # taslaklar ve kişi listesi yayın klasöründe kalmaz


if __name__ == "__main__":
    import sys
    uygula(sys.argv[1] if len(sys.argv) > 1 else KOK)
