# Alboroto amblemi (site/amblem.svg, site/amblem-lazer.svg): tek renkli, lazerle kesilebilir; geometri ızgarada kurulur, sınırlar konturla çıkarılır.
# Kullanım: python3 toplayici/amblem_uret.py B 2400  → /tmp/amblem/amblem-B.svg ve amblem-B-lazer.svg (numpy, scipy, scikit-image gerekir)
import sys, json, numpy as np
from skimage import measure, morphology
from scipy import ndimage
N = int(sys.argv[2]) if len(sys.argv) > 2 else 2000
SEC = sys.argv[1] if len(sys.argv) > 1 else "B"   # A: meridyen ve ekvator; B: meridyen ve iki paralel (seçilen); C: hepsi
s = 100.0 / N
yy, xx = np.mgrid[0:N, 0:N]; x = (xx + .5) * s; y = (yy + .5) * s
dx, dy = x - 50, y - 50; r = np.hypot(dx, dy); th = (np.degrees(np.arctan2(dy, dx)) + 360) % 360   # SVG: 90 alt, 180 sol, 270 üst
R, RI = 48.0, 42.5            # dış yarıçap, halkanın iç yarıçapı (halka 5,5)
BAR = 2.5                     # orta çubuğun yarı genişliği (5)
solid = r <= R
# --- sol yarı: karpuz. kabuk ile et arasında kavisli yarık (iki ucu köprülü), çekirdekler oyuk
YI, YD = 38.6, RI                     # yarığın iç ve dış yarıçapı
yarik = (r > YI) & (r < YD) & (th > 101) & (th < 259)
ry_ = (YI + YD) / 2; ya = (YD - YI) / 2  # uçlar yuvarlak (lazerde köşe yanığı olmasın)
for aci in (101, 259):
    ex, ey = 50 + ry_ * np.cos(np.radians(aci)), 50 + ry_ * np.sin(np.radians(aci))
    yarik |= np.hypot(x - ex, y - ey) <= ya
solid &= ~yarik
def damla(cx, cy, a, L, aci):          # sivri ucu merkeze bakan çekirdek
    ux, uy = np.cos(np.radians(aci)), np.sin(np.radians(aci))
    u = (x - cx) * ux + (y - cy) * uy; v = -(x - cx) * uy + (y - cy) * ux
    phi = np.arcsin(a / L); tp = -a * np.sin(phi)   # teğet noktasının u'su
    koni = (u >= -L) & (u <= tp) & (np.abs(v) <= (u + L) * np.tan(phi))
    return (np.hypot(u, v) <= a) | koni
TOH = [(30, 122), (30, 152), (30, 182), (30, 212), (30, 242), (18, 166), (18, 200)]
for rr, aci in TOH:
    cx, cy = 50 + rr * np.cos(np.radians(aci)), 50 + rr * np.sin(np.radians(aci))
    solid &= ~damla(cx, cy, 2.35, 6.4, aci)    # aci: dışa doğru; sivri uç merkeze
# --- sağ yarı: dünya kafesi. çubuklar dolu, gözler oyuk
sag = (x > 50 + BAR) & (r < RI)
w = 2.3
def elips(rx, ry): return (dx / rx) ** 2 + (dy / ry) ** 2 <= 1
mer = elips(20.5 + w, RI + w) & ~elips(20.5 - w, RI - w)
cubuk = mer.copy()
if SEC in ("A", "C"): cubuk |= np.abs(dy) <= w
if SEC in ("B", "C"): cubuk |= (np.abs(dy - 17) <= w) | (np.abs(dy + 17) <= w)
solid &= ~(sag & ~cubuk)
# --- denetim: parça sayısı, delik sayısı, en ince yer
lab, n = ndimage.label(solid)
holes, nh = ndimage.label(~solid & (r < R - .5))
dt = ndimage.distance_transform_edt(solid) * s
sk = morphology.skeletonize(solid)
ince = 2 * dt[sk & (r < R - 1)].min()
print(json.dumps({"secenek": SEC, "parca": int(n), "delik": int(nh), "en_ince_birim": round(float(ince), 2), "en_ince_mm_10cm": round(float(ince), 2)}))
# --- kontur → SVG yolu
P = []
for c in measure.find_contours(np.pad(solid, 1).astype(float), .5):
    c = measure.approximate_polygon(c, tolerance=.9)
    pts = [((p[1] - 1 + .5) * s, (p[0] - 1 + .5) * s) for p in c]
    P.append("M" + " ".join(f"{a:.2f} {b:.2f}" for a, b in pts) + "Z")
d = "".join(P)
BAS = "<!-- Alboroto amblemi: tek renk, tek parça (lazer kesime uygun). Sol yarı karpuz dilimi, sağ yarı dünya. -->"
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="Alboroto">{BAS}<path id="a" fill="currentColor" fill-rule="evenodd" d="{d}"/></svg>\n'
open(f"/tmp/amblem/amblem-{SEC}.svg", "w").write(svg)
lz = (f'<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="100mm" viewBox="0 0 100 100">'
      f'<!-- Alboroto amblemi, lazer kesim: 100 mm çap (ölçeklenebilir); kırmızı kıl çizgi = kesim; tek parça, en dar köprü 4 mm (100 mm çapta) -->'
      f'<path fill="none" stroke="#ff0000" stroke-width="0.1" d="{d}"/></svg>\n')
open(f"/tmp/amblem/amblem-{SEC}-lazer.svg", "w").write(lz)
print(len(svg), "bayt (site)", len(lz), "bayt (lazer)")
