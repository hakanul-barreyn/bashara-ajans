"""Dosya kapakları için Commons'ta aday arar (elle çalışır). Her dosya için sorguları çalıştırır, açık lisanslı,
2023 ve sonrası, yatay ve yeterince büyük görselleri toplar; İsrail ordusu/GPO, İran devlet ajansları ve silahlı grup
kaynaklı olanları eler. Çıktı: aday.json + her dosya için numaralı önizleme paftası (pafta-<dosya>.jpg)."""
import io, json, os, re, sys, urllib.parse, urllib.request
from PIL import Image, ImageDraw
UA = "alboroto-gorsel/1.0 (+https://alborotonews.com)"
SORGU = json.load(open(sys.argv[2], encoding="utf-8"))
cik = sys.argv[1]; os.makedirs(cik, exist_ok=True)
YASAK = re.compile(r"IDF|Israel Defen[cs]e Forces|צה\"?ל|Dover Tzahal|GPO|Government Press Office|לע\"מ|Tasnim|Mehr News|Fars News|IRNA|Sepah|IRGC|Qassam|Hamas|Hezbollah|Hizbullah|Houthi|Ansar ?Allah|Al-?Manar|Saba News|Al-?Masirah", re.I)
LISANS = re.compile(r"^(CC BY(-SA)? ?\d|CC0|Public domain|PD)", re.I)
def api(q):
    q = dict(q, format="json")
    with urllib.request.urlopen(urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(q), headers={"User-Agent": UA}), timeout=40) as r:
        return json.loads(r.read())
def duz(s): return re.sub(r"<[^>]+>", "", s or "").strip()
sonuc = {}
for dosya, sorgular in SORGU.items():
    gor, L = set(), []
    for s in sorgular:
        try:
            v = api({"action": "query", "generator": "search", "gsrnamespace": 6, "gsrlimit": 40, "gsrsearch": s + " filetype:bitmap",
                     "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 480})
        except Exception as e:
            print("hata", s, e); continue
        for p in (v.get("query") or {}).get("pages", {}).values():
            t = p["title"]
            if t in gor or not p.get("imageinfo"): continue
            gor.add(t); ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
            g = lambda k: duz((m.get(k) or {}).get("value", ""))
            tarih = g("DateTimeOriginal") or g("DateTime"); yil = re.search(r"(20\d\d)", tarih)
            yazar, lis, kred, acik = g("Artist"), g("LicenseShortName"), g("Credit"), g("ImageDescription")[:300]
            neden = []
            if not yil or int(yil.group(1)) < int(os.environ.get("EN_ESKI", "2023")): neden.append("eski")
            if not LISANS.search(lis or ""): neden.append("lisans")
            if YASAK.search(" ".join([yazar, kred, acik, t])): neden.append("kaynak")
            if ii.get("width", 0) < 1200 or ii.get("width", 0) < ii.get("height", 1) * 1.15: neden.append("boyut")
            if neden: continue
            L.append({"t": t, "tarih": tarih[:10], "yazar": yazar[:80], "lisans": lis, "kredi": kred[:80], "aciklama": acik, "thumb": ii.get("thumburl"), "w": ii.get("width"), "h": ii.get("height")})
    L = L[:24]   # arama alaka sırası korunur
    sonuc[dosya] = L
    # pafta: 4 sütun, numaralı
    W, H = 360, 220; sut = 4; sat = max(1, (len(L) + sut - 1) // sut)
    pf = Image.new("RGB", (sut * W, sat * (H + 34)), "white"); d = ImageDraw.Draw(pf)
    for i, x in enumerate(L):
        try:
            with urllib.request.urlopen(urllib.request.Request(x["thumb"], headers={"User-Agent": UA}), timeout=40) as r:
                im = Image.open(io.BytesIO(r.read())).convert("RGB")
            im.thumbnail((W - 8, H - 8)); X, Y = (i % sut) * W, (i // sut) * (H + 34)
            pf.paste(im, (X + 4, Y + 4)); d.text((X + 6, Y + H), f"{i}  {x['tarih']}  {x['lisans']}", fill="black")
            d.text((X + 6, Y + H + 14), x["t"][5:60], fill="gray")
        except Exception as e:
            print("küçük resim", x["t"], e)
    pf.save(os.path.join(cik, f"pafta-{dosya}.jpg"), quality=82)
    print(dosya, len(L))
json.dump(sonuc, open(os.path.join(cik, "aday.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
