"""Haber sayfasında harita mı, "Kim, nerede" kartı mı?

Harita yalnızca mekânın haberde gerçekten önemli olduğu olaylarda çıkar: saldırı, baskın, afet, cephe hattı, kaza, gösteri.
Açıklama, yaptırım, görüşme, karar haberlerinde haritanın anlatacağı bir şey yok (Washington'daki bir açıklama için
dünya haritası); onların yerine küçük bir kart: kim (özne) → kime/nereye (hedef), bayraklarıyla.

Yeni olaylarda karar modelden gelir (ekler.py, "mekan" ve "kim" alanları). Eski olaylarda başlıktan çıkarılır.
Yalnızca standart kütüphane.
"""
import html
import math
import re

# ---------------------------------------------------------------- ülkeler
# kod: (Türkçe ad, İngilizce ad, Türkçe başlıkta arama kökü, İngilizce başlıkta arama kökü)
ULKE = {
    "US": ("ABD", "US", r"ABD|Amerika|Amerikan|Beyaz Saray|Pentagon", r"U\.?S\.?|United States|American?|White House|Pentagon|Washington"),
    "IR": ("İran", "Iran", r"İran", r"Iran"),
    "IL": ("İsrail", "Israel", r"İsrail", r"Israel"),
    "PS": ("Filistin", "Palestine", r"Filistin|Hamas|Gazze", r"Palestin|Hamas|Gaza"),
    "LB": ("Lübnan", "Lebanon", r"Lübnan|Hizbullah", r"Leban|Hezbollah"),
    "SY": ("Suriye", "Syria", r"Suriye", r"Syria"),
    "IQ": ("Irak", "Iraq", r"Irak", r"Iraq"),
    "SA": ("Suudi Arabistan", "Saudi Arabia", r"Suudi", r"Saudi"),
    "YE": ("Yemen", "Yemen", r"Yemen|Husi", r"Yemen|Houthi"),
    "TR": ("Türkiye", "Türkiye", r"Türkiye|Türk\b|Türk'|Ankara", r"Türkiye|Turkey|Turkish|Ankara"),
    "EG": ("Mısır", "Egypt", r"Mısır", r"Egypt"),
    "JO": ("Ürdün", "Jordan", r"Ürdün", r"Jordan"),
    "QA": ("Katar", "Qatar", r"Katar", r"Qatar"),
    "AE": ("BAE", "UAE", r"BAE|Birleşik Arap|Emirlik", r"UAE|Emirat"),
    "KW": ("Kuveyt", "Kuwait", r"Kuveyt", r"Kuwait"),
    "BH": ("Bahreyn", "Bahrain", r"Bahreyn", r"Bahrain"),
    "OM": ("Umman", "Oman", r"Umman", r"Oman"),
    "RU": ("Rusya", "Russia", r"Rusya|Rus\b|Rus'|Kremlin", r"Russia|Kremlin"),
    "CN": ("Çin", "China", r"Çin\b|Çin'|Çinli", r"China|Chinese"),
    "GB": ("Birleşik Krallık", "UK", r"İngiltere|İngiliz|Birleşik Krallık", r"U\.?K\.?|Britain|British"),
    "FR": ("Fransa", "France", r"Fransa|Fransız", r"France|French"),
    "DE": ("Almanya", "Germany", r"Almanya|Alman\b|Alman'", r"German"),
    "PK": ("Pakistan", "Pakistan", r"Pakistan", r"Pakistan"),
    "DZ": ("Cezayir", "Algeria", r"Cezayir", r"Algeria"),
    "BE": ("Belçika", "Belgium", r"Belçika", r"Belgi"),
    "NL": ("Hollanda", "Netherlands", r"Hollanda", r"Netherlands|Dutch"),
    "ES": ("İspanya", "Spain", r"İspanya", r"Spain|Spanish"),
    "IT": ("İtalya", "Italy", r"İtalya", r"Ital"),
    "GR": ("Yunanistan", "Greece", r"Yunanistan", r"Greece|Greek"),
    "UN": ("BM", "UN", r"BM\b|BM'|Birleşmiş Milletler|UNRWA", r"U\.?N\.?\b|United Nations|UNRWA"),
    "EU": ("AB", "EU", r"AB\b|AB'|Avrupa Birliği", r"E\.?U\.?\b|European Union"),
}
_ULKE_RX = {d: (re.compile(r"(?<![\wçğıöşüÇĞİÖŞÜ])(?:" + v[2] + r")"), re.compile(r"\b(?:" + v[3] + r")")) for d, v in ULKE.items()}

# Haritadaki yer adlarından ülkeye (modelin yazdığı Türkçe adlar). Kudüs bilerek yok: kime ait sayıldığını kart söylemesin.
SEHIR = {
    "Washington": "US", "New York": "US", "Tahran": "IR", "Tel Aviv": "IL", "Gazze": "PS", "Gazze Şeridi": "PS", "Ramallah": "PS",
    "Beyrut": "LB", "Şam": "SY", "Halep": "SY", "Bağdat": "IQ", "Erbil": "IQ", "Riyad": "SA", "Cidde": "SA", "Sana": "YE",
    "Aden": "YE", "Ankara": "TR", "İstanbul": "TR", "Kahire": "EG", "Amman": "JO", "Doha": "QA", "Abu Dabi": "AE", "Dubai": "AE",
    "Kuveyt": "KW", "Manama": "BH", "Maskat": "OM", "Moskova": "RU", "Pekin": "CN", "Londra": "GB", "Paris": "FR",
    "Berlin": "DE", "İslamabad": "PK", "Cezayir": "DZ", "Brüksel": "BE", "Lahey": "NL", "Amsterdam": "NL", "Madrid": "ES",
    "Roma": "IT", "Atina": "GR",
}
SEHIR_EN = {"Washington": "Washington", "New York": "New York", "Tahran": "Tehran", "Gazze": "Gaza", "Gazze Şeridi": "Gaza Strip",
            "Beyrut": "Beirut", "Şam": "Damascus", "Halep": "Aleppo", "Bağdat": "Baghdad", "Riyad": "Riyadh", "Cidde": "Jeddah",
            "Sana": "Sanaa", "Kahire": "Cairo", "Abu Dabi": "Abu Dhabi", "Moskova": "Moscow", "Pekin": "Beijing", "Londra": "London",
            "İslamabad": "Islamabad", "Cezayir": "Algiers", "Maskat": "Muscat", "İstanbul": "Istanbul",
            "Brüksel": "Brussels", "Lahey": "The Hague", "Roma": "Rome", "Atina": "Athens"}

# ---------------------------------------------------------------- olay mı, açıklama mı
def _kucuk(t):
    return (t or "").replace("İ", "i").replace("I", "ı").lower()


def _rx(*kok):
    """Kelime başında eşleşen kökler (küçük harfe çevrilmiş Türkçe metinde)."""
    return re.compile(r"(?<![\wçğıöşü])(?:" + "|".join(kok) + ")")


# Mekânın önemli olduğu olaylar: bir yerde bir şey oldu
YER_RX = _rx("saldır", "bombala", "bombardıman", "vurdu", "vurul", "patla", "öldür", "öldü", "ölen", "ölü", "yaşamını yitir",
             "hayatını kaybet", "can kaybı", "müdahale", "yaralan", "çatışma", "baskın", "yıkım", "yıktı", "yıkıl", "yıkma", "el koy", "kuşat",
             "işgal", "ilerle", "cephe", "sel\\b", "sel felaket", "deprem", "yangın", "kaza\\b", "kazada", "kazası", "mayın", "füze",
             "roket", "iha\\b", "iha'", "dron", "ateş aç", "operasyon", "gözaltı", "tutukla", "abluka", "tahliye", "protesto",
             "gösteri", "yürüyüş", "tören", "çadır", "enkaz", "fırtına", "tanker", "gemi")
# Açıklama, yaptırım, görüşme: kim kime ne dedi
AKTOR_RX = _rx("açıklama", "açıkladı", "dedi", "söyle", "uyar", "vurgu", "değerlendir", "görüş", "yaptırım", "karar", "rapor",
               "iddia", "tepki", "çağrı", "öneri", "kabul etti", "tasarı", "strateji", "temas", "ziyaret", "seçildi", "ödül",
               "telefon", "mesaj", "kına", "anlaşma", "müzakere", "zirve", "toplantı", "bildiri", "yasa", "ihracat", "ticaret",
               "ekonomi", "diplomasi")
# Bunlarda yerin kendisi konu: boğaz, körfez, deniz (açıklama olsa da harita)
GENIS_RX = re.compile(r"boğaz|körfez|deniz|kanal|bab[ -]?el|hürmüz|mendeb")
KARSILIKLI_RX = _rx("görüş", "anlaşma", "müzakere", "zirve", "temas", "ile\\b", "arasında", "ortak", "iş birliği")


def mekan_onemli(olay):
    """True: harita göster. False: harita yerine kart. Model söylediyse onun kararı."""
    m = (olay or {}).get("mekan")
    if m in ("yer", "aktor"):
        return m == "yer"
    bas = _kucuk((olay or {}).get("baslik"))
    yer = _kucuk(((olay or {}).get("yer") or {}).get("ad"))
    if YER_RX.search(bas) or GENIS_RX.search(yer + " " + bas):
        return True
    return not AKTOR_RX.search(bas)


def _uzaklik(a, b):
    """İki (lat, lon) arası kabaca km."""
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(min(1, math.sqrt(h)))


def harita_yerleri(olay, merkez, km=1500):
    """Haritada olayın yerinin yanına konacak öteki yerler: yalnızca olayın çevresindekiler. Metinde adı geçen uzak bir
    başkent (İran haberinde Pekin) haritayı dünya ölçeğine açıp bir şey anlatmaz hale getirir; o yüzden düşer."""
    sec = []
    for y in (olay or {}).get("yerler") or []:
        try:
            if isinstance(y, dict) and y.get("ad") and (not merkez or _uzaklik(merkez, (float(y["lat"]), float(y["lon"]))) <= km):
                sec.append({"ad": y["ad"], "lat": y["lat"], "lon": y["lon"]})
        except (TypeError, ValueError, KeyError):
            pass
    return sec[:3]


def _ulkeler(metin, dil="tr"):
    """Metinde geçen ülkeler, geçiş sırasıyla."""
    bul = []
    for d, (tr, en) in _ULKE_RX.items():
        m = (en if dil == "en" else tr).search(metin or "")
        if m:
            bul.append((m.start(), d))
    return [d for _, d in sorted(bul)]


def kim_nerede(olay):
    """{"ozne": {"ad", "ad_en", "ulke"}, "hedef": {...} | None, "yon": "tek" | "karsilikli"} ya da None."""
    o = olay or {}
    yerler = [y for y in [o.get("yer")] + list(o.get("yerler") or []) if isinstance(y, dict) and y.get("ad")]
    yer_of = {}
    for y in yerler:
        d = SEHIR.get(y["ad"]) or next((k for k, v in ULKE.items() if v[0] == y["ad"]), None)
        if d and d not in yer_of:
            yer_of[d] = y["ad"]

    def taraf(d, ad=None):
        ad = ad or yer_of.get(d)
        if ad:
            return {"ad": ad, "ad_en": SEHIR_EN.get(ad, ad), "ulke": d}
        return {"ad": ULKE[d][0], "ad_en": ULKE[d][1], "ulke": d} if d in ULKE else None

    k = o.get("kim")
    if isinstance(k, dict) and isinstance(k.get("ozne"), dict) and k["ozne"].get("ad"):
        def m(x):
            if not isinstance(x, dict) or not x.get("ad"):
                return None
            d = str(x.get("ulke") or "").upper()[:2] or SEHIR.get(x["ad"])
            return {"ad": x["ad"][:40], "ad_en": (x.get("ad_en") or SEHIR_EN.get(x["ad"]) or x["ad"])[:40], "ulke": d if d in ULKE else None}
        return {"ozne": m(k["ozne"]), "hedef": m(k.get("hedef")), "yon": "karsilikli" if k.get("yon") == "karsilikli" else "tek"}

    bas = o.get("baslik") or ""
    ul = _ulkeler(bas) or _ulkeler(o.get("baslik_en") or "", "en")
    for d in yer_of:   # başlıkta adı geçmese de olayın yerinin ülkesi
        if d not in ul:
            ul.append(d)
    if not ul:
        return None
    ozne = taraf(ul[0])
    hedef = taraf(ul[1]) if len(ul) > 1 else None
    return {"ozne": ozne, "hedef": hedef, "yon": "karsilikli" if KARSILIKLI_RX.search(_kucuk(bas)) else "tek"}


# ---------------------------------------------------------------- bayraklar (22×16, sade çizim; dış kaynak yok)
def _serit(*renk, dikey=False):
    n = len(renk)
    if dikey:
        return "".join(f'<rect x="{22 * i / n:.2f}" width="{22 / n + .05:.2f}" height="16" fill="{c}"/>' for i, c in enumerate(renk))
    return "".join(f'<rect y="{16 * i / n:.2f}" width="22" height="{16 / n + .05:.2f}" fill="{c}"/>' for i, c in enumerate(renk))


_YILDIZ = "M0,-1L.588,.809L-.951,-.309H.951L-.588,.809Z"
BAYRAK = {
    "US": _serit(*(["#b22234", "#fff"] * 3 + ["#b22234"])) + '<rect width="9.5" height="8.6" fill="#3c3b6e"/>',
    "IR": _serit("#239f40", "#fff", "#da0000") + '<circle cx="11" cy="8" r="1.6" fill="none" stroke="#da0000" stroke-width=".7"/>',
    "IL": '<rect width="22" height="16" fill="#fff"/><rect y="2" width="22" height="2.2" fill="#0038b8"/><rect y="11.8" width="22" height="2.2" fill="#0038b8"/>'
          '<path d="M11 5.1l2.7 4.6H8.3zM11 10.9 8.3 6.3h5.4z" fill="none" stroke="#0038b8" stroke-width=".8"/>',
    "PS": _serit("#000", "#fff", "#149954") + '<path d="M0 0L9 8L0 16Z" fill="#e4312b"/>',
    "LB": _serit("#ed1c24", "#fff", "#fff", "#ed1c24") + '<path d="M11 4.6L14 10.6H8Z" fill="#00a651"/>',
    "SY": _serit("#007a3d", "#fff", "#000") + "".join(f'<path d="{_YILDIZ}" transform="translate({x} 8) scale(1.2)" fill="#ce1126"/>' for x in (6.5, 11, 15.5)),
    "IQ": _serit("#ce1126", "#fff", "#000") + '<rect x="7" y="7.2" width="8" height="1.6" fill="#007a3d"/>',
    "SA": '<rect width="22" height="16" fill="#006c35"/><rect x="5" y="5.5" width="12" height="2.2" rx="1" fill="#fff"/><rect x="6" y="10" width="10" height=".9" fill="#fff"/>',
    "YE": _serit("#ce1126", "#fff", "#000"),
    "TR": '<rect width="22" height="16" fill="#e30a17"/><circle cx="8.2" cy="8" r="3.6" fill="#fff"/><circle cx="9.1" cy="8" r="2.9" fill="#e30a17"/>'
          f'<path d="{_YILDIZ}" transform="translate(12.6 8) rotate(-18) scale(1.5)" fill="#fff"/>',
    "EG": _serit("#ce1126", "#fff", "#000") + '<rect x="9.8" y="6.4" width="2.4" height="3.2" fill="#c09300"/>',
    "JO": _serit("#000", "#fff", "#007a3d") + '<path d="M0 0L10 8L0 16Z" fill="#ce1126"/>',
    "QA": '<rect width="22" height="16" fill="#8a1538"/><path d="M0 0H7L9.5 .9L7 1.8L9.5 2.7L7 3.6L9.5 4.4L7 5.3L9.5 6.2L7 7.1L9.5 8L7 8.9L9.5 9.8L7 10.7L9.5 11.6L7 12.4L9.5 13.3L7 14.2L9.5 15.1L7 16H0Z" fill="#fff"/>',
    "AE": _serit("#00732f", "#fff", "#000") + '<rect width="6" height="16" fill="#c8102e"/>',
    "KW": _serit("#007a3d", "#fff", "#ce1126") + '<path d="M0 0L6 5.3V10.7L0 16Z" fill="#000"/>',
    "BH": '<rect width="22" height="16" fill="#ce1126"/><path d="M0 0H6L8.5 1.6L6 3.2L8.5 4.8L6 6.4L8.5 8L6 9.6L8.5 11.2L6 12.8L8.5 14.4L6 16H0Z" fill="#fff"/>',
    "OM": _serit("#fff", "#db161b", "#008000") + '<rect width="6.5" height="16" fill="#db161b"/>',
    "RU": _serit("#fff", "#0039a6", "#d52b1e"),
    "CN": '<rect width="22" height="16" fill="#ee1c25"/>' + f'<path d="{_YILDIZ}" transform="translate(4.4 4.2) scale(2.4)" fill="#ffde00"/>'
          + "".join(f'<path d="{_YILDIZ}" transform="translate({x} {y}) scale(.8)" fill="#ffde00"/>' for x, y in ((8.2, 1.8), (9.6, 3.4), (9.6, 5.6), (8.2, 7.2))),
    "GB": '<rect width="22" height="16" fill="#012169"/><path d="M0 0l22 16M22 0L0 16" stroke="#fff" stroke-width="3.2"/><path d="M0 0l22 16M22 0L0 16" stroke="#c8102e" stroke-width="1.3"/>'
          '<path d="M11 0v16M0 8h22" stroke="#fff" stroke-width="5"/><path d="M11 0v16M0 8h22" stroke="#c8102e" stroke-width="3"/>',
    "FR": _serit("#002395", "#fff", "#ed2939", dikey=True),
    "DE": _serit("#000", "#dd0000", "#ffce00"),
    "PK": '<rect width="22" height="16" fill="#01411c"/><rect width="5.5" height="16" fill="#fff"/><circle cx="13.5" cy="8" r="3.8" fill="#fff"/><circle cx="14.6" cy="7.2" r="3.3" fill="#01411c"/>',
    "DZ": _serit("#006233", "#fff", dikey=True) + '<circle cx="11" cy="8" r="3.6" fill="#d21034"/><circle cx="11.9" cy="8" r="2.9" fill="#fff"/>',
    "BE": _serit("#000", "#fdda24", "#ef3340", dikey=True),
    "NL": _serit("#ae1c28", "#fff", "#21468b"),
    "IT": _serit("#009246", "#fff", "#ce2b37", dikey=True),
    "ES": '<rect width="22" height="16" fill="#aa151b"/><rect y="4" width="22" height="8" fill="#f1bf00"/>',
    "GR": _serit(*(["#0d5eaf", "#fff"] * 4 + ["#0d5eaf"])) + '<rect width="8.9" height="8.9" fill="#0d5eaf"/><path d="M4.45 0V8.9M0 4.45H8.9" stroke="#fff" stroke-width="1.8"/>',
    "UN": '<rect width="22" height="16" fill="#009edb"/><circle cx="11" cy="8" r="3.6" fill="none" stroke="#fff" stroke-width=".9"/><path d="M11 4.4V11.6M7.4 8H14.6" stroke="#fff" stroke-width=".6"/>',
    "EU": '<rect width="22" height="16" fill="#003399"/>' + "".join(
        f'<path d="{_YILDIZ}" transform="translate({11 + 4.6 * math.sin(i * math.pi / 6):.2f} {8 - 4.6 * math.cos(i * math.pi / 6):.2f}) scale(.7)" fill="#fc0"/>' for i in range(12)),
}


def bayrak(d, dil="tr"):
    if d not in BAYRAK:
        return ""
    ad = html.escape(ULKE[d][1 if dil == "en" else 0])
    return (f'<svg viewBox="0 0 22 16" class="kn-bayrak" role="img" aria-label="{ad}"><title>{ad}</title>'
            f'{BAYRAK[d]}'
            '<rect x=".25" y=".25" width="21.5" height="15.5" rx="1.5" fill="none" stroke="#c9d1cc" stroke-width=".5"/></svg>')


def kart_html(kn, dil="tr"):
    """"Kim, nerede" kartı. kn: kim_nerede() çıktısı."""
    if not kn or not kn.get("ozne"):
        return ""

    def taraf(t, sinif):
        ad = t.get("ad_en") if dil == "en" else t.get("ad")
        ulke = ULKE.get(t.get("ulke") or "")
        alt = (ulke[1] if dil == "en" else ulke[0]) if ulke else ""
        alt = "" if not alt or alt == ad else f'<small>{html.escape(alt)}</small>'
        return f'<div class="kn-taraf {sinif}">{bayrak(t.get("ulke"), dil)}<span><b>{html.escape(ad or "")}</b>{alt}</span></div>'

    baslik = "Kim, nerede" if dil == "tr" else "Who, where"
    ic = taraf(kn["ozne"], "kn-ozne")
    if kn.get("hedef"):
        ok = "↔" if kn.get("yon") == "karsilikli" else "→"
        ic += f'<span class="kn-ok" aria-hidden="true">{ok}</span>' + taraf(kn["hedef"], "kn-hedef")
    return f'<aside class="kn-kart" aria-label="{baslik}"><div class="kn-baslik">{baslik}</div><div class="kn-ic">{ic}</div></aside>'
