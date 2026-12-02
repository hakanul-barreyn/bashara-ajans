"""Marka görselleri: renkli logo (site/logo.svg) ve harf şekline çevrilmiş ALBOROTO yazısı (site/marka-yazi.svg).

Yerelde çalıştırılır (çıktılar depoya girer; sunucuda yazı tipi gerekmez):
    python3 toplayici/marka_gorsel.py <NotoSerifDisplay[wdth,wght].ttf>
Ayrıca uygulama simgelerini (site/simge-*.png) ve varsayılan paylaşım görselini (site/paylas-amblem.png) üretir
(rsvg-convert ve Plus Jakarta Sans gerekir). Olay kartları (sayfalar.py) ve almanak kartları (disa_aktar.py)
logoyu ve yazıyı bu dosyalardan okur.
Amblemin tek renk şekli site/amblem.svg'den (toplayici/amblem_uret.py) okunur. Renkli hal taslak4.js'deki
renkli katmanla aynıdır: yeşil disk, kırmızıyı ve kafesi çevreleyen beyaz çember, kırmızı et, koyu çekirdekler,
beyaz orta çubuk ve kafes.
"""
import os
import re
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
YESIL, KIRMIZI, BEYAZ, KOYU = "#149954", "#e4312b", "#ffffff", "#1a1a1a"
CEMBER = "M7.5 50a42.5 42.5 0 1 0 85 0a42.5 42.5 0 1 0-85 0ZM12 50a38 38 0 1 0 76 0a38 38 0 1 0-76 0Z"   # 38-42,5 beyaz çember
ET = "M47.5 12.082A38 38 0 0 0 47.5 87.918Z"          # sol yarı, çemberin içi (et ve çekirdek zemini)
SAG = "M47.5 7.574A42.5 42.5 0 0 1 47.5 92.426Z"       # orta çubuk ve dünya kafesi


def amblem_yolu():
    s = open(os.path.join(KOK, "site", "amblem.svg"), encoding="utf-8").read()
    return re.search(r' d="([^"]+)"', s).group(1)


def renkli_ic(on="amb"):
    """Renkli amblemin <svg> içi (başka bir SVG'ye gömülebilir; kimlikler önekli). Ölçü: 100 × 100."""
    d = amblem_yolu()
    return (f'<defs><path id="{on}-a" fill-rule="evenodd" d="{d}"/>'
            f'<clipPath id="{on}-et"><path d="{ET}"/></clipPath><clipPath id="{on}-sag"><path d="{SAG}"/></clipPath></defs>'
            f'<circle cx="50" cy="50" r="48" fill="{YESIL}"/><path fill="{BEYAZ}" fill-rule="evenodd" d="{CEMBER}"/>'
            f'<path fill="{KOYU}" d="{ET}"/>'
            f'<use href="#{on}-a" clip-path="url(#{on}-et)" fill="{KIRMIZI}"/>'
            f'<use href="#{on}-a" clip-path="url(#{on}-sag)" fill="{BEYAZ}"/>')


def logo_yaz():
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="Alboroto">'
           '<!-- Alboroto amblemi, renkli. Üretim: toplayici/marka_gorsel.py; tek renk ve lazer: site/amblem.svg, site/amblem-lazer.svg -->'
           + renkli_ic() + '</svg>\n')
    open(os.path.join(KOK, "site", "logo.svg"), "w", encoding="utf-8").write(svg)
    return len(svg)


def yazi_yaz(ttf):
    """ALBOROTO: Noto Serif Display, genişlik 62,5, kalınlık 800, harf aralığı 0,01 em; büyük harf yüksekliği = 100 birim."""
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    f = instancer.instantiateVariableFont(TTFont(ttf), {"wdth": 62.5, "wght": 800})
    upm, cap = f["head"].unitsPerEm, f["OS/2"].sCapHeight
    gs, cmap, hm = f.getGlyphSet(), f.getBestCmap(), f["hmtx"]
    olcek = 100.0 / cap
    x, parca = 0.0, []
    for i, ch in enumerate("ALBOROTO"):
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
        gs[g].draw(TransformPen(pen, (olcek, 0, 0, -olcek, x, 100)))
        parca.append(pen.getCommands())
        x += hm[g][0] * olcek + (0.01 * upm * olcek if i < 7 else 0)
    w = round(x, 1)
    # görüntü alanı O'ların taşmasını da içerir (-3 ile 103); büyük harf yüksekliği 100 birim
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -3 {w} 106" role="img" aria-label="Alboroto">'
           '<!-- ALBOROTO, harf şekline çevrilmiş (Noto Serif Display, SIL OFL): yazı tipi gerekmeden paylaşım kartlarında kullanılır -->'
           f'<path id="yazi" fill="currentColor" d="{"".join(parca)}"/></svg>\n')
    open(os.path.join(KOK, "site", "marka-yazi.svg"), "w", encoding="utf-8").write(svg)
    return w


def yazi_ic(renk):
    """ALBOROTO yazısının yolu (büyük harf yüksekliği 100 birim) ve genişliği: (svg parçası, genişlik)."""
    t = open(os.path.join(KOK, "site", "marka-yazi.svg"), encoding="utf-8").read()
    w = float(re.search(r'viewBox="0 -3 ([0-9.]+) 106"', t).group(1))
    return f'<path fill="{renk}" d="{re.search(r' d="([^"]+)"', t).group(1)}"/>', w


def _png(svg, yol, w, h):
    import subprocess
    import tempfile
    with tempfile.NamedTemporaryFile("w", suffix=".svg", delete=False, encoding="utf-8") as f:
        f.write(svg)
    try:
        subprocess.run(["rsvg-convert", "-w", str(w), "-h", str(h), f.name, "-o", yol], check=True, timeout=60)
    finally:
        os.remove(f.name)


def gorseller():
    """Uygulama simgeleri (192, 512, maskeli 512) ve varsayılan paylaşım görseli (1200 × 630). rsvg-convert gerekir."""
    ZEMIN = "#f2f2ef"
    for ad, boy, oran in (("simge-192.png", 192, .84), ("simge-512.png", 512, .84), ("simge-512-maske.png", 512, .64)):
        s = boy * oran; o = (boy - s) / 2
        _png(f'<svg xmlns="http://www.w3.org/2000/svg" width="{boy}" height="{boy}" viewBox="0 0 {boy} {boy}"><rect width="{boy}" height="{boy}" fill="{ZEMIN}"/>'
             f'<g transform="translate({o:.1f} {o:.1f}) scale({s / 100:.4f})">{renkli_ic()}</g></svg>', os.path.join(KOK, "site", ad), boy, boy)
    yz, w = yazi_ic("#161a18")
    cap = 92; yw = w * cap / 100
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="{ZEMIN}"/>'
           f'<rect x="0" y="0" width="1200" height="10" fill="{YESIL}"/>'
           f'<g transform="translate(495 92) scale(2.1)">{renkli_ic()}</g>'
           f'<g transform="translate({600 - yw / 2:.1f} 362) scale({cap / 100})">{yz}</g>'
           f'<text x="600" y="540" text-anchor="middle" font-family="Plus Jakarta Sans, DejaVu Sans, sans-serif" font-weight="700" font-size="34" fill="#1f6e4b">Haberin haberi</text></svg>')
    _png(svg, os.path.join(KOK, "site", "paylas-amblem.png"), 1200, 630)


if __name__ == "__main__":
    print("logo.svg", logo_yaz(), "bayt")
    if len(sys.argv) > 1:
        print("marka-yazi.svg genişlik", yazi_yaz(sys.argv[1]), "birim (yükseklik 100)")
    gorseller()
    print("simge-192/512/512-maske.png, paylas-amblem.png yazıldı")
