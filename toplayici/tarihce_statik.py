"""Tarihçenin arama motorlarının okuyabildiği sabit sürümü (yayin_hazirla.py çağırır, her yayında yeniden yazılır).

Tarihçe sayfası (tarihce.html) içeriğini JavaScript'le site/tarihce-akis.json'dan çizer; tarayıcılar bu içeriği görmez.
Bu modül:
  1. Her kuşak için tarihce/<anahtar>.html: başlık, tez, bütün kartlar (tarih, başlık, metin, kaynaklar), biyografiler,
     alıntılar, geçiş cümlesi; Article yapısal verisi; etkileşimli sürüme bağlantı.
  2. tarihce.html'nin <main id="ta"> içine kuşakların dizini (ad, yıllar, tez, bağlantı). Betik yüklenince bunu siler, akışı çizer.
  3. tarihce/sitemap-tarihce.xml.
"""
import html
import json
import os
import re

SITE = "https://alborotonews.com/"
E = lambda s: html.escape(str(s or ""), quote=True)
AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]


def _tarih(t):
    t = str(t or "")
    if re.fullmatch(r"-?\d{1,4}", t):
        return t.lstrip("-") + (" (MÖ)" if t.startswith("-") else "")
    m = re.fullmatch(r"(\d{4})-(\d{2})(?:-(\d{2}))?", t)
    if not m:
        return t
    y, a, g = m.groups()
    return (f"{int(g)} " if g else "") + f"{AY[int(a) - 1]} {y}"


def _sirala(olaylar, donum):
    """tarihce-akis.js ile aynı sıra: sira, yoksa tarih (ref'te dönüm noktasının tarihi); sırası olmayan biyografi öncekinin ardından."""
    sonuc, onceki = [], ""
    for i, o in enumerate(olaylar):
        if o.get("sira"):
            k = str(o["sira"])
        elif o.get("tur") in ("biyografi", "alinti") and not o.get("tarih"):
            k = onceki + "~" + str(i).zfill(3)
        else:
            k = str(o.get("tarih") or (donum.get(o.get("ref"), {}).get("tarih")) or o.get("ref") or "")
        onceki = k.split("~")[0] if "~" in k and o.get("tur") else k
        sonuc.append((k, i, o))
    sonuc.sort(key=lambda x: (x[0], x[1]))
    return [o for _, _, o in sonuc]


def _kaynaklar(o):
    L = [k for k in (o.get("kaynaklar") or []) if isinstance(k, dict) and k.get("url")]
    if not L:
        return ""
    return '<p class="ts-kaynak">Kaynaklar: ' + " · ".join(f'<a href="{E(k["url"])}" rel="nofollow noopener">{E(k.get("ad") or k["url"])}</a>' for k in L) + "</p>"


def _kart(o, donum):
    if o.get("ref"):
        d = donum.get(o["ref"]) or {}
        o = dict(d, **{k: v for k, v in o.items() if k in ("baslik", "sonuc")})
        metin = (d.get("metin") or "") + ((" " + o["sonuc"]) if o.get("sonuc") else "")
        return (f'<article class="ts-kart"><p class="ts-tarih">{E(_tarih(d.get("tarih")))}</p><h3>{E(o.get("baslik"))}</h3>'
                f'<p>{E(metin)}</p>{_kaynaklar(d)}</article>')
    if o.get("tur") == "biyografi":
        et = {"sehit": "Şehit oldu", "kurulus": "Kuruluş"}.get(o.get("et"), "Biyografi")
        sat = "".join(f"<li><b>{E(a)}:</b> {E(b)}</li>" for a, b in (o.get("satirlar") or []))
        return (f'<article class="ts-kart ts-bio"><p class="ts-tarih">{E(et)} · {E(o.get("yillar"))}</p><h3>{E(o.get("kisi"))}</h3>'
                f'<p>{E(o.get("ozet"))}</p>' + (f"<ul>{sat}</ul>" if sat else "") + _kaynaklar(o) + "</article>")
    if o.get("tur") == "alinti":
        return (f'<blockquote class="ts-alinti"><p>{E(o.get("soz") or o.get("alinti") or "")}</p>'
                f'<footer>{E(o.get("kisi"))}{(" · " + E(o.get("eser"))) if o.get("eser") else ""}</footer>'
                + (f'<p>{E(o.get("metin"))}</p>' if o.get("metin") else "") + "</blockquote>")
    zaman = o.get("tarih_ad") or _tarih(o.get("tarih"))
    return (f'<article class="ts-kart"><p class="ts-tarih">{E(zaman)}</p><h3>{E(o.get("baslik"))}</h3>'
            f'<p>{E(o.get("metin"))}</p>{_kaynaklar(o)}</article>')


STIL = """body{margin:0;background:#f3f0e8;color:#1c1f1d;font:18px/1.65 "Source Serif 4",Georgia,serif}
main{max-width:760px;margin:0 auto;padding:24px max(16px,env(safe-area-inset-left,0px)) 60px}
header.ts-ust{font:600 15px/1.4 system-ui,sans-serif;padding:14px max(16px,env(safe-area-inset-left,0px));border-bottom:1px solid #ddd6c6}
header.ts-ust a{color:#0d5a3c;text-decoration:none;margin-right:14px}
h1{font-size:2.1rem;line-height:1.15;margin:.4em 0 .1em}h3{font-size:1.2rem;line-height:1.3;margin:.2em 0}
.ts-ar{font-size:1.3rem;color:#5b625e;margin:0}.ts-yil{font:700 14px/1.4 ui-monospace,monospace;color:#8a2b1e}
.ts-tez{font-size:1.1rem}.ts-kart{border-top:1px solid #ddd6c6;padding:14px 0}
.ts-tarih{font:700 13px/1.4 ui-monospace,monospace;color:#8a2b1e;margin:0;text-transform:uppercase}
.ts-kaynak{font:14px/1.5 system-ui,sans-serif;color:#5b625e}.ts-kaynak a{color:#0d5a3c}
.ts-alinti{border-left:4px solid #b3261e;margin:16px 0;padding:6px 16px;font-style:italic}
.ts-gecis{font-style:italic;border-top:2px solid #1c1f1d;padding-top:12px}
nav.ts-sira{display:flex;justify-content:space-between;gap:12px;font:600 15px/1.4 system-ui,sans-serif;margin-top:30px}
nav.ts-sira a,.ts-git{color:#0d5a3c}"""


def _sayfa(a, onceki, sonraki, donum):
    ad, yil = a.get("ad"), a.get("yillar_ad") or "–".join(str(x) for x in (a.get("yillar") or []) if not isinstance(a.get("yillar"), int))
    if isinstance(a.get("yillar"), list):
        yil = a.get("yillar_ad") or f"{a['yillar'][0]}–{a['yillar'][-1]}"
    baslik = f"{ad} ({yil}) | Alboroto Tarihçe"
    aciklama = re.sub(r"\s+", " ", a.get("tez") or "")[:155]
    url = f"{SITE}tarihce/{a['anahtar']}.html"
    ld = {"@context": "https://schema.org", "@type": "Article", "headline": ad[:110], "description": aciklama, "inLanguage": "tr",
          "url": url, "mainEntityOfPage": url, "isPartOf": {"@type": "WebPage", "name": "Alboroto Tarihçe", "url": SITE + "tarihce.html"},
          "publisher": {"@type": "NewsMediaOrganization", "name": "Alboroto", "alternateName": ["Alboroto Haber", "Alboroto News"], "url": SITE},
          "about": "Filistin tarihi"}
    kartlar = "\n".join(_kart(o, donum) for o in _sirala(a.get("olaylar") or [], donum))
    sira = (f'<nav class="ts-sira">' + (f'<a href="{E(onceki["anahtar"])}.html">‹ {E(onceki["ad"])}</a>' if onceki else "<span></span>")
            + (f'<a href="{E(sonraki["anahtar"])}.html">{E(sonraki["ad"])} ›</a>' if sonraki else "") + "</nav>")
    return f"""<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{E(baslik)}</title>
<meta name="description" content="{E(aciklama)}">
<link rel="canonical" href="{E(url)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Alboroto">
<meta property="og:title" content="{E(ad)}"><meta property="og:description" content="{E(aciklama)}">
<meta property="og:url" content="{E(url)}"><meta property="og:image" content="{SITE}site/paylas-amblem.png">
<link rel="icon" href="../site/logo.svg" type="image/svg+xml">
<style>{STIL}</style>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body>
<header class="ts-ust"><a href="../">Alboroto</a><a href="../tarihce.html">Tarihçe</a><a href="../tarihce.html#akis-{E(a['anahtar'])}" class="ts-git">Etkileşimli sürüm</a></header>
<main>
<p class="ts-yil">{E(yil)}</p>
<h1>{E(ad)}</h1>
<p class="ts-ar" lang="ar" dir="rtl">{E(a.get("ar"))}</p>
<p class="ts-tez">{E(a.get("tez"))}</p>
{kartlar}
{f'<p class="ts-gecis">{E(a.get("gecis"))}</p>' if a.get("gecis") else ""}
{sira}
</main>
</body>
</html>
"""


def uret(kok, log=print):
    d = json.load(open(os.path.join(kok, "site", "tarihce-akis.json"), encoding="utf-8"))
    try:
        D = json.load(open(os.path.join(kok, "site", "donum.json"), encoding="utf-8"))
    except Exception:
        D = {"olaylar": []}
    donum = {o.get("tarih"): o for o in D.get("olaylar", [])}
    A = d.get("akislar") or []
    hedef = os.path.join(kok, "tarihce")
    os.makedirs(hedef, exist_ok=True)
    for i, a in enumerate(A):
        open(os.path.join(hedef, a["anahtar"] + ".html"), "w", encoding="utf-8").write(
            _sayfa(a, A[i - 1] if i else None, A[i + 1] if i + 1 < len(A) else None, donum))
    # dizin: tarihce.html'nin <main id="ta"> içi (betik yüklenince siler)
    def yil(a):
        y = a.get("yillar")
        return a.get("yillar_ad") or (f"{y[0]}–{y[-1]}" if isinstance(y, list) else "")
    dizin = ('<h1>Tarihçe: Filistin’in akışları</h1><p>Kadim çağdan Aksa Tufanı’na Filistin tarihinin kuşakları; her kuşakta olaylar, '
             'biyografiler, kaynaklar.</p><ol class="ta-dizin">'
             + "".join(f'<li><a href="tarihce/{E(a["anahtar"])}.html"><b>{E(a["ad"])}</b> ({E(yil(a))})</a><br>{E(a.get("tez"))}</li>' for a in A)
             + "</ol>")
    yol = os.path.join(kok, "tarihce.html")
    s = open(yol, encoding="utf-8").read()
    s2 = re.sub(r'(<main id="ta" class="ta">).*?(</main>)', lambda m: m.group(1) + dizin + m.group(2), s, count=1, flags=re.S)
    if s2 != s:
        open(yol, "w", encoding="utf-8").write(s2)
    harita = "".join(f"<url><loc>{SITE}tarihce/{a['anahtar']}.html</loc></url>" for a in A)
    open(os.path.join(hedef, "sitemap-tarihce.xml"), "w", encoding="utf-8").write(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        f"<url><loc>{SITE}tarihce.html</loc></url>{harita}</urlset>\n")
    log(f"Tarihçe sabit sürüm: {len(A)} kuşak sayfası, {sum(len(a.get('olaylar') or []) for a in A)} kart")


if __name__ == "__main__":
    import sys
    uret(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
