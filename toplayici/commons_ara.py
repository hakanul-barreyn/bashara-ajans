"""Commons'ta aday görsel arar: her sorgu için özgür lisanslı ilk 4 dosyanın 480 px küçüğünü ve künyesini indirir.
Editör (ya da Claude) adayları görüp seçer; seçilenler ayrı bir listeyle kapak_indir.py'ye verilir.
Kullanım: python toplayici/commons_ara.py <cikti> <sorgular.json>   (sorgular: {"anahtar": "arama"})"""
import json, os, re, sys, time, urllib.parse, urllib.request
UA = "alboroto-gorsel/1.0 (+https://alborotonews.com)"
cik, S = sys.argv[1], json.load(open(sys.argv[2], encoding="utf-8"))
os.makedirs(cik, exist_ok=True)
temiz = lambda s: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s or "")).strip()
def al(q):
    with urllib.request.urlopen(urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(q), headers={"User-Agent": UA}), timeout=40) as r:
        return json.loads(r.read())
sonuc = {}
for ad, sorgu in S.items():
    time.sleep(1)
    v = al({"action": "query", "format": "json", "generator": "search", "gsrsearch": sorgu + " filetype:bitmap", "gsrnamespace": 6, "gsrlimit": 12,
            "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": 480})
    sayfalar = sorted((v.get("query") or {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
    L = []
    for p in sayfalar:
        ii = (p.get("imageinfo") or [{}])[0]; md = ii.get("extmetadata") or {}
        g = lambda k: temiz((md.get(k) or {}).get("value"))
        lis = g("LicenseShortName")
        if not lis or re.search(r"fair use|non-free|all rights", lis, re.I) or not ii.get("thumburl"):
            continue
        n = len(L) + 1; yol = f"{ad}-{n}.jpg"
        try:
            time.sleep(2)
            with urllib.request.urlopen(urllib.request.Request(ii["thumburl"], headers={"User-Agent": UA}), timeout=60) as r:
                open(os.path.join(cik, yol), "wb").write(r.read())
        except Exception as e:
            print("indirilemedi", p["title"], e); continue
        L.append({"dosya": yol, "baslik": p["title"], "lisans": lis, "yazar": g("Artist")[:100], "aciklama": g("ImageDescription")[:200]})
        if len(L) >= 4: break
    sonuc[ad] = L; print(ad, len(L))
json.dump(sonuc, open(os.path.join(cik, "aday.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
