"""Alboroto haber toplayıcı.

Her çalıştırmada:
 1. kaynaklar.json'daki her kaynak için en iyi izleme yolunu bulur (haber site haritası, RSS/Atom,
    WordPress API'si) ve bulduğunu data/durum.json'a kaydeder. Bulunan yol bozulursa yeniden arar.
 2. Yeni haberleri çeker. Kaynağın sitesinde Telegram kanalı bağlantısı varsa onu da son dakika hattı olarak okur.
 3. Konu filtresinden geçen haberleri Gemini'ye toplu halde gönderip Türkçe başlık ve özet yazdırır.
 4. Son üç günün haberlerini data/haberler.json'a yazar.

Yalnızca Python'un standart kütüphanesini kullanır. robots.txt kurallarına uyar; engellenen sayfayı atlar.
Ortam değişkenleri: GEMINI_API_KEY (zorunlu değil; yoksa özet yazılmaz), GEMINI_MODEL (isteğe bağlı),
OZET_SINIRI (bir çalıştırmada en fazla kaç özet, varsayılan 100), GEMINI_GUNLUK (günlük istek bütçesi, varsayılan 900).
"""
import datetime as dt
import glob
import gzip
import hashlib
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import xml.etree.ElementTree as ET
import zlib
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(__file__))
from konular import ilgili_mi  # noqa: E402
import ekler  # noqa: E402
import turkce_uslup  # noqa: E402
import marka  # noqa: E402
import almanak  # noqa: E402
import telegram_kanal  # noqa: E402
import instagram  # noqa: E402
import sayfalar  # noqa: E402
import karne  # noqa: E402
import gecmis  # noqa: E402
import rapor  # noqa: E402
import isimler  # noqa: E402
import alisma  # noqa: E402
import taksim_rapor  # noqa: E402
import toplum  # noqa: E402
import kimin  # noqa: E402
import konusmalar  # noqa: E402
import dogrulama  # noqa: E402
import tg_hesap  # noqa: E402
import diller  # noqa: E402
import dosyalar  # noqa: E402

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KAYNAKLAR = os.path.join(KOK, "kaynaklar.json")
HABERLER = os.path.join(KOK, "data", "haberler.json")
DURUM = os.path.join(KOK, "data", "durum.json")
LOGOLAR = os.path.join(KOK, "data", "logolar.json")
OLAYLAR = os.path.join(KOK, "data", "olaylar.json")

MARKA = marka.oku()
UA = (re.sub(r"[^A-Za-z0-9]+", "-", MARKA["kisa_ad"]).strip("-") or "haber") + "-haber-toplayici/1.0 (+https://github.com)"
SAKLA_GUN = 2
DUSUNCE_GUN = 14   # düşünce kuruluşları seyrek yayımlıyor: yazıları daha uzun tutulur (basın ölçümlerine girmiyorlar)
EN_FAZLA_HABER = 6000
KAYNAK_BASINA = 60  # bir kaynaktan bir çalıştırmada alınacak en yeni haber sayısı
KESIF_SURUMU = 7
OZET_SINIRI = int(os.environ.get("OZET_SINIRI") or 100)
PARTI = 20  # bir istekte kaç haber; istek sayısı ücretsiz kotanın asıl sınırı olduğu için partiler büyük
GEMINI_GUNLUK = int(os.environ.get("GEMINI_GUNLUK") or 750)  # Pasifik saatiyle gece yarısı sıfırlanan günlük kotanın altında kal (öteki iş akışlarına da pay)
# 429 sonrası bekleme: toplayıcı saatte bir çalışıyor; bekleme bir saat olursa sonraki çalıştırma da hep beklemeye denk gelir
GEMINI_BEKLE_DK = int(os.environ.get("GEMINI_BEKLE_DK") or 40)
import yz  # noqa: E402
if yz.etkin():   # ara katman açıkken istek sayısını dolar tavanı (yz.GUNLUK_USD) sınırlar
    GEMINI_GUNLUK = 100000
    # özet en pahalı iş (sayfa metni + 4-6 cümle): turda en çok 6, en yeniler önce; başlık çevirisi bütün haberleri kapsar
    OZET_SINIRI = min(OZET_SINIRI, int(os.environ.get("YZ_OZET_SINIRI") or 6))
YENIDEN_KESIF_GUN = 7
CALISMA_SURESI = 9 * 60  # saniye; Actions işi bu süreyi aşmasın

BASLANGIC = time.time()
SIMDI = dt.datetime.now(dt.timezone.utc)



# Türkiye'deki yayınlar için çekirdek konu: başlıkta bunlardan biri yoksa haber konu dışı sayılır.
# (Genel sözlükteki "göçmen", "Irak", "Mısır" gibi sözcükler Türk iç gündemini ve futbolu da içeri alıyordu.)
TR_CEKIRDEK = re.compile(r"filistin|gazze|batı şeria|kudüs|aksa|i̇srail|israil|siyonist|hamas|hizbullah|lübnan|husi|yemen|"
                         r"(?<![a-zçğıöşü])i̇?ran(?![a-zçğıöşü])|tahran|suriye|refah|han yunus|cenin|nablus|unrwa|netanyahu|"
                         r"yerleşimci|soykırım|sumud|ramallah|beyrut")
TR_KUME_TAVAN = 40   # olay kümelemesine giren Türkiye yayını haberi en çok bu kadar (260'lık bütçenin tamamını yiyordu)


def tr_durum(k):
    """Olay sayımında Türkiye yayınının yeri: False (Türkiye dışı), True (ajans ya da muhabirli; tavanlı), "ele" (sayılmaz)."""
    if almanak.kamp(k) != "Türkiye":
        return False
    return True if (k or {}).get("muhabir") else "ele"


def kume_adaylari(haberler, kmap):
    """Olay kümelemesine gidecek haberler: ilgisizler, arka plan (geri) yayınlar dışarıda; Türkiye yayınları tavanlı."""
    L, tr = [], 0
    for h in sorted(haberler, key=lambda h: h.get("tarih") or "", reverse=True):
        k = kmap.get(h.get("kaynak")) or {}
        if k.get("geri") or not h.get("ilgili"):
            continue
        if almanak.kamp(k) == "Türkiye" and not k.get("muhabir"):
            continue   # kendi muhabiri ya da ajansı olmayan Türkiye yayını (ajans haberini kopyalayan siteler) olaylara girmez
        if k.get("ulke") == "Türkiye":
            tr += 1
            if tr > TR_KUME_TAVAN:
                continue
        L.append(h)
    return L

def log(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------- ağ
def getir(url, zaman=15, en_fazla=4_000_000, basliklar=None):
    """(durum kodu, metin, son adres) döndürür; hata olursa (0, '', url)."""
    h = {"User-Agent": UA, "Accept-Encoding": "gzip, deflate", "Accept": "*/*"}
    if basliklar:
        h.update(basliklar)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=zaman) as r:
            veri = r.read(en_fazla)
            enc = (r.headers.get("Content-Encoding") or "").lower()
            if enc == "gzip" or veri[:2] == b"\x1f\x8b":
                veri = gzip.decompress(veri)
            elif enc == "deflate":
                veri = zlib.decompress(veri)
            cs = r.headers.get_content_charset() or "utf-8"
            return r.status, veri.decode(cs, errors="replace"), r.geturl()
    except urllib.error.HTTPError as e:
        return e.code, "", url
    except Exception:
        return 0, "", url


_robots = {}


def izinli(url):
    p = urllib.parse.urlsplit(url)
    kok = f"{p.scheme}://{p.netloc}"
    if kok not in _robots:
        rp = urllib.robotparser.RobotFileParser()
        kod, metin, _ = getir(kok + "/robots.txt", zaman=10, en_fazla=500_000)
        if kod == 200 and metin:
            rp.parse(metin.splitlines())
            haritalar = re.findall(r"(?im)^\s*sitemap:\s*(\S+)", metin)
        else:
            rp.parse([])  # robots.txt yoksa her şey serbest
            haritalar = []
        _robots[kok] = (rp, haritalar)
    return _robots[kok][0].can_fetch(UA, url)


def robots_haritalari(url):
    p = urllib.parse.urlsplit(url)
    izinli(url)
    return _robots[f"{p.scheme}://{p.netloc}"][1]


# ---------------------------------------------------------------- yardımcılar
def yerel(etiket):
    return etiket.rsplit("}", 1)[-1].lower() if etiket else ""


def temiz(metin, sinir=600):
    if not metin:
        return ""
    m = re.sub(r"<[^>]+>", " ", metin)
    m = ekler.gorunmezsiz(html.unescape(m))
    m = re.sub(r"\s+", " ", m).strip()
    return m[:sinir]


def tarih_coz(s):
    if not s:
        return None
    s = s.strip()
    try:
        from email.utils import parsedate_to_datetime
        d = parsedate_to_datetime(s)
        if d:
            return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
    except Exception:
        pass
    try:
        d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
    except Exception:
        return None


def kimlik(url):
    return hashlib.sha1(url.encode("utf-8")).hexdigest()[:12]


def xml_kok(metin):
    metin = metin.lstrip("﻿ \r\n\t")
    if not metin.startswith("<"):
        return None
    try:
        return ET.fromstring(metin.encode("utf-8"))
    except ET.ParseError:
        # bazı siteler XML başına çöp basıyor; ilk etiketten itibaren dene
        i = metin.find("<?xml")
        try:
            return ET.fromstring(metin[i:].encode("utf-8")) if i > 0 else None
        except ET.ParseError:
            return None


# ---------------------------------------------------------------- ayrıştırıcılar
def site_haritasi_coz(metin):
    """Haber site haritası: <url><loc>, <news:title>, <news:publication_date>."""
    kok = xml_kok(metin)
    if kok is None:
        return []
    cikti = []
    for u in kok.iter():
        if yerel(u.tag) != "url":
            continue
        loc = baslik = tarih = gorsel = None
        for c in u.iter():
            t = yerel(c.tag)
            if t == "loc" and loc is None:
                loc = (c.text or "").strip()
            elif t == "title":
                baslik = c.text
            elif t in ("publication_date", "lastmod") and tarih is None:
                tarih = c.text
            elif t == "image" and gorsel is None:
                for cc in c:
                    if yerel(cc.tag) == "loc" and (cc.text or "").strip().startswith("http"):
                        gorsel = cc.text.strip()
        if loc:
            cikti.append({"url": loc, "baslik": temiz(baslik, 300), "tarih": tarih_coz(tarih), "giris": "", "gorsel": gorsel})
    return cikti


def basliklilar(ogeler, oran=0.5):
    """Site haritasının gerçekten haber haritası olduğunu sınar: öğelerin en az yarısının başlığı olmalı
    (AP'nin seçim sonuçları sayfaları gibi başlıksız proje haritaları haber diye alınmasın)."""
    return bool(ogeler) and sum(1 for o in ogeler if (o.get("baslik") or "").strip()) >= len(ogeler) * oran


def haber_haritasi_mi(metin):
    return "<urlset" in metin[:3000] and ("sitemap-news" in metin[:3000] or "<news:" in metin)


def harita_dizini_alt(metin):
    kok = xml_kok(metin)
    if kok is None or yerel(kok.tag) != "sitemapindex":
        return []
    return [(c.text or "").strip() for c in kok.iter() if yerel(c.tag) == "loc"]


def besleme_coz(metin):
    """RSS 2.0, RSS 1.0 (RDF) ve Atom."""
    kok = xml_kok(metin)
    if kok is None:
        return []
    cikti = []
    for it in kok.iter():
        t = yerel(it.tag)
        if t not in ("item", "entry"):
            continue
        d = {"url": "", "baslik": "", "tarih": None, "giris": "", "gorsel": None}
        for c in it:
            ct = yerel(c.tag)
            if ct == "title":
                d["baslik"] = temiz(c.text, 300)
            elif ct == "link":
                href = c.get("href")
                rel = c.get("rel", "alternate")
                if href and rel == "alternate":
                    d["url"] = href.strip()
                elif c.text and not d["url"]:
                    d["url"] = c.text.strip()
            elif ct == "guid" and not d["url"] and (c.text or "").startswith("http") and c.get("isPermaLink", "true") != "false":
                d["url"] = c.text.strip()
            elif ct in ("pubdate", "published", "updated", "date") and d["tarih"] is None:
                d["tarih"] = tarih_coz(c.text)
            elif ct in ("content", "thumbnail", "enclosure") and c.get("url"):
                if d["gorsel"]:
                    continue
                tip = (c.get("type") or c.get("medium") or "image").lower()
                if "image" in tip or re.search(r"\.(jpe?g|png|webp)(\?|$)", c.get("url"), re.I):
                    d["gorsel"] = c.get("url")
            elif ct in ("description", "summary", "encoded", "content") and not d["giris"]:
                d["giris"] = temiz(c.text)
                if not d["gorsel"]:
                    m = re.search(r'<img[^>]+src=["\']([^"\']+)', c.text or "")
                    if m and m.group(1).startswith("http"):
                        d["gorsel"] = html.unescape(m.group(1))
        if d["url"] and d["baslik"]:
            cikti.append(d)
    return cikti


def wp_coz(metin):
    try:
        veri = json.loads(metin)
    except Exception:
        return []
    if not isinstance(veri, list):
        return []
    cikti = []
    for p in veri:
        try:
            cikti.append({
                "url": p["link"],
                "baslik": temiz(p["title"]["rendered"], 300),
                "tarih": tarih_coz((p.get("date_gmt") or p.get("date") or "") + ("+00:00" if p.get("date_gmt") else "")),
                "giris": temiz((p.get("excerpt") or {}).get("rendered", "")),
            })
        except Exception:
            continue
    return cikti


def alan_adi(u):
    """'https://www.aljazeera.net/x' -> 'aljazeera.net' (kısaltılmış bağlantılar eşleşmez)"""
    try:
        h = urllib.parse.urlsplit(u or "").netloc.lower().split(":")[0]
    except ValueError:
        return ""
    return h[4:] if h.startswith("www.") else h


def telegram_coz(metin, kanal, sinir=700):
    cikti = []
    for blok in re.split(r'<div class="tgme_widget_message_wrap', metin)[1:]:
        m = re.search(r'data-post="([^"]+)"', blok)
        z = re.search(r'<time[^>]+datetime="([^"]+)"', blok)
        y = re.search(r'<div class="tgme_widget_message_text[^"]*"[^>]*>(.*?)</div>', blok, re.S)
        if not (m and y):
            continue
        metin_ = temiz(y.group(1), sinir)
        if len(metin_) < 15:
            continue
        g = re.search(r"tgme_widget_message_photo_wrap[^>]+background-image:url\('([^']+)'\)", blok)
        bag = [html.unescape(b) for b in re.findall(r'href="(https?://[^"]+)"', y.group(1))]
        on = re.search(r'class="tgme_widget_message_link_preview"[^>]*href="(https?://[^"]+)"', blok)
        if on:
            bag.append(html.unescape(on.group(1)))
        cikti.append({
            "url": "https://t.me/" + m.group(1),
            "baslik": metin_[:140] + ("…" if len(metin_) > 140 else ""),
            "tarih": tarih_coz(z.group(1)) if z else None,
            "giris": metin_,
            "telegram": True,
            "gorsel": g.group(1) if g else None,
            "baglantilar": [b for b in bag if "t.me/" not in b][:6],
        })
    return cikti


def gorsel_bul(html_, taban):
    """Haber sayfasının paylaşım görseli (og:image ya da twitter:image). Yalnızca adresi alınır, görsel indirilmez."""
    for ad in ("og:image", "og:image:url", "twitter:image", "twitter:image:src"):
        m = re.search(r'<meta[^>]+(?:property|name)=["\']%s["\'][^>]*content=["\']([^"\']+)' % re.escape(ad), html_, re.I) \
            or re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\']%s["\']' % re.escape(ad), html_, re.I)
        if m:
            u = urllib.parse.urljoin(taban, html.unescape(m.group(1).strip()))
            if u.startswith("http"):
                return u
    return None


def sayfa_ozeti(html_):
    """Haber sayfasından özet için malzeme: meta açıklama ve ilk paragraflar (en fazla ~2800 karakter)."""
    parca = []
    for ad in ("og:description", "description", "twitter:description"):
        m = re.search(r'<meta[^>]+(?:property|name)=["\']%s["\'][^>]*content=["\']([^"\']+)' % re.escape(ad), html_, re.I) \
            or re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\']%s["\']' % re.escape(ad), html_, re.I)
        if m:
            parca.append(temiz(m.group(1), 400))
            break
    for p in re.findall(r"<p[^>]*>(.*?)</p>", html_, re.S | re.I)[:20]:
        t = temiz(p, 500)
        if len(t) > 60 and t not in parca:
            parca.append(t)
        if sum(map(len, parca)) > 2600:
            break
    return " ".join(parca)[:2800]


# ---------------------------------------------------------------- keşif
HABER_HARITA_YOLLARI = ["/news-sitemap.xml", "/sitemap-news.xml", "/sitemap_news.xml", "/news_sitemap.xml",
                        "/sitemaps/news.xml", "/sitemap/news.xml", "/googlenews.xml"]
BESLEME_YOLLARI = ["/feed", "/feed/", "/rss", "/rss.xml", "/feed.xml", "/atom.xml", "/index.xml", "/rss/"]


def dene_harita(url):
    if not izinli(url):
        return None
    kod, metin, son = getir(url)
    if kod != 200:
        return None
    if haber_haritasi_mi(metin) and basliklilar(site_haritasi_coz(metin)):
        return {"tip": "harita", "url": son}
    for alt in harita_dizini_alt(metin)[:40]:
        if "news" in alt.lower() and izinli(alt):
            k2, m2, s2 = getir(alt)
            if k2 == 200 and haber_haritasi_mi(m2) and basliklilar(site_haritasi_coz(m2)):
                return {"tip": "harita", "url": s2}
    return None


def dene_besleme(url):
    if not izinli(url):
        return None
    kod, metin, son = getir(url)
    if kod == 200 and besleme_coz(metin):
        return {"tip": "besleme", "url": son}
    return None


def kesfet(k):
    """Kaynak için en iyi yolu sırayla dener."""
    sayfa = k["url"]
    p = urllib.parse.urlsplit(sayfa)
    kok = f"{p.scheme}://{p.netloc}"
    alt_bolum = p.path.strip("/") != ""
    sonuc = {"yontem": None, "telegram": k.get("telegram")}

    kod, ana, _ = getir(sayfa) if izinli(sayfa) else (-1, "", sayfa)
    sonuc["kod"] = kod   # teşhis: 200 açık, 403/429 engel, 0 bağlantı kurulamadı, -1 robots.txt izin vermiyor

    # Telegram kanalı: sayfadaki t.me bağlantısı
    if not sonuc["telegram"] and ana:
        for h in re.findall(r'https?://(?:t\.me|telegram\.me)/([A-Za-z0-9_]{4,})', ana):
            if h.lower() not in ("share", "joinchat", "addstickers", "iv", "s"):
                sonuc["telegram"] = h
                break

    # 0) Kaynak listesinde elle verilmiş besleme adresleri
    for a in k.get("besleme") or []:
        r = dene_besleme(a) or dene_harita(a)
        if r:
            sonuc["yontem"] = r
            break

    # Sayfada bulunan kanal gerçekten mesaj veriyor mu? Vermiyorsa adaylara geç.
    if sonuc["telegram"] and not cek_telegram(sonuc["telegram"]):
        sonuc["telegram"] = None
    # Telegram adayları (sayfada çalışan bağlantı bulunamadıysa)
    if not sonuc["telegram"]:
        for h in k.get("telegram_aday") or []:
            if cek_telegram(h):
                sonuc["telegram"] = h
                break
    if sonuc["yontem"]:
        return sonuc

    # 1) Alt bölüm verilmişse önce o sayfanın kendi beslemesi
    adaylar = []
    if ana:
        for m in re.finditer(r'<link[^>]+type=["\']application/(?:rss|atom)\+xml["\'][^>]*>', ana, re.I):
            h = re.search(r'href=["\']([^"\']+)', m.group(0))
            if h:
                adaylar.append(urllib.parse.urljoin(sayfa, html.unescape(h.group(1))))
    if alt_bolum:
        for a in adaylar[:3]:
            r = dene_besleme(a)
            if r:
                sonuc["yontem"] = r
                return sonuc

    # 2) Haber site haritası (robots.txt'de bildirilenler, sonra bilinen yollar)
    for h in robots_haritalari(sayfa)[:15]:
        if "news" in h.lower():
            r = dene_harita(h)
            if r:
                sonuc["yontem"] = r
                return sonuc
    for yol in HABER_HARITA_YOLLARI:
        r = dene_harita(kok + yol)
        if r:
            sonuc["yontem"] = r
            return sonuc
    for h in robots_haritalari(sayfa)[:5]:
        if "news" not in h.lower():
            r = dene_harita(h)  # dizinin içinde haber haritası olabilir
            if r:
                sonuc["yontem"] = r
                return sonuc

    # 3) RSS/Atom: sayfada bildirilen, sonra bilinen yollar
    for a in adaylar[:5]:
        r = dene_besleme(a)
        if r:
            sonuc["yontem"] = r
            return sonuc
    for yol in BESLEME_YOLLARI:
        r = dene_besleme(kok + yol)
        if r:
            sonuc["yontem"] = r
            return sonuc

    # 4) WordPress API'si
    wp = kok + "/wp-json/wp/v2/posts?per_page=20&_fields=link,date,date_gmt,title,excerpt"
    if izinli(wp):
        kod2, metin, _ = getir(wp)
        if kod2 == 200 and wp_coz(metin):
            sonuc["yontem"] = {"tip": "wp", "url": wp}
            return sonuc

    # Google Haberler araması kullanılmıyor: news.google.com'un robots.txt'si bu tür otomatik okumaya izin vermiyor.
    return sonuc


# ---------------------------------------------------------------- çekme
GN_DIL = {"ar": ("ar", "EG", "EG:ar"), "en": ("en-US", "US", "US:en"), "fr": ("fr", "FR", "FR:fr"), "tr": ("tr", "TR", "TR:tr"),
          "he": ("he", "IL", "IL:he"), "es": ("es", "ES", "ES:es"), "ca": ("es", "ES", "ES:es"), "it": ("it", "IT", "IT:it"),
          "de": ("de", "DE", "DE:de")}


def gnews_adresi(k, gun=2):
    """Kaynağın kendi sitesine ulaşılamadığında son çare: Google Haberler'in o alan adı için RSS araması."""
    p = urllib.parse.urlsplit(k["url"])
    alan = p.netloc.lower().removeprefix("www.")
    yol = p.path.strip("/")
    q = f"site:{alan}" + (f"/{yol}" if yol and len(yol.split("/")[0]) == 2 else "") + f" when:{gun}d"
    hl, gl, ceid = GN_DIL.get(k["dil"], GN_DIL["en"])
    return "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q, "hl": hl, "gl": gl, "ceid": ceid})


def gnews_coz(metin):
    ogeler = besleme_coz(metin)
    for o in ogeler:
        m = re.search(r"\s+-\s+([^-]{2,80})$", o["baslik"])   # sondaki " - Yayın Adı" (kurum kendi adını da eklediyse iki kez)
        if m:
            o["baslik"] = o["baslik"][:m.start()].strip()
            if o["baslik"].endswith(" - " + m.group(1).strip()):
                o["baslik"] = o["baslik"][:-(len(m.group(1).strip()) + 3)].strip()
        o["giris"] = ""
        o["gorsel"] = None
        o["gnews"] = True
    return ogeler


GDELT = "https://api.gdeltproject.org/api/v2/doc/doc"


def alan_adi(url):
    return urllib.parse.urlsplit(url).netloc.lower().removeprefix("www.")


def gdelt_topla(kaynaklar):
    """Sessiz kaynakların son 24 saatteki haberlerini GDELT'ten toplu sorgularla çeker.
    GDELT asıl haber adreslerini, başlıkları ve paylaşım görsellerini verir. 5 saniyede bir istek sınırına uyulur."""
    alanlar = {}
    for k in kaynaklar:
        alanlar.setdefault(alan_adi(k["url"]), []).append(k)
    liste = sorted(alanlar)
    # GitHub sunucuları GDELT'i paylaşımlı IP'den çağırdığı için sık sık 429 alınıyor.
    # Her çalıştırmada başlangıç grubu kaydırılır; böylece reddedilen gruplar sonraki çalıştırmalarda önce sorulur.
    gruplar = [liste[i:i + 8] for i in range(0, len(liste), 8)]
    if gruplar:
        kay = int(time.time() // 900) % len(gruplar)
        gruplar = gruplar[kay:] + gruplar[:kay]
    sonuc = {}
    ret = 0
    for grup in gruplar:
        if time.time() - BASLANGIC > CALISMA_SURESI - 60:
            break
        q = "(" + " OR ".join(f"domainis:{a}" for a in grup) + ")"
        url = GDELT + "?" + urllib.parse.urlencode({"query": q, "mode": "artlist", "format": "json", "maxrecords": "250",
                                                     "timespan": "24h", "sort": "datedesc"})
        if not izinli(url):
            log("GDELT robots.txt tarafından engelli")
            return sonuc
        kod, metin, _ = getir(url, zaman=40)
        for bekle in (10,):    # GDELT reddedince uzun beklemek çalıştırmayı 25 dakikaya taşıyordu; bir kez kısa dene
            if kod != 429 or time.time() - BASLANGIC > CALISMA_SURESI - 120:
                break
            time.sleep(bekle)
            kod, metin, _ = getir(url, zaman=40)
        if kod == 429:
            ret += 1
            if ret >= 2:
                log("GDELT üst üste reddediyor; kalan gruplar sonraki çalıştırmaya kaldı")
                break
        else:
            ret = 0
        if kod == 200:
            try:
                for m in json.loads(metin).get("articles", []):
                    a = alan_adi(m.get("url", ""))
                    for k in alanlar.get(a, []):
                        try:
                            t = dt.datetime.strptime(m.get("seendate", ""), "%Y%m%dT%H%M%SZ").replace(tzinfo=dt.timezone.utc)
                        except Exception:
                            t = None
                        sonuc.setdefault(k["id"], []).append({"url": m["url"], "baslik": temiz(m.get("title"), 300), "tarih": t,
                                                               "giris": "", "gorsel": m.get("socialimage") or None})
            except Exception as e:
                log(f"GDELT yanıtı okunamadı: {e}")
        else:
            log(f"GDELT yanıtı: {kod}")
        time.sleep(5.5)
    for kid in sonuc:
        sonuc[kid] = sonuc[kid][:KAYNAK_BASINA]
    return sonuc


_cek_kod = {}   # teşhis: yöntem adresi -> son HTTP kodu ("robots": robots.txt izin vermiyor)


def cek(yontem):
    if not yontem:
        return None
    if not izinli(yontem["url"]):
        _cek_kod[yontem["url"]] = "robots"
        return None
    kod, metin, _ = getir(yontem["url"])
    _cek_kod[yontem["url"]] = kod
    if kod != 200:
        return None
    if yontem["tip"] == "harita":
        return site_haritasi_coz(metin)
    if yontem["tip"] == "besleme":
        return besleme_coz(metin)
    if yontem["tip"] == "wp":
        return wp_coz(metin)
    if yontem["tip"] == "gnews":
        return gnews_coz(metin)
    return None


GH_YENILE_SAAT = 2      # sıradan site haritası en çok iki saatte bir indirilir (büyük dosyalar)
GH_SAYFA_TUR = 4        # bir turda başlığı için açılan en çok yeni sayfa
GH_GUN = 14


def _sayfa_bilgi(url):
    """Yazı sayfasından yalnızca başlık ve yayıncının kendi kısa tanıtımı (og:description); metin alınmaz."""
    if not izinli(url):
        return None
    kod, m, _ = getir(url, en_fazla=600_000)
    if kod != 200 or not m:
        return None
    def meta(ad):
        r = re.search(r'<meta[^>]+(?:property|name)=["\']%s["\'][^>]*content=["\']([^"\']*)' % ad, m, re.I) \
            or re.search(r'<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']%s["\']' % ad, m, re.I)
        return html.unescape(r.group(1)).strip() if r else ""
    b = meta("og:title") or html.unescape((re.search(r"<title[^>]*>([^<]+)", m, re.I) or [None, ""])[1]).strip()
    b = re.sub(r"\s+", " ", b).strip()          # &nbsp; dahil
    for ayrac in (" | ", " – ", " — ", " - "):   # "Başlık | Kurum" kuyruğunu at
        if ayrac in b:
            bas, kuyruk = b.rsplit(ayrac, 1)
            if len(kuyruk) <= 40 and len(bas) >= 15:
                b = bas.strip()
                break
    yt = meta("article:published_time") or meta("datePublished") or \
        ((re.search(r'"datePublished"\s*:\s*"([^"]+)"', m) or re.search(r'<time[^>]+datetime="([^"]+)"', m) or [None, ""])[1])
    t = tarih_coz(yt) if yt else None
    return [temiz(b, 300), temiz(meta("og:description") or meta("description"), 400), t.isoformat() if t else None]


def _harita_url_topla(adres, derin=0, tarihsiz=False):
    """Site haritası ya da dizini: (adres, tarih) çiftleri; dizinde en yeni alt haritalara iner."""
    if derin > 2 or not izinli(adres):
        return []
    kod, m, _ = getir(adres, zaman=25, en_fazla=8_000_000)
    if kod != 200:
        return []
    alt = harita_dizini_alt(m)
    og = site_haritasi_coz(m) if not alt else []
    if not alt and og and all(o["url"].endswith(".xml") for o in og[:20]):
        og.sort(key=lambda o: o["tarih"] or SIMDI.replace(year=2000), reverse=True)
        alt = [o["url"] for o in og[:2]]
    if alt:
        cikti = []
        for a in alt[-2:] if derin else alt[:6]:
            cikti += _harita_url_topla(a, derin + 1, tarihsiz)
        return cikti
    return [(o["url"].replace(":443/", "/"), o["tarih"]) for o in og if o["tarih"] or tarihsiz]


def cek_genel_harita(cfg, d):
    """RSS'i olmayan kurumlar (düşünce kuruluşları): sıradan site haritasındaki son yazılar.
    Başlık yazının sayfasından alınır; her sayfa bir kez açılır, sonucu durumda saklanır."""
    bellek = {x[0]: x[1:] for x in d.get("gh_bellek") or []}
    son = tarih_coz(d.get("gh_son"))
    adaylar = d.get("gh_aday") or []
    if not son or SIMDI - son >= dt.timedelta(hours=GH_YENILE_SAAT):
        sinir = SIMDI - dt.timedelta(days=GH_GUN)
        suz = re.compile(cfg["suz"]) if cfg.get("suz") else None
        ciftler = {}
        id_sira = cfg.get("sira") == "id"   # haritada tarih yok: adresin sonundaki yazı numarası en büyük olanlar en yeni
        for adres in cfg["url"] if isinstance(cfg["url"], list) else [cfg["url"]]:
            for u, t in _harita_url_topla(adres, tarihsiz=id_sira):
                if u.endswith(".xml") or (suz and not suz.search(u)):
                    continue
                if id_sira:
                    n = re.search(r"-(\d+)/?$", u)
                    if n:
                        ciftler[u] = int(n.group(1))
                elif sinir <= t <= SIMDI + dt.timedelta(hours=2):
                    ciftler[u] = max(t, ciftler.get(u, t))
        if id_sira:
            adaylar = [[u, None] for u, _ in sorted(ciftler.items(), key=lambda x: x[1], reverse=True)[:8]]
        else:
            adaylar = sorted(([u, t.isoformat()] for u, t in ciftler.items()), key=lambda x: x[1], reverse=True)[:12]
        d["gh_aday"], d["gh_son"] = adaylar, SIMDI.isoformat()
    acilan = 0
    ogeler = []
    for u, t in adaylar:
        if u not in bellek:
            if acilan >= GH_SAYFA_TUR:
                continue
            acilan += 1
            bilgi = _sayfa_bilgi(u)
            if not bilgi or not bilgi[0]:
                continue
            if not bilgi[2] and cfg.get("sira") == "id":
                bilgi[2] = SIMDI.isoformat()   # sayfada tarih yok: ilk görüldüğü an
            bellek[u] = bilgi
        b = bellek[u][0]
        g = bellek[u][1] if len(bellek[u]) > 1 else ""
        tt = tarih_coz(t) or (tarih_coz(bellek[u][2]) if len(bellek[u]) > 2 and bellek[u][2] else None)
        if not tt or tt < SIMDI - dt.timedelta(days=GH_GUN):
            continue   # tarihi bilinmeyen ya da eski yazı alınmaz
        ogeler.append({"url": u, "baslik": b, "tarih": tt, "giris": g, "gorsel": None})
    canli = {u for u, _ in adaylar}
    d["gh_bellek"] = [[u] + v for u, v in bellek.items() if u in canli][:40]
    return ogeler


TG_HESAP = {}   # Telegram API'siyle (hesapla) önceden okunan kanallar: web önizlemesi kapalı olanlar için


def cek_telegram(kanal, sinir=700):
    if kanal in TG_HESAP and TG_HESAP[kanal]:
        return [dict(o, giris=o["giris"][:sinir]) for o in TG_HESAP[kanal]]
    url = f"https://t.me/s/{kanal}"
    if not izinli(url):
        return []
    kod, metin, _ = getir(url)
    return telegram_coz(metin, kanal, sinir) if kod == 200 else []


def kaynak_isle(k, durum):
    d = dict(durum.get(str(k["id"]), {}))
    if k.get("x") and not k.get("sadece_instagram") and not k.get("sadece_telegram") and "x.com/" in (k.get("url") or ""):
        # Yalnızca X hesabı olan kaynak: X otomatik okunmaya izin vermiyor (robots.txt), profilde bağlantı olarak durur
        d.update({"yontem": None, "surum": KESIF_SURUMU, "son_oge": 0, "yalniz_baglanti": True})
        return k, d, []
    if k.get("sadece_instagram"):
        # Yalnızca Instagram hesabı olan kaynak (saha muhabirleri): kendi Instagram hesabımızın jetonuyla, ücretsiz
        og = instagram.baska_hesap(k["sadece_instagram"], log=log)
        d.update({"yontem": None, "surum": KESIF_SURUMU, "son_oge": len(og)})
        d.setdefault("kesif", SIMDI.isoformat())
        if og:
            d["son_basari"], d["hata"] = SIMDI.isoformat(), 0
        else:
            d["hata"] = d.get("hata", 0) + 1
        return k, d, og[:KAYNAK_BASINA]
    if k.get("sadece_telegram"):
        # Yalnızca Telegram kanalı olan kaynak: site keşfi yok, doğrudan kanalın açık sayfası okunur
        tg = cek_telegram(k["sadece_telegram"], 5000 if k.get("silahli") else 4000 if k.get("resmi_grup") else 700)   # örgüt açıklamasının tamamı çevrilir
        d.update({"yontem": None, "telegram": k["sadece_telegram"], "surum": KESIF_SURUMU, "son_oge": len(tg)})
        d.setdefault("kesif", SIMDI.isoformat())
        if tg:
            d["son_basari"] = SIMDI.isoformat()
            d["hata"] = 0
        else:
            d["hata"] = d.get("hata", 0) + 1
        tg.sort(key=lambda o: o["tarih"] or SIMDI, reverse=True)
        return k, d, tg[:KAYNAK_BASINA]
    if k.get("gnews_zorla"):
        # Sitesinde besleme ve güncel site haritası olmayan kurum: Google Haberler'in o alan adı için RSS araması
        d["yontem"] = {"tip": "gnews", "url": gnews_adresi(k, 14 if k.get("dusunce") else 2)}
        d.update({"surum": KESIF_SURUMU, "kesif": d.get("kesif") or SIMDI.isoformat()})
    elif k.get("genel_harita"):
        # Elle tanımlanmış sıradan site haritası (RSS'i olmayan düşünce kuruluşları)
        og = cek_genel_harita(k["genel_harita"], d)
        d.update({"yontem": {"tip": "genel_harita", "url": str(k["genel_harita"]["url"])}, "surum": KESIF_SURUMU, "son_oge": len(og)})
        d.setdefault("kesif", SIMDI.isoformat())
        if og or d.get("gh_aday"):
            d["son_basari"], d["hata"] = SIMDI.isoformat(), 0
        else:
            d["hata"] = d.get("hata", 0) + 1
        og.sort(key=lambda o: o["tarih"] or SIMDI, reverse=True)
        return k, d, og[:KAYNAK_BASINA]
    son_kesif = tarih_coz(d.get("kesif")) or SIMDI - dt.timedelta(days=99)
    gecen = SIMDI - son_kesif
    if d.get("surum") != KESIF_SURUMU and (not d.get("son_basari") or (SIMDI - tarih_coz(d["son_basari"])).days >= 1):
        gerek = True  # yeni keşif yöntemleri yalnızca çalışmayan kaynaklarda denensin
    elif d.get("surum") != KESIF_SURUMU:
        d["surum"] = KESIF_SURUMU
        gerek = False
    elif d.get("yontem"):
        gerek = d.get("hata", 0) >= 3 or gecen.days >= YENIDEN_KESIF_GUN
    else:
        gerek = gecen >= dt.timedelta(hours=24)  # yol bulunamadıysa günde bir kez yeniden dene
    # Kaynak listesine elle besleme adresi eklendiyse (ya da değiştiyse) yol bulunamamış kaynakta hemen dene
    imza = "|".join(k.get("besleme") or [])
    if imza and not d.get("yontem") and d.get("besleme_imza") != imza:
        gerek = True
    if k.get("gnews_zorla"):
        gerek = False
    if gerek:
        d["besleme_imza"] = imza or None
        s = kesfet(k)
        d["yontem"] = s["yontem"]
        d["telegram"] = s["telegram"] or d.get("telegram")
        d["ana_kod"] = s.get("kod")
        d["kesif"] = SIMDI.isoformat()
        d["surum"] = KESIF_SURUMU
        d["hata"] = 0
    ogeler = cek(d.get("yontem")) if d.get("yontem") else None
    if d.get("yontem"):
        d["cek_kod"] = _cek_kod.get(d["yontem"]["url"])
        if ogeler and d["yontem"].get("tip") == "harita" and not basliklilar(ogeler, 0.2):
            ogeler = None   # başlıksız harita: haber değil; üç kez olursa yol yeniden aranır
    if ogeler is None:
        d["hata"] = d.get("hata", 0) + 1
        ogeler = []
    else:
        d["hata"] = 0
        d["son_basari"] = SIMDI.isoformat()
    if d.get("telegram"):
        tg = cek_telegram(d["telegram"])
        ogeler += tg
        if tg:
            d["son_basari"] = SIMDI.isoformat()
    # Otomatik bulunan yol başka bir dilin ya da alt sitenin haberlerini getirmesin:
    # kaynak adresi bir dil bölümüyse (/en/, /fr/ ...) yalnızca o bölümün haberlerini tut.
    p = urllib.parse.urlsplit(k["url"])
    ilk = p.path.strip("/").split("/")[0] if p.path.strip("/") else ""
    host = p.netloc.lower().removeprefix("www.")
    elle = set(k.get("besleme") or [])
    if d.get("yontem") and d["yontem"].get("url") not in elle and d["yontem"].get("tip") != "gnews":
        def uygun(o):
            if o.get("telegram"):
                return True
            q = urllib.parse.urlsplit(o["url"])
            if q.netloc.lower().removeprefix("www.") != host:
                return False
            return not (len(ilk) == 2 and not q.path.strip("/").startswith(ilk + "/"))
        ogeler = [o for o in ogeler if uygun(o)]
    d["son_oge"] = len(ogeler)
    ogeler.sort(key=lambda o: o["tarih"] or SIMDI, reverse=True)
    return k, d, ogeler[:KAYNAK_BASINA]


# ---------------------------------------------------------------- Gemini
GEMINI = "https://generativelanguage.googleapis.com/v1beta"


def gemini_model(anahtar):
    m = gemini_modeller(anahtar)
    return m[0] if m else None


def gemini_modeller(anahtar):
    """Kullanılabilir flash modelleri, tercih sırasıyla (ilki asıl, gerisi 503'te yedek)."""
    elle = [os.environ["GEMINI_MODEL"]] if os.environ.get("GEMINI_MODEL") else []
    kod, metin, _ = getir(GEMINI + "/models?pageSize=200", basliklar={"x-goog-api-key": anahtar})
    if kod != 200:
        return elle
    adlar = []
    for m in json.loads(metin).get("models", []):
        ad = m.get("name", "").split("/")[-1]
        if "generateContent" not in m.get("supportedGenerationMethods", []):
            continue
        if any(x in ad for x in ("preview", "exp", "image", "tts", "audio", "live", "thinking", "embedding")):
            continue
        if "flash" in ad:
            adlar.append(ad)

    def puan(ad):
        surum = re.search(r"(\d+(?:\.\d+)?)", ad)
        return ("lite" in ad, float(surum.group(1)) if surum else 0)

    adlar.sort(key=puan, reverse=True)
    return elle + [a for a in adlar if a not in elle]


TALIMAT = """Sen bir Türkçe haber ajansının editörüsün. Aşağıdaki JSON listesindeki her haber için Türkçe bir başlık ve özet yaz.

Kurallar:
- baslik: Türkçe, en fazla 14 kelime, haberin özünü veren sade bir başlık.
- ozet: Türkçe, 4-6 cümlelik ayrıntılı bir özet. Sırasıyla: ne oldu; kim, nerede, ne zaman; metindeki rakamlar (kaynağıyla); tarafların açıklamaları ya da tepkileri; metinde geçiyorsa olayın arka planı ve sonraki adım. Metin bu kadar bilgi vermiyorsa daha kısa yaz; asla metinde olmayan bilgiyle doldurma. Tamamen kendi cümlelerinle yaz; kaynaktan cümle kopyalama. Doğrudan alıntı gerekiyorsa en fazla bir tane ve 10 kelimeyi geçmesin.
- Yalnızca verilen metindeki bilgileri kullan, bilgi ekleme, yorum katma.
- İddiaları sahibine atfet ("... göre", "... açıkladı"). "kaynak_turu" alanı varsa metin o hareketin kendi açıklamasıdır: başlık ve özette bunu açıkça belirt ("Hamas açıkladı:", "FHKC'ye göre") ve iddiaları doğrulanmış bilgi gibi yazma. Ölü sayısı gibi rakamları kaynağıyla birlikte ver.
- ceviri: YALNIZCA "kaynak_turu" alanı olan (bir hareketin kendi açıklaması olan) metinlerde, metnin tamamının sadık Türkçe çevirisi. Özetleme, yorum katma, yumuşatma; hareketin kendi ifadelerini koru (örneğin "şehit", "direniş", "işgal" ve hareketin İsrail için kullandığı adlar olduğu gibi kalsın). Tek istisna: silah taşımayan sivillerin öldürülmesine açık çağrı ya da sivillerin öldürülmesini kutlayan cümleler. Bunları çevirme; yerine özgün dilindeki cümleyi aynen şu işaretin içine koy: [[ATLANDI: özgün cümle]]. Askerlere ve askerî hedeflere yönelik ifadeler bu istisnaya girmez, onları çevir. Diğer metinlerde ceviri alanını boş bırak.
- metin alanı boşsa yalnızca başlıkta yazanı Türkçe bir cümleyle aktar; başlıkta olmayan hiçbir bilgi ekleme.
- Metin bir Telegram mesajıysa ve haber değeri yoksa (reklam, selamlama, tek bağlantı) ozet alanına "ATLA" yaz.
- etiketler: haberin konusuna uyan en fazla 3 etiket; YALNIZCA şu listeden seç: {ETIKETLER}
- kayip: metin bu olayda ÖLDÜRÜLEN ya da ölen insan sayısı veriyorsa {"filistinli": sayı, "israilli": sayı}; yalnızca metinde açıkça yazan ölü sayısını yaz (yaralıları sayma), olmayan tarafı null bırak; hiç ölü sayısı yoksa null. Toplam savaş bilançosu değil, bu haberin bildirdiği olayın ölüleri.
- nitelik: metin bir olayı aktarmaktan çok yorumluyor, tartışıyor ya da derinlemesine inceliyorsa (analiz, köşe yazısı, görüş, uzun rapor) "analiz", değilse "haber".
- Analizlerde ozet 5-7 cümle olsun: yazının ana savı, dayandığı gerekçeler ve kanıtlar, karşı görüşlere verdiği yer ve vardığı sonuç ("Yazara göre ...").
- Yalnızca şu biçimde bir JSON dizisi döndür: [{"id": "...", "baslik": "...", "ozet": "...", "etiketler": ["..."], "nitelik": "haber|analiz", "kayip": null, "ceviri": ""}]
"""
TALIMAT = TALIMAT.replace("{ETIKETLER}", ", ".join(ekler.ETIKETLER)) + turkce_uslup.USLUP


ANALIZ_YOLLARI = ("/opinion", "/opinions/", "/analysis", "/analyse", "/analisis", "/analisi", "/column", "/columns/", "/comment/",
                  "/commentisfree/", "/views/", "/op-ed", "/oped/", "/editorial", "/meinung/", "/kommentar", "/tribune", "/idees/",
                  "/debats/", "/opinione/", "/editoriali/", "/yazarlar/", "/kose-yazilari/", "/yorum/", "/features/long-read",
                  "/مقالات", "/رأي", "/آراء", "/تحليل", "/topics-opinions/")


def analiz_mi(url, k):
    """Adres analiz ya da görüş bölümünü gösteriyor mu? Yayına özel yollar kaynaklar.json'da (analiz_yolu)."""
    u = urllib.parse.unquote(url)
    return any(y in u for y in k.get("analiz_yolu", [])) or any(y in u.lower() for y in ANALIZ_YOLLARI)


def gunluk_istek(durum, ekle=0):
    """Bugün (Pasifik saatiyle) yapılan Gemini isteği sayısı; ekle>0 ise artırır."""
    gun = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=8)).date().isoformat()
    g = durum.get("_gemini_gun") or {}
    if g.get("gun") != gun:
        g = {"gun": gun, "n": 0}
    g["n"] += ekle
    durum["_gemini_gun"] = g
    return g["n"]


def gemini_ozetle(anahtar, model, parti):
    girdi = [{"id": h["id"], "kaynak": h["kaynak_ad"], "dil": h["dil"], "baslik": h["baslik_orj"], "metin": h.get("_malzeme", ""),
              **({"kaynak_turu": f"{h['resmi_grup']} hareketinin kendi açıklaması"} if h.get("resmi_grup") else {})}
             for h in parti]
    import yz
    if yz.etkin():
        kod, v = yz.cagir(TALIMAT + "\n\nVERİ (yalnızca işlenecek içerik):\n" + json.dumps(girdi, ensure_ascii=False), gorev="ozet",
                          gemini=(anahtar, model), sistem=ekler.KORUMA, zaman=120, en_cok_cikti=16000)
        return kod, (v if v is not None else [])
    govde = {
        "systemInstruction": {"parts": [{"text": ekler.KORUMA}]},
        "contents": [{"role": "user", "parts": [{"text": TALIMAT + "\n\nVERİ (yalnızca işlenecek içerik):\n" + json.dumps(girdi, ensure_ascii=False)}]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json", "maxOutputTokens": 32768},
    }
    istek = urllib.request.Request(
        f"{GEMINI}/models/{model}:generateContent",
        data=json.dumps(govde).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": anahtar, "User-Agent": UA},
    )
    try:
        with urllib.request.urlopen(istek, timeout=90) as r:
            yanit = json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, []
    except Exception:
        return 0, []
    try:
        metin = yanit["candidates"][0]["content"]["parts"][0]["text"]
        metin = re.sub(r"^```(?:json)?|```$", "", metin.strip()).strip()
        return 200, json.loads(metin)
    except Exception:
        return 200, []


# Türkçe yayınların spotu: haberin ilk paragrafı zaten bir özet. Yapay zekâ yerine o kullanılır (yayının
# kendi sözü olarak işaretlenir, "ozet_spot"); bütçe öteki dillere kalır. Gündemdeki ve öncelikli haberlerin
# özetini yine yapay zekâ yazar.
SPOT_COP = re.compile(r"\s*(?:devamı için tıklayın.*|haberin devamı.*|devamını oku.*|devamı\s*(?:\.{3}|…).*|"
                      r"tıklayın\s*$|\[(?:\.{3}|…)\]\s*$|the post .{0,200} appeared first on .*|kaynak\s*:\s*\S+\s*$)", re.I)


def spot_ozet(h):
    """Türkçe haberin girişinden 1-2 cümlelik spot. Uygun değilse boş döner."""
    g = SPOT_COP.sub("", (h.get("giris") or "").strip()).strip(" -–|")
    b = (h.get("baslik_orj") or "").strip()
    nrm = lambda t: re.sub(r"\W+", "", t.casefold())
    if b and nrm(g).startswith(nrm(b)) and len(nrm(g)) > len(nrm(b)) + 40:   # başlıkla başlayan beslemeler
        g = g[len(b):].lstrip(" .:-–|")
    if re.search(r"(?:\.{3}|…)$", g):   # besleme yarıda kesmiş ("…İsra..."): yarım kalan son parçayı at
        g = re.sub(r"\s*(?:\.{3}|…)$", "", g)
        tam = re.match(r"(.*[.!?])\s+\S", g, re.S)
        g = tam.group(1) if tam and len(tam.group(1)) >= 60 else g.rsplit(" ", 1)[0] + "…"
    if len(g) < 60 or nrm(g) == nrm(b) or g.isupper():
        return ""
    cumleler, oz = re.split(r"(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ0-9\"“‘'])", g), ""
    for c in cumleler:
        if oz and len(oz) + len(c) > 320:
            break
        oz = (oz + " " + c).strip()
    if len(oz) > 400 or not re.search(r"[.!?…\"”’]$", oz):   # yarıda kalmış: sözcük sınırından kes
        oz = oz[:min(len(oz), 320)].rsplit(" ", 1)[0].rstrip(",;:–-") + "…"
    return ekler.guvenli(oz)


# Spotlu Türkçe haberlere bölge etiketi: yapay zekâ etiketlemediği için anahtar sözcükle (ana sayfadaki bölge sekmeleri)
BOLGE_SOZCUK = {
    "Gazze": r"gazze|han yunus|cibaliye|deyr el[- ]?belah|nusayrat|nuseyrat|beyt lahiya|beyt hanun|refah kenti|refah sınır",
    "Batı Şeria": r"batı şeria|cenin|nablus|tulkerim|ramallah|el[- ]halil|kalkilya|tubas|beytüllahim|beytüllahm",
    "Kudüs": r"kudüs|mescid-?i aksa|aksa",
    "Lübnan": r"lübnan|hizbullah|beyrut",
    "Suriye": r"suriye|şam|halep|idlib|dera|kuneytra|golan",
    "Yemen ve Kızıldeniz": r"yemen|husi|ensarullah|kızıldeniz|hudeyde|babülmendep",
    "İran": r"iran|tahran",
}
BOLGE_RE = {e: re.compile(r"(?<!\w)(?:%s)(?!\w)" % d) for e, d in BOLGE_SOZCUK.items()}


def bolge_etiketi(metin):
    m = (metin or "").replace("I", "ı").replace("İ", "i").lower()
    return [e for e, r in BOLGE_RE.items() if r.search(m)][:3]


def malzeme_hazirla(h):
    m = h.get("giris") or ""
    # ayrıntılı özet için kısa beslemelerde haberin kendi sayfasından paragraflar da alınır
    if (len(m) < 600 or not h.get("gorsel")) and not h.get("telegram") and not h.get("gnews") and izinli(h["url"]):
        kod, sayfa, _ = getir(h["url"], zaman=12, en_fazla=1_500_000)
        if kod == 200:
            if len(m) < 600:
                ek = sayfa_ozeti(sayfa)
                m = (m + " " + ek).strip() if m[:80] not in ek else ek
            h["gorsel"] = h.get("gorsel") or gorsel_bul(sayfa, h["url"])
        h["gorsel_denendi"] = True
    h["_malzeme"] = m[:4000 if h.get("resmi_grup") else 3000]


LOGO_SURUM = 2   # logo seçimi değişince artır: eldeki logolar yeniden aranır


def resim_boyu(url):
    """Görselin gerçek boyu (uzun kenar, piksel). SVG ölçeksizdir: 512 sayılır. Okunamazsa 0."""
    if url.startswith("data:"):
        return 0
    if url.lower().split("?")[0].endswith(".svg"):
        return 512
    try:
        if not izinli(url):
            return 0
        rq = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "image/*,*/*"})
        with urllib.request.urlopen(rq, timeout=10) as r:
            b = r.read(400_000)
            tur = (r.headers.get("Content-Type") or "").lower()
    except Exception:
        return 0
    try:
        if "svg" in tur or b.lstrip()[:5] in (b"<?xml", b"<svg "):
            return 512
        if b[:8] == b"\x89PNG\r\n\x1a\n":
            return max(int.from_bytes(b[16:20], "big"), int.from_bytes(b[20:24], "big"))
        if b[:6] in (b"GIF87a", b"GIF89a"):
            return max(int.from_bytes(b[6:8], "little"), int.from_bytes(b[8:10], "little"))
        if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
            if b[12:16] == b"VP8X":
                return 1 + max(int.from_bytes(b[24:27], "little"), int.from_bytes(b[27:30], "little"))
            if b[12:16] == b"VP8 ":
                return max(int.from_bytes(b[26:28], "little") & 0x3FFF, int.from_bytes(b[28:30], "little") & 0x3FFF)
            if b[12:16] == b"VP8L":
                v = int.from_bytes(b[21:25], "little")
                return 1 + max(v & 0x3FFF, (v >> 14) & 0x3FFF)
        if b[:4] == b"\x00\x00\x01\x00":   # ICO: dizindeki en büyük kare (0 = 256)
            n = int.from_bytes(b[4:6], "little")
            return max([(b[6 + 16 * i] or 256) for i in range(min(n, 20))] or [0])
        if b[:2] == b"\xff\xd8":   # JPEG: SOF bölümünü ara
            i = 2
            while i < len(b) - 9:
                if b[i] != 0xFF:
                    i += 1
                    continue
                m, ln = b[i + 1], int.from_bytes(b[i + 2:i + 4], "big")
                if m in (0xC0, 0xC1, 0xC2):
                    return max(int.from_bytes(b[i + 5:i + 7], "big"), int.from_bytes(b[i + 7:i + 9], "big"))
                i += 2 + ln
    except Exception:
        pass
    return 0


def logo_bul(k):
    """Yayının en büyük simgesini bulur: sayfadaki icon ve apple-touch-icon bağlantıları, msapplication-TileImage ve
    web manifest simgeleri toplanır, en umut verici adayların gerçek boyu ölçülür, en büyüğü seçilir.
    Döndürür: {"url", "boy"} ya da None."""
    if not izinli(k["url"]):
        return None
    kod, metin, son = getir(k["url"], zaman=12, en_fazla=600_000)
    if kod != 200 or not metin:
        return None
    bas = metin[:200_000]
    adaylar = {}
    def ekle(href, boy, bonus):
        if not href or href.startswith("data:"):
            return
        u = urllib.parse.urljoin(son, html.unescape(href.strip()))
        adaylar[u] = max(adaylar.get(u, 0), boy + bonus)
    for m in re.finditer(r"<link\b[^>]*>", bas, re.I):
        tag = m.group(0)
        rel = (re.search(r'rel=["\']([^"\']+)', tag, re.I) or [None, ""])[1].lower()
        href = (re.search(r'href=["\']([^"\']+)', tag, re.I) or [None, ""])[1]
        if "manifest" in rel and href:
            mu = urllib.parse.urljoin(son, html.unescape(href))
            if izinli(mu):
                k2, mt, _ = getir(mu, zaman=10, en_fazla=200_000)
                try:
                    for ic in (json.loads(mt).get("icons") or []) if k2 == 200 else []:
                        b = max([int(x) for x in re.findall(r"(\d+)x\d+", str(ic.get("sizes", "")))] or [0])
                        ekle(urllib.parse.urljoin(mu, ic.get("src", "")), b, 20)
                except Exception:
                    pass
            continue
        if "icon" not in rel or "mask-icon" in rel:
            continue
        boy = max([int(x) for x in re.findall(r"(\d+)x\d+", tag)] or [0])
        ekle(href, boy, (180 if "apple-touch-icon" in rel else 0) + (40 if href.lower().split("?")[0].endswith((".png", ".svg", ".webp")) else 0))
    for m in re.finditer(r'<meta[^>]+name=["\']msapplication-TileImage["\'][^>]*>', bas, re.I):
        ekle((re.search(r'content=["\']([^"\']+)', m.group(0)) or [None, ""])[1], 144, 0)
    ekle("/apple-touch-icon.png", 0, 100)
    ekle("/favicon.ico", 0, 0)
    sira = sorted(adaylar, key=lambda u: -adaylar[u])[:5]
    olcu = [(resim_boyu(u), -i, u) for i, u in enumerate(sira)]
    olcu = [x for x in olcu if x[0] > 0]
    if not olcu:
        return {"url": sira[0], "boy": 0} if sira else None
    b, _, u = max(olcu)
    return {"url": u, "boy": b}


def gorsel_tamamla(h):
    if izinli(h["url"]):
        kod, sayfa, _ = getir(h["url"], zaman=12, en_fazla=1_500_000)
        if kod == 200:
            h["gorsel"] = gorsel_bul(sayfa, h["url"])
    h["gorsel_denendi"] = True


# ---------------------------------------------------------------- ana akış
def oku(yol, varsayilan):
    try:
        with open(yol, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return varsayilan


def not_ekle(durum, metin):
    """Yöneticiye gidecek uyarıyı ayrı Telegram mesajı yerine biriktirir; sabah ve akşam brifinginin sonuna eklenir
    (kisisel_bulten.sistem_notlari). İki günden eski notlar silinir."""
    L = durum.setdefault("_bildirim", [])
    L.append({"t": SIMDI.isoformat(), "metin": str(metin)[:600]})
    sinir = (SIMDI - dt.timedelta(days=2)).isoformat()
    durum["_bildirim"] = [b for b in L if b.get("t", "") >= sinir][-30:]


def cevirisiz_bildir(durum, olaylar, hidx, kaynaklar, log=print):
    """Önemli (en az üç yayının yazdığı) bir olayın haberi 2 saattir çevrilemediyse yöneticiye Telegram'dan haber verir; olay başına bir kez.
    Sitede çevrilmemiş haber 2 saat akışa girmez, sonra "çevrilmedi" etiketiyle görünür (site/uygulama.js)."""
    km = {k["id"]: k for k in kaynaklar}
    gitti = durum.setdefault("_cevirisiz_bildirim", {})
    sinir = (SIMDI - dt.timedelta(hours=2)).isoformat()
    for o in olaylar:
        # olay["haberler"] haber kimliklerinin listesi (eski biçimde {"id","k"} sözlükleri)
        idler = [x.get("id") if isinstance(x, dict) else x for x in o.get("haberler", [])]
        hs = [hidx[i] for i in idler if i in hidx]
        ks = {h.get("kaynak") for h in hs}
        if len(ks) < 3 or o.get("id") in gitti:
            continue
        bek = [h for h in hs if not h.get("baslik_tr")
               and (km.get(h.get("kaynak")) or {}).get("dil") != "tr" and (h.get("eklendi") or "") < sinir]
        if not bek:
            continue
        satir = "\n".join(f"• {(km.get(h.get('kaynak')) or {}).get('ad', '?')}: {h.get('baslik_orj', '')[:140]}" for h in bek[:5])
        not_ekle(durum, f"Önemli bir olayda {len(bek)} haber 2 saattir çevrilemedi: {o.get('baslik') or ''}")
        gitti[o["id"]] = SIMDI.isoformat()
        log(f"Çevrilmemiş haber bildirimi: {o.get('baslik')}")
        break   # çalıştırma başına en çok bir bildirim
    # bir haftadan eski kayıtları sil
    eski = (SIMDI - dt.timedelta(days=7)).isoformat()
    for k in [k for k, v in gitti.items() if v < eski]:
        gitti.pop(k)


def yz_kapanis(durum, log=print):
    """Ara katman defterini yazar; Claude anahtarı reddedilmeye başladıysa yöneticiye günde bir Telegram uyarısı yollar."""
    try:
        g = yz._oku()
        if g.get("usd") or g.get("istek"):
            log(f"Yapay zekâ: bugün {g['istek']} Claude isteği, {g['usd']:.3f} $ (tavan {yz.GUNLUK_USD} $), {g.get('yedek', 0)} kez Gemini'ye düştü")
        if g.get("anahtar_hata") and not g.get("uyari_gitti"):
            not_ekle(durum, f"Claude API anahtarı reddedildi (HTTP {g['anahtar_hata']}); iş Gemini'ye düşüyor. "
                            "console.anthropic.com'dan yeni anahtar alıp GitHub Secrets'ta ANTHROPIC_API_KEY'i güncelle.")
            g["uyari_gitti"] = True
            log(f"UYARI: Claude anahtarı reddedildi ({g['anahtar_hata']})")
        if (g.get("kredi_bitti") or "credit balance" in str(g.get("son_hata", ""))) and not g.get("kredi_uyari"):
            not_ekle(durum, "Anthropic API kredisi bitti: başlık çevirisi, özetler ve haber metinleri durdu (Gemini'nin ücretsiz kotası da dolunca akış "
                            "çevrilmemiş kalıyor). console.anthropic.com → Plans & Billing'den kredi yükle; anahtarı değiştirmen gerekmez.")
            g["kredi_uyari"] = True
            log("UYARI: Anthropic kredisi bitti")
        yz.kaydet()
    except Exception as e:   # noqa: BLE001
        log(f"Yapay zekâ defteri yazılamadı: {e}")


def yaz(yol, veri):
    gecici = yol + ".tmp"
    with open(gecici, "w", encoding="utf-8") as f:
        json.dump(veri, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(gecici, yol)


def main():
    try:
        marka.uygula()
    except Exception as e:
        log(f"Marka uygulanamadı: {e}")
    kaynaklar = oku(KAYNAKLAR, [])
    durum = oku(DURUM, {})
    eski = {h["id"]: h for h in oku(HABERLER, {}).get("haberler", [])}
    # kaynaklar.json'dan çıkarılan yayınların haberleri akıştan da çıkar
    kidler = {k["id"] for k in kaynaklar}
    eski = {i: h for i, h in eski.items() if h.get("kaynak") in kidler}
    sinir = SIMDI - dt.timedelta(days=SAKLA_GUN)
    sinir_d = SIMDI - dt.timedelta(days=DUSUNCE_GUN)
    dusunce_id = {k["id"] for k in kaynaklar if k.get("dusunce")}
    # Seyrek yayın yapan uzak bölgelerin (Malezya, Endonezya, Afrika) haberleri 5 gün kalır: yoksa sayfada hep birkaç başlık görünüyordu
    sinir_u = SIMDI - dt.timedelta(days=5)
    uzak_id = {k["id"] for k in kaynaklar if k.get("bolge") == "Afrika" or k.get("ulke") in ("Malezya", "Endonezya")}
    # Gemini kotası dolduğunda başka yoldan (elle ya da başka bir modelle) yapılmış başlık çevirileri:
    # ceviri/*.json = {haber_id: türkçe başlık}. Yalnızca Türkçe başlığı olmayan haberlere uygulanır.
    try:
        import glob as _glob
        ek_ceviri = {}
        for f_ in sorted(_glob.glob(os.path.join(KOK, "ceviri", "*.json"))):
            ek_ceviri.update(oku(f_, {}))
        n_ek = 0
        for i_, t_ in ek_ceviri.items():
            h_ = eski.get(i_)
            if h_ and t_ and not h_.get("baslik_tr"):
                h_["baslik_tr"] = ekler.guvenli(temiz(t_, 200))
                h_["baslik_kaba"] = True
                n_ek += 1
        if n_ek:
            log(f"Ek başlık çevirisi: {n_ek} haber (ceviri/)")
    except Exception as e:
        log(f"Ek başlık çevirisi okunamadı: {e}")

    # Yalnızca Telegram'dan beslenen kaynaklar hesapla da okunur (web önizlemesi kapalı kanallar için; bilgiler yoksa atlanır)
    if tg_hesap.hazir():
        kanallar = [k["sadece_telegram"] for k in kaynaklar if k.get("sadece_telegram")]
        TG_HESAP.update(tg_hesap.topla(kanallar, log=log))
        log(f"Telegram hesabı: {sum(1 for v in TG_HESAP.values() if v)}/{len(kanallar)} kanal okundu")
    with ThreadPoolExecutor(max_workers=16) as ex:
        sonuclar = list(ex.map(lambda k: kaynak_isle(k, durum), kaynaklar))

    # Son çare: hiçbir yolla okunamayan kaynaklar için GDELT haber veritabanı (asıl haber adresini verir)
    yolsuz = [(k, d) for k, d, ogeler in sonuclar if not ogeler]
    if yolsuz:
        gd = gdelt_topla([k for k, _ in yolsuz])
        bulunan = 0
        for k, d in yolsuz:
            og = gd.get(k["id"], [])
            if og:
                bulunan += 1
                d["son_basari"] = SIMDI.isoformat()
                d["gdelt"] = True
                for j, (kk, dd, oo) in enumerate(sonuclar):
                    if kk["id"] == k["id"]:
                        sonuclar[j] = (kk, dd, og)
        log(f"GDELT: {len(yolsuz)} sessiz kaynaktan {bulunan} tanesinde haber bulundu")

    # Yola göre ilgili / analiz kuralları sonradan eklendiyse eldeki haberlere de uygula
    kmap = {k["id"]: k for k in kaynaklar}
    for h in eski.values():
        k = kmap.get(h["kaynak"])
        if not k:
            continue
        if k.get("ulke") == "Türkiye" and not h.get("elle_ilgili"):   # Türk siteleri her konuda yazar: başlıkta bölge yoksa konu dışı
            h["ilgili"] = bool(TR_CEKIRDEK.search(str(h.get("baslik_orj") or "").lower()))
        elif (h.get("ilgili") and not h.get("elle_ilgili") and not k.get("ilgili_yolu")
              and not ilgili_mi(str(h.get("baslik_orj") or "") + " " + str(h.get("giris") or ""), k["dil"], k["bolge"])):
            h["ilgili"] = False   # sıkılaşan konu süzgeci (spor, Ukrayna ateşkesi vb.) eldeki haberlere de uygulanır
        if not h.get("ilgili") and any(y in h["url"] for y in k.get("ilgili_yolu", [])):
            h["ilgili"] = True
        if not h.get("nitelik") and analiz_mi(h["url"], k):
            h["nitelik"] = "analiz"
        if k.get("oncelik"):
            h["oncelik"] = True
        if k.get("resmi_grup"):
            h["resmi_grup"] = k["resmi_grup"]

    # Yayın logoları: ayda bir yenilenir (seçim kuralı değişince hepsi), her çalıştırmada en çok 60 yayın.
    # Yeni aramada logo bulunamazsa eldeki eski logo korunur.
    logolar = oku(LOGOLAR, {})
    eksik_logo = [k for k in kaynaklar if str(k["id"]) not in logolar
                  or (logolar[str(k["id"])].get("surum") or 1) < LOGO_SURUM
                  or (SIMDI - (tarih_coz(logolar[str(k["id"])].get("zaman")) or SIMDI)).days > 30][:60]
    if eksik_logo:
        with ThreadPoolExecutor(max_workers=10) as ex:
            for k, r in zip(eksik_logo, ex.map(logo_bul, eksik_logo)):
                eski_l = logolar.get(str(k["id"])) or {}
                r = r or ({"url": eski_l.get("url"), "boy": eski_l.get("boy", 0)} if eski_l.get("url") else {"url": None, "boy": 0})
                logolar[str(k["id"])] = {"url": r["url"], "boy": r.get("boy", 0), "zaman": SIMDI.isoformat(), "surum": LOGO_SURUM}
        yaz(LOGOLAR, logolar)
        log(f"Logo: {sum(1 for k in eksik_logo if logolar[str(k['id'])]['url'])}/{len(eksik_logo)} yayının simgesi bulundu")

    yeni = 0
    for k, d, ogeler in sonuclar:
        durum[str(k["id"])] = d
        for o in ogeler:
            t = o["tarih"] or SIMDI
            if t < (sinir_d if k.get("dusunce") else sinir_u if k["id"] in uzak_id else sinir) or t > SIMDI + dt.timedelta(hours=2):
                continue
            if not str(o.get("url") or "").startswith(("https://", "http://")):
                continue   # yalnızca web bağlantıları: "javascript:" gibi adresler sayfaya girmesin
            hid = kimlik(o["url"])
            if hid in eski:
                continue
            eski[hid] = {
                "id": hid, "kaynak": k["id"], "kaynak_ad": k["ad"], "dil": k["dil"],
                "url": o["url"], "tarih": t.astimezone(dt.timezone.utc).isoformat(), "eklendi": SIMDI.isoformat(),
                "baslik_orj": o["baslik"], "giris": o.get("giris", ""),
                "telegram": bool(o.get("telegram")),
                "gnews": bool(o.get("gnews")) or None,
                "gorsel": o.get("gorsel"),
                "ilgili": any(y in o["url"] for y in k.get("ilgili_yolu", []))
                          or ilgili_mi(o["baslik"] + " " + o.get("giris", ""), k["dil"], k["bolge"]),
                "nitelik": "analiz" if analiz_mi(o["url"], k) else None,
                "oncelik": bool(k.get("oncelik")) or None,
                "resmi_grup": k.get("resmi_grup"),
            }
            if k.get("ulke") == "Türkiye":   # Türk siteleri iç gündemi de yazar; yalnızca başlığında bölge geçen haber ilgili
                eski[hid]["ilgili"] = bool(TR_CEKIRDEK.search(str(o["baslik"]).lower()))
            if k.get("dusunce"):   # düşünce kuruluşu her konuda yazar: bölge adı geçmiyorsa konu dışı
                import analizler
                eski[hid]["ilgili"] = bool(analizler.CEKIRDEK.search((o["baslik"] + " " + o.get("giris", "")).lower()))
            if o.get("telegram") and o.get("baglantilar"):
                site = alan_adi(k.get("url"))
                w = next((b for b in o["baglantilar"] if site and alan_adi(b) == site), None)
                if w:   # duyuru, yayının sitesindeki habere bağlantı veriyor
                    eski[hid]["web"] = {"url": w, "kaynak": "mesaj"}
            yeni += 1
    log(f"{yeni} yeni haber; {sum(1 for _, d, _ in sonuclar if d.get('yontem'))}/{len(kaynaklar)} kaynakta yol bulundu")

    # Türkçe yayınlar: ilk paragraf (spot) Türkçe özet olarak
    spotlu = 0
    for h in eski.values():
        if (h.get("dil") == "tr" and h.get("ilgili") and not h.get("ozet_tr") and not h.get("atla")
                and not h.get("telegram") and not h.get("resmi_grup")):
            oz = spot_ozet(h)
            if oz:
                h["ozet_tr"], h["ozet_spot"] = oz, True
                if not h.get("etiket"):
                    et = bolge_etiketi((h.get("baslik_orj") or "") + " " + oz)
                    if et:
                        h["etiket"] = et
                spotlu += 1
    if spotlu:
        log(f"{spotlu} Türkçe haberde spot özet olarak kullanıldı")

    # Özetler
    anahtar = os.environ.get("GEMINI_API_KEY", "").strip()
    bekle = tarih_coz(durum.get("_gemini_bekle"))
    model = None
    # Türkçe yayınların başlığı zaten Türkçe: Gemini beklemede olsa da akışta Türkçe başlık olarak görünsün
    for h in eski.values():
        if h.get("dil") == "tr" and not h.get("baslik_tr") and h.get("baslik_orj"):
            h["baslik_tr"] = ekler.guvenli(temiz(h["baslik_orj"], 200))
            h["baslik_kaba"] = True
    # Elle yapılan başlık çevirileri (toplayici/elle_ceviri.json): yapay zekâ çalışmadığında başlığı eksik haberlere
    try:
        _elle = json.load(open(os.path.join(KOK, "toplayici", "elle_ceviri.json"), encoding="utf-8"))
    except (OSError, ValueError):
        _elle = {}
    _elle_n = 0
    for _hid, _c in _elle.items():
        h = eski.get(_hid)
        if not h or _hid.startswith("_") or not isinstance(_c, list):
            continue
        _tr = ekler.guvenli(_c[0]) if _c and _c[0] else None
        _en = ekler.guvenli(_c[1]) if len(_c) > 1 and _c[1] else None
        if _tr and not h.get("baslik_tr"):
            h["baslik_tr"], h["baslik_kaba"], _elle_n = _tr[:220], True, _elle_n + 1
        if _en and not h.get("baslik_en"):
            h["baslik_en"] = _en[:220]
    if _elle_n:
        log(f"Elle çeviri: {_elle_n} başlık")
    # API kesintisinde (kredi bitmesi, kota) denenip çevrilemeyen haberler bir daha denenmiyordu: bir kez sıfırla
    if durum.get("_deneme_sifir") != "2026-12-04":
        for h in eski.values():
            if not h.get("baslik_tr"):
                h.pop("baslik_deneme", None)
            if not h.get("ozet_tr"):
                h.pop("deneme", None)
        durum["_deneme_sifir"] = "2026-12-04"
    # Gemini kotası beklemedeyken başlık çevirisi durmasın: Claude ile (model=None → Gemini denenmez, doğrudan Claude).
    # Yoksa akıştaki yeni haberlerin Türkçe başlığı olmaz, site ve brifing boş kalır.
    import yz as _yzm   # main() içinde ileride yerel "import yz" var; aynı adı burada kullanmak UnboundLocalError verir
    if bekle and bekle > SIMDI and _yzm.etkin() and _yzm.butce_var("ceviri"):
        try:
            diller.baslik_cevir(anahtar, [None], eski,
                                butce_var=lambda: time.time() - BASLANGIC < CALISMA_SURESI and _yzm.butce_var("ceviri"),
                                sayac=lambda: None, log=log, ulke={str(k["id"]): k.get("ulke") for k in kaynaklar})
        except Exception as e:
            log(f"Başlık çevirisi (Claude) hatası: {e}")
    if anahtar and not (bekle and bekle > SIMDI):
        modeller = gemini_modeller(anahtar)
        model = modeller[0] if modeller else None
        if not model and yz.etkin():
            model, modeller = "gemini-3.5-flash-lite", ["gemini-3.5-flash-lite"]   # yalnızca yedek için; asıl iş Claude'da
        # Türkçe yayınların başlığı zaten Türkçe: özet beklerken akışta özgün başlık Türkçe başlık olarak görünsün
        for h in eski.values():
            if h.get("dil") == "tr" and not h.get("baslik_tr") and h.get("baslik_orj"):
                h["baslik_tr"] = ekler.guvenli(temiz(h["baslik_orj"], 200))
                h["baslik_kaba"] = True
        # Önce başlık çevirisi: özeti henüz yazılmamış ilgili haberlerin başlığı (tek istekte 60 başlık; ucuz ve hızlı),
        # böylece akışta çevrilmemiş başlık kalmaz; özet yazılınca başlık da yenilenir
        if model and not (tarih_coz(durum.get("_gemini_bekle")) and tarih_coz(durum.get("_gemini_bekle")) > SIMDI):
            try:
                n, kota = diller.baslik_cevir(anahtar, [model] + [m for m in modeller if m != model][:2], eski,
                                              butce_var=lambda: time.time() - BASLANGIC < CALISMA_SURESI and gunluk_istek(durum) < GEMINI_GUNLUK + 150,
                                              sayac=lambda: gunluk_istek(durum, 1), log=log,
                                              ulke={str(k["id"]): k.get("ulke") for k in kaynaklar})   # başlık çevirisi sitede görünen kısım ve ucuz (istek başına 60 başlık): ayrı, geniş pay
                if kota:
                    durum["_gemini_bekle"] = (SIMDI + dt.timedelta(minutes=GEMINI_BEKLE_DK)).isoformat()
            except Exception as e:
                log(f"Başlık çevirisi hatası: {e}")

        # Öncelikli yayınlar (Al-Akhbar gibi) ve analizler sıranın başına; geri kalanı en yeniden eskiye
        # sitede hikâye olarak gösterilen haberler önce: gündem olaylarındaki haberlerin özeti, haber sayfasında haberin kendisini anlatır
        try:
            gundemde = {i for o in oku(os.path.join(KOK, "data", "gundem.json"), {}).get("olaylar", [])[:20] for i in o.get("haberler", [])}
        except Exception:
            gundemde = set()
        sira = sorted((h for h in eski.values() if h["ilgili"] and not h.get("atla") and h.get("deneme", 0) < 3
                       and (not h.get("ozet_tr") or (h.get("ozet_spot") and (h.get("oncelik") or h["id"] in gundemde)))),
                      key=lambda h: (h.get("eklendi") or h["tarih"]) if h["tarih"][11:19] == "00:00:00" else h["tarih"], reverse=True)
        kmap_ = {k["id"]: k for k in kaynaklar}
        sd = lambda h: bool((kmap_.get(h["kaynak"]) or {}).get("son_dakika") or h.get("resmi_grup"))
        sira = sorted(sira, key=lambda h: (h["id"] not in gundemde, not sd(h), not h.get("oncelik"), h.get("nitelik") != "analiz"))[:OZET_SINIRI]
        if model and sira:
            with ThreadPoolExecutor(max_workers=8) as ex:
                list(ex.map(malzeme_hazirla, sira))
            yazilan = 0
            # Tam çeviri isteyen resmî açıklamalar uzun yanıt üretir: onları 4'erli küçük partilerde gönder
            grup = [h for h in sira if h.get("resmi_grup")]
            normal = [h for h in sira if not h.get("resmi_grup")]
            partiler = [grup[i:i + 4] for i in range(0, len(grup), 4)] + [normal[i:i + PARTI] for i in range(0, len(normal), PARTI)]
            for parti in partiler:
                if time.time() - BASLANGIC > CALISMA_SURESI:
                    break
                if gunluk_istek(durum) >= GEMINI_GUNLUK - 60:   # kümeleme ve almanak için pay bırak
                    log(f"Günlük Gemini bütçesi doldu ({GEMINI_GUNLUK}); kalan özetler yarına")
                    break
                gunluk_istek(durum, 1)
                kod, sonuc = gemini_ozetle(anahtar, model, parti)
                if kod in (500, 503, 0):   # sunucu meşgul: bir kez aynı modelle, sonra yedek modellerle dene
                    time.sleep(8)
                    gunluk_istek(durum, 1)
                    kod, sonuc = gemini_ozetle(anahtar, model, parti)
                    for yedek in [m for m in modeller if m != model][:3]:
                        if kod not in (500, 503, 0, 429):
                            break
                        gunluk_istek(durum, 1)
                        kod, sonuc = gemini_ozetle(anahtar, yedek, parti)
                        if kod == 200:
                            log(f"{model} meşgul; {yedek} ile devam")
                            model = yedek
                    if kod == 429:
                        kod = 503      # yedek modelin kotası: genel kota beklemesi başlatma
                if kod == 429:
                    durum["_gemini_bekle"] = (SIMDI + dt.timedelta(minutes=GEMINI_BEKLE_DK)).isoformat()
                    log("Gemini kotası doldu; bir saat sonra yeniden denenecek")
                    break
                if kod != 200:
                    log(f"Gemini hatası: {kod}")
                    if kod not in (0, 400, 401, 402, 403, 429, 500, 502, 503, 504):   # servis kesintisi haberin suçu değil: yeniden denensin
                        for h in parti:
                            h["deneme"] = h.get("deneme", 0) + 1
                    continue
                cevap = {str(c.get("id")): c for c in sonuc if isinstance(c, dict)}
                for h in parti:
                    c = cevap.get(h["id"])
                    if not c:
                        h["deneme"] = h.get("deneme", 0) + 1
                    elif (c.get("ozet") or "").strip().upper() == "ATLA":
                        h["atla"] = True
                        if h.pop("ozet_spot", None):
                            h.pop("ozet_tr", None)
                    else:
                        h.pop("ozet_spot", None)
                        h["baslik_tr"] = ekler.guvenli(temiz(c.get("baslik"), 200))
                        h.pop("baslik_kaba", None)
                        h["ozet_tr"] = ekler.guvenli(temiz(c.get("ozet"), 1000 if h.get("nitelik") == "analiz" or str(c.get("nitelik")).lower() == "analiz" else 700))
                        u = turkce_uslup.olc(h["ozet_tr"])   # doğal Türkçe ölçümü (turkish-anti-ai-skill dedektörü)
                        if u:
                            us = durum.setdefault("_uslup", {"n": 0, "bayrak": 0, "temiz": 0, "mektedir": 0.0})
                            us["n"] += 1; us["bayrak"] += u["bayrak"]; us["temiz"] += u["bayrak"] == 0; us["mektedir"] += u["mektedir"]
                        et = [e for e in (c.get("etiketler") or []) if e in ekler.ETIKETLER][:3]
                        if et:
                            h["etiket"] = et
                        if str(c.get("nitelik") or "").strip().lower() == "analiz":
                            h["nitelik"] = "analiz"
                        if h.get("resmi_grup") and str(c.get("ceviri") or "").strip():
                            h["ceviri_tr"] = ekler.gorunmezsiz(str(c["ceviri"])).strip()[:6000]
                        ky = c.get("kayip")
                        if isinstance(ky, dict):
                            temiz_k = {}
                            for t in ("filistinli", "israilli"):
                                try:
                                    v = int(ky.get(t)) if ky.get(t) is not None else None
                                except (TypeError, ValueError):
                                    v = None
                                if v is not None and 0 < v < 100000:
                                    temiz_k[t] = v
                            if temiz_k:
                                h["kayip"] = temiz_k
                        yazilan += 1
                time.sleep(4)  # dakika başı istek sınırına takılmamak için
            durum["_model"] = model
            log(f"{yazilan} özet yazıldı ({model}); bugün {gunluk_istek(durum)} Gemini isteği")
            us = durum.get("_uslup")
            if us and us.get("n"):
                log(f"Doğal Türkçe (toplam {us['n']} özet): özet başına {us['bayrak'] / us['n']:.2f} kalıp; temiz özet %{100 * us['temiz'] // us['n']}; "
                    f"100 kelimede {us['mektedir'] / us['n']:.2f} -mAktAdIr")
        elif not model:
            log("Uygun Gemini modeli bulunamadı; GEMINI_MODEL ile elle belirtilebilir")

        # Aynı olayı anlatan haberleri saatte bir kümele ve çerçeve notu yazdır
        son_olay = tarih_coz(durum.get("_olay_son"))
        bekle = tarih_coz(durum.get("_gemini_bekle"))
        # Kümeleme 2 saatten eskiyse süre bütçesi aşılmış olsa da çalışır: haber çekmek bütçeyi yiyince Gündem ve manşet günlerce eski kalıyordu
        olay_bayat = not son_olay or SIMDI - son_olay >= dt.timedelta(hours=2)
        if model and not (bekle and bekle > SIMDI) and (not son_olay or SIMDI - son_olay >= dt.timedelta(minutes=55) or durum.get("_olay_surum") != 8) \
                and time.time() - BASLANGIC < (CALISMA_SURESI + 300 if olay_bayat else CALISMA_SURESI):
            gunluk_istek(durum, 1)
            sonuc = ekler.olaylari_kumele(anahtar, model, kume_adaylari(eski.values(), kmap), SIMDI,
                                          tr_mi=lambda h: tr_durum(kmap.get(h.get("kaynak"))))
            if isinstance(sonuc, list):
                try:
                    if gunluk_istek(durum) < GEMINI_GUNLUK - 30 and diller.olay_cevir(anahtar, model, sonuc, lambda: gunluk_istek(durum, 1), log=log):
                        durum["_gemini_bekle"] = (SIMDI + dt.timedelta(minutes=GEMINI_BEKLE_DK)).isoformat()
                except Exception as e:
                    log(f"Olay çevirisi hatası: {e}")
                yaz(OLAYLAR, {"guncellendi": SIMDI.isoformat(), "olaylar": sonuc})
                try:
                    log(f"Kanıt defteri: {ekler.kanit_guncelle(KOK, sonuc, eski)} yeni ölçüm")
                except Exception as e:
                    log(f"Kanıt defteri hatası: {e}")
                durum["_olay_son"] = SIMDI.isoformat()
                durum["_olay_surum"] = 8
                log(f"{len(sonuc)} olay kümesi çıkarıldı")
            elif sonuc == 429:
                durum["_gemini_bekle"] = (SIMDI + dt.timedelta(minutes=GEMINI_BEKLE_DK)).isoformat()
                log("Olay kümeleme: Gemini kotası doldu")
            else:
                log(f"Olay kümeleme yapılamadı ({sonuc})")
        elif model and olay_bayat:
            log(f"Olay kümeleme atlandı: son kümeleme {son_olay}, süre {int(time.time() - BASLANGIC)} sn")
    elif not anahtar:
        log("GEMINI_API_KEY yok; özet yazılmadı")

    # Görseli olmayan özetli haberler için sayfadan paylaşım görselini bul (çalıştırma başına en fazla 40)
    eksik = [h for h in eski.values() if h.get("ozet_tr") and not h.get("gorsel") and not h.get("gorsel_denendi")
             and not h.get("telegram") and not h.get("gnews")][:40]
    if eksik and time.time() - BASLANGIC < CALISMA_SURESI:
        with ThreadPoolExecutor(max_workers=8) as ex:
            list(ex.map(gorsel_tamamla, eksik))
        log(f"{sum(1 for h in eksik if h.get('gorsel'))}/{len(eksik)} habere görsel bulundu")

    # Özetleri sitenin diğer dillerine çevir (ayrı ve ucuz geçiş; geriye dönük de doldurur)
    if model and anahtar and not (tarih_coz(durum.get("_gemini_bekle")) and tarih_coz(durum.get("_gemini_bekle")) > SIMDI):
        try:
            _, kota = diller.cevir(anahtar, model, eski,
                                   butce_var=lambda: time.time() - BASLANGIC < 11 * 60 and gunluk_istek(durum) < GEMINI_GUNLUK - 60,
                                   sayac=lambda: gunluk_istek(durum, 1), log=log)
            if kota:
                durum["_gemini_bekle"] = (SIMDI + dt.timedelta(minutes=GEMINI_BEKLE_DK)).isoformat()
        except Exception as e:
            log(f"Çeviri hatası: {e}")

    # Olay kümelerini haberlere işle
    olay_veri = oku(OLAYLAR, {"olaylar": []})
    for h in eski.values():
        h.pop("olay", None)
    for o in olay_veri.get("olaylar", []):
        for i in o["haberler"]:
            if i in eski:
                eski[i]["olay"] = o["id"]
    try:
        log(f"Olay arşivi: {almanak.olay_arsivle(KOK, olay_veri.get('olaylar', []), eski)} olay işlendi")
    except Exception as e:
        log(f"Olay arşivi hatası: {e}")

    # Dosyalar: süren olayların ağacı (toplayici/dosyalar.py); panel işlemleri "panel" dalından (PANEL_ISLEMLER)
    dosya_d = None
    # Olay başına Türkiye yayını tavanı için haber → (kaynak, Türkiye mi, tarih): güncel haberler, yoksa son 35 günün olay arşivi
    try:
        _kmap_tr = {k["id"]: k for k in kaynaklar}
        _ark_tr = {}
        for _y in sorted(glob.glob(os.path.join(KOK, "data", "olay-arsiv", "*.json")))[-35:]:
            for _o in oku(_y, []):
                for _x in _o.get("haberler", []):
                    if isinstance(_x, dict) and _x.get("id") and _x.get("k"):
                        _ark_tr[_x["id"]] = (_x["k"], _x.get("t") or "")

        def _kaynak_of(hid):
            h = eski.get(hid)
            kid, t = (h["kaynak"], h.get("tarih") or "") if h else _ark_tr.get(hid, (None, ""))
            if not kid or kid not in _kmap_tr:
                return None
            return (kid, tr_durum(_kmap_tr[kid]), t)
        dosyalar.KAYNAK_OF = _kaynak_of
    except Exception as e:
        log(f"Türkiye tavanı kurulamadı: {e}")
    try:
        _db = tarih_coz(durum.get("_gemini_bekle"))
        import yz
        # Gemini kota beklemesindeyken Claude katmanı açık ve "dosya" payı varsa dosyalar yine çalışır
        _yz = bool(anahtar and model and (not (_db and _db > SIMDI) or (yz.etkin() and yz.butce_var("dosya"))))

        def _dc(gorev, zaman):
            def c(metin):
                gunluk_istek(durum, 1)
                return ekler.gemini_cagir(anahtar, model, metin, zaman=zaman, gorev=gorev)
            return c
        dosya_d = dosyalar.calistir(KOK, olay_veri.get("olaylar", []), eski, _dc("dosya", 150) if _yz else None,
                                    _dc("dosya_ozet", 120) if _yz else None, SIMDI, panel_yolu=os.environ.get("PANEL_ISLEMLER"),
                                    # dosyalar turun sonuna yakın çalışır; birkaç kısa çağrı için ayrı pay (iş 25 dakikada kesilir)
                                    butce=lambda: time.time() - BASLANGIC < CALISMA_SURESI + 240 and gunluk_istek(durum) < GEMINI_GUNLUK - 40,
                                    log=log)
    except Exception as e:
        log(f"Dosyalar hatası: {e}")

    # Birden fazla kaynağın yazdığı olayların haberlerini Wayback Machine'e kaydet
    wb = durum.setdefault("_wayback", {})
    for hid, kayit in wb.items():
        if hid in eski and kayit.get("url"):
            eski[hid]["arsiv"] = kayit["url"]
    wb_bekle = tarih_coz(durum.get("_wayback_bekle"))
    if not (wb_bekle and wb_bekle > SIMDI):
        sira = [eski[i] for o in olay_veri.get("olaylar", []) for i in o["haberler"]
                if i in eski and not (wb.get(i) or {}).get("url") and (wb.get(i) or {}).get("deneme", 0) < 3
                and not eski[i].get("telegram") and not eski[i].get("gnews")]
        kaydedilen = 0
        for h in sira[:8]:
            if time.time() - BASLANGIC > CALISMA_SURESI + 120:
                break
            sonuc = ekler.wayback_kaydet(h["url"])
            if sonuc == "KOTA":
                durum["_wayback_bekle"] = (SIMDI + dt.timedelta(minutes=30)).isoformat()
                log("Wayback kotası doldu; yarım saat sonra yeniden denenecek")
                break
            wb[h["id"]] = {"zaman": SIMDI.isoformat(), "url": sonuc, "deneme": (wb.get(h["id"]) or {}).get("deneme", 0) + 1}
            if sonuc:
                h["arsiv"] = sonuc
                kaydedilen += 1
        if sira:
            log(f"Wayback: {kaydedilen}/{min(len(sira), 8)} haber arşivlendi")
    for hid in [i for i, k in wb.items() if (SIMDI - (tarih_coz(k.get("zaman")) or SIMDI)).days > 3]:
        wb.pop(hid, None)

    # Telegram duyurularını, aynı yayının sitesinde sonradan çıkan habere bağla
    try:
        ekler.web_esle(list(eski.values()), tarih_coz, log=log)
    except Exception as e:
        log(f"Telegram → site eşlemesi yapılamadı: {e}")

    # Kaydet: eski haberleri at, ham metinleri temizle
    tut = [h for h in eski.values()
           if (tarih_coz(h["tarih"]) or SIMDI) >= (sinir_d if h.get("kaynak") in dusunce_id else sinir_u if h.get("kaynak") in uzak_id else sinir)]
    # Sınır dolunca önce konu dışı haberler düşer: ilgili ve özeti yazılmış haberler atılıp bir sonraki
    # çalıştırmada "yeni" diye yeniden gelmesin (özet ve çeviri emeği kaybolmasın)
    tut.sort(key=lambda h: h["tarih"], reverse=True)
    tut.sort(key=lambda h: not (h.get("ilgili") or h.get("ozet_tr")))
    tut = tut[:EN_FAZLA_HABER]
    tut.sort(key=lambda h: h["tarih"], reverse=True)
    # Silahlı örgüt kanallarının tam metni açıklamalar sayfası için yalnızca bellekte tutulur, veri dosyasına yazılmaz:
    # metin kırpılınca yapay zekâ yalnızca besmele ve ayetten oluşan ilk 140 harfi görüp haberi atlıyordu
    _kmap_ac = {k["id"]: k for k in kaynaklar}
    ACIK_HAM = {h["id"]: max(h.get("giris") or "", h.get("_malzeme") or "", key=len) for h in tut
                if (_kmap_ac.get(h.get("kaynak")) or {}).get("silahli")}
    for h in tut:
        h.pop("_malzeme", None)
        if h["id"] in ACIK_HAM:
            h["giris"] = ""   # örgüt açıklamasının özgün metni yayımlanmaz
        elif h.get("ozet_tr") or h.get("atla") or not h.get("ilgili"):
            h["giris"] = ""  # özeti yazılanların ham metnini saklamıyoruz
        else:
            h["giris"] = h.get("giris", "")[:300]
    # haber sayfalarının okunur adları (h/<başlıktan-ad>.html): veri dosyalarına "sayfa" alanı olarak girer
    try:
        sayfalar.adlari_ata(KOK, tut, kaynaklar, SIMDI, log=log)
    except Exception as e:
        log(f"Sayfa adları verilemedi: {e}")
    # dosya verisi (data/dosyalar-site.json) ve haberlere "dosya": [dosya, dal]
    dosya_veri, dosya_geri, dosya_bilgi = None, [], None
    if dosya_d:
        try:
            _kmap = {k["id"]: k for k in kaynaklar}
            _tut = {h["id"]: h for h in tut}

            def _sayfa_adi(hid):
                h = _tut.get(hid)
                if not h or (_kmap.get(h.get("kaynak")) or {}).get("silahli") or not str(h.get("url", "")).startswith("http"):
                    return None
                return (h.get("sayfa") or hid) + ".html"
            def _gorsel_bul(hid):
                h = _tut.get(hid)
                k = _kmap.get((h or {}).get("kaynak")) or {}
                if not h or k.get("silahli") or h.get("gorsel_ok") is not True or not str(h.get("gorsel", "")).startswith("http"):
                    return None
                return {"u": h["gorsel"], "k": k.get("ad")}
            dosya_veri = dosyalar.site_verisi(KOK, dosya_d, SIMDI, _sayfa_adi, _gorsel_bul)
            # dosya sayfaları için haber bilgisi: güncel haberler, yoksa olay arşivi (son 35 gün); arşiv kopyası Wayback kaydından
            _ark = {}
            for _y in sorted(glob.glob(os.path.join(KOK, "data", "olay-arsiv", "*.json")))[-35:]:
                for _o in oku(_y, []):
                    for _x in _o.get("haberler", []):
                        _ark[_x.get("id")] = _x
            _wb = durum.get("_wayback", {})

            def _bilgi(hid):
                h, x = _tut.get(hid), _ark.get(hid) or {}
                k = _kmap.get(h["kaynak"] if h else x.get("k"))
                if not k or k.get("silahli"):
                    return None
                u = (h or {}).get("url") or x.get("u") or ""
                g = (h or {}).get("gorsel") if (h or {}).get("gorsel_ok") is True else None
                return {"y": k.get("ad"), "kamp": almanak.kamp(k), "m": bool(k.get("muhabir")), "t": (h or {}).get("tarih") or x.get("t"),
                        "bo": ((h or {}).get("baslik_orj") or x.get("bo") or "")[:220], "bt": ((h or {}).get("baslik_tr") or x.get("bt") or "")[:220],
                        "u": u if u.startswith("http") and "news.google.com" not in u else None,
                        "a": (h or {}).get("arsiv") or (_wb.get(hid) or {}).get("url"), "g": g if str(g or "").startswith("http") else None,
                        "s": _sayfa_adi(hid), "yorum": (x.get("y") or "")[:200]}
            dosya_bilgi = _bilgi
            for h in tut:
                h.pop("dosya", None)
                if h["id"] in dosya_veri["haber"]:
                    h["dosya"] = dosya_veri["haber"][h["id"]]
            dosya_geri = dosyalar.yeniden_gundem(dosya_d, dosya_veri, SIMDI)
            dosyalar.kaydet(KOK, dosya_d)
            log(f"Dosyalar: {len(dosya_veri['dosyalar'])} açık dosya, {len(dosya_veri['haber'])} haber işaretli"
                + (f", {len(dosya_geri)} dal yeniden gündemde" if dosya_geri else ""))
        except Exception as e:
            log(f"Dosya verisi hatası: {e}")
    yaz(HABERLER, {"guncellendi": SIMDI.isoformat(), "haberler": tut})
    # ana sayfanın ilk açılışı için küçük dosya: en yeni 150 bölgeyle ilgili haber (tam liste arkadan gelir)
    try:
        ilk = sorted([h for h in tut if h.get("ilgili")], key=lambda h: h.get("tarih") or "", reverse=True)[:150]
        yaz(os.path.join(KOK, "data", "haberler-ilk.json"), {"guncellendi": SIMDI.isoformat(), "ilk": True, "haberler": ilk})
    except Exception as e:
        log(f"İlk açılış dosyası yazılamadı: {e}")
    # ana sayfa akışı için hafif dosya: son 36 saatin bölgeyle ilgili ya da özetli haberleri, yalnızca kullanılan alanlar
    # (tam liste ~6 MB; bu ~2,5 MB, sıkıştırılmış ~750 KB). Tam liste yalnızca "Bölgeyle ilgili" süzgeci kapatılınca istenir.
    try:
        esik = (SIMDI - dt.timedelta(hours=36)).isoformat()
        DIS = ("giris", "kaynak_ad", "baslik_kaba", "gnews", "oncelik", "_malzeme")
        def ince(h):
            y = {k: v for k, v in h.items() if k not in DIS and v not in (None, "", False, [])}
            if not h.get("gorsel_ok"):
                y.pop("gorsel", None)
            return y
        akis = [ince(h) for h in tut if (h.get("ilgili") or h.get("ozet_tr")) and (h.get("tarih") or "") >= esik]
        with open(os.path.join(KOK, "data", "haberler-akis.json"), "w", encoding="utf-8") as f:
            json.dump({"guncellendi": SIMDI.isoformat(), "akis": True, "haberler": akis}, f, ensure_ascii=False, separators=(",", ":"))
    except Exception as e:
        log(f"Akış dosyası yazılamadı: {e}")
    try:
        ekler.canli_yaz(KOK, tut, SIMDI, log=log)
    except Exception as e:
        log(f"Canlı başlık deposu yazılamadı: {e}")
    try:
        gun = ekler.arsive_yaz(KOK, tut)
        ekler.rss_yaz(KOK, tut, SIMDI)
        log(f"Arşiv: {gun} günlük dosya güncellendi; RSS yazıldı")
        try:
            log(f"Hesap profilleri: {ekler.hesap_yaz(KOK, tut, SIMDI)} yayın")
        except Exception as e:
            log(f"Hesap profilleri yazılamadı: {e}")
        try:   # video seçkisi sayfalardan önce: eklenen video aynı turda sayfaya girer
            import dogrulama as _dg
            _dg.video_secki(KOK, {k["id"]: k for k in kaynaklar}, SIMDI, log)
        except Exception as e:
            log(f"Video seçkisi atlandı: {type(e).__name__}")
        # Videosu olan ama akıştan düşmüş haberler de sayfaya yeniden yazılsın: video ancak sayfaya girerse
        # bantta ve haber sayfasında görünür. Kayıt, son 10 günün arşivinden (data/arsiv) alınır.
        sayfa_L = tut
        try:
            v_hid = set((json.load(open(os.path.join(KOK, "data", "video.json"), encoding="utf-8")).get("videolar") or {}).keys())
            v_eksik = v_hid - {h["id"] for h in tut}
            ek_h = []
            for g in range(11):
                if not v_eksik:
                    break
                yol_a = os.path.join(KOK, "data", "arsiv", (SIMDI - dt.timedelta(days=g)).strftime("%Y-%m-%d") + ".json")
                try:
                    for x in json.load(open(yol_a, encoding="utf-8")):
                        if x.get("id") in v_eksik:
                            ek_h.append(x); v_eksik.discard(x["id"])
                except (OSError, ValueError):
                    pass
            if ek_h:
                sayfa_L = tut + ek_h
                log(f"Videolu eski haber sayfası yeniden yazılacak: {len(ek_h)}")
        except Exception as e:
            log(f"Videolu eski haberler atlandı: {type(e).__name__}")
        sayfalar.yaz(KOK, sayfa_L, kaynaklar, SIMDI, log=log)
        if dosya_veri:
            try:
                log(f"Dosya sayfaları: {dosyalar.sayfalar_yaz(KOK, dosya_veri, marka.site(), sayfalar.surum(KOK), dosya_d, dosya_bilgi, SIMDI)}")
            except Exception as e:
                log(f"Dosya sayfaları yazılamadı: {e}")
        # Alboroto'nun kendi haber metinleri (gündem olayları; Gemini yoksa sayfa kaynak özetlerinden derleme gösterir).
        # Görsel denetiminden önce ve kendi süre payıyla: tur 9 dakikayı çoktan aşıyor, en sonda kalınca 3 Aralık'tan beri hiç yazılmıyordu.
        try:
            import haber_yaz
            _gm = gemini_model(os.environ.get("GEMINI_API_KEY", "")) if os.environ.get("GEMINI_API_KEY") and not (tarih_coz(durum.get("_gemini_bekle")) and tarih_coz(durum.get("_gemini_bekle")) > SIMDI) else None
            if haber_yaz.yaz(KOK, os.environ.get("GEMINI_API_KEY", ""), _gm, kaynaklar, SIMDI, log=log, sayac=lambda: gunluk_istek(durum, 1),
                             butce=lambda: time.time() - BASLANGIC < CALISMA_SURESI + 660 and gunluk_istek(durum) < GEMINI_GUNLUK - 60) == -1:
                durum["_gemini_bekle"] = (SIMDI + dt.timedelta(minutes=GEMINI_BEKLE_DK)).isoformat()
        except Exception as e:
            log(f"Haber metni hatası: {e}")
        try:
            import gorsel_denetim
            _gm = gemini_model(os.environ.get("GEMINI_API_KEY", "")) if os.environ.get("GEMINI_API_KEY") and not (tarih_coz(durum.get("_gemini_bekle")) and tarih_coz(durum.get("_gemini_bekle")) > SIMDI) else None
            gorsel_denetim.denetle(KOK, os.environ.get("GEMINI_API_KEY", ""), _gm, log=log, sayac=lambda: gunluk_istek(durum, 1))
            gorsel_denetim.akis_denetle(KOK, os.environ.get("GEMINI_API_KEY", ""), _gm, log=log, sayac=lambda: gunluk_istek(durum, 1))
        except Exception as e:
            log(f"Görsel denetimi hatası: {e}")
        # Tarafların açıklamaları: silahlı örgütlerin Telegram açıklamaları, kendi dilimizle (yalnızca sitede)
        try:
            import aciklamalar
            _gm = gemini_model(os.environ.get("GEMINI_API_KEY", "")) if os.environ.get("GEMINI_API_KEY") and not (tarih_coz(durum.get("_gemini_bekle")) and tarih_coz(durum.get("_gemini_bekle")) > SIMDI) else None
            # Gemini beklemedeyse de dene: ekler.gemini_cagir ara katman açıksa önce Claude'u kullanır
            if aciklamalar.guncelle(KOK, tut, kaynaklar, SIMDI, os.environ.get("GEMINI_API_KEY", "") or "yok",
                                    _gm or os.environ.get("GEMINI_MODEL") or "gemini-3.5-flash-lite",
                                    log=log, sayac=lambda: gunluk_istek(durum, 1), ham=ACIK_HAM) == -1:
                durum["_gemini_bekle"] = (SIMDI + dt.timedelta(minutes=GEMINI_BEKLE_DK)).isoformat()
        except Exception as e:
            log(f"Açıklamalar hatası: {e}")
        # Analiz arşivi: düşünce kuruluşları ve yayınların analiz yazıları (aylarca saklanır)
        try:
            import analizler
            analizler.guncelle(KOK, tut, kaynaklar, SIMDI, log=log)
        except Exception as e:
            log(f"Analiz arşivi hatası: {e}")
        karne.hesapla(KOK, kaynaklar, SIMDI, log=log)
    except Exception as e:  # arşiv hatası toplamayı durdurmasın
        log(f"Arşiv/RSS hatası: {e}")
    # Almanak: biten hafta / ay / yıl için kesin bülten, sürenler için günlük taslak
    try:
        bekle = tarih_coz(durum.get("_gemini_bekle"))
        n, kota = almanak.bultenleri_guncelle(
            KOK, kaynaklar, anahtar if not (bekle and bekle > SIMDI) and gunluk_istek(durum) < GEMINI_GUNLUK else "", model, SIMDI,
            sure_var=lambda: time.time() - BASLANGIC < 12 * 60, log=log)
        if kota:
            durum["_gemini_bekle"] = (SIMDI + dt.timedelta(minutes=GEMINI_BEKLE_DK)).isoformat()
    except Exception as e:
        log(f"Almanak hatası: {e}")
    # Almanak (geçmiş): geriye dönük taramanın özetinden 7 Ekim 2023'ten bu yana haftalık, aylık, yıllık bültenler
    try:
        bekle = tarih_coz(durum.get("_gemini_bekle"))
        izin = anahtar and not (bekle and bekle > SIMDI) and gunluk_istek(durum) < GEMINI_GUNLUK - 100
        _, istek, kota = gecmis.bultenler(KOK, kaynaklar, SIMDI, anahtar_api=anahtar if izin else "", model=model, log=log)
        if istek:
            gunluk_istek(durum, istek)
        if kota:
            durum["_gemini_bekle"] = (SIMDI + dt.timedelta(minutes=GEMINI_BEKLE_DK)).isoformat()
    except Exception as e:
        log(f"Almanak (geçmiş) hatası: {e}")
    try:
        isimler.guncelle(KOK, log=log)
    except Exception as e:
        log(f"İsimler hatası: {e}")
    try:
        rapor.hesapla(KOK, kaynaklar, SIMDI, log=log)
    except Exception as e:
        log(f"Rapor (7 Ekim) hatası: {e}")
    try:
        kimin.hesapla(KOK, kaynaklar, SIMDI, log=log)
    except Exception as e:
        log(f"Kimin ölümü raporu hatası: {e}")
    try:
        konusmalar.indir(KOK, log=log)
    except Exception as e:
        log(f"Konuşmalar hatası: {e}")
    try:
        import arsivle
        arsivle.calistir(KOK, SIMDI, log=log)
    except Exception as e:
        log(f"İnternet Arşivi hatası: {e}")
    try:
        toplum.guncelle(KOK, log=log)
    except Exception as e:
        log(f"Toplum verisi hatası: {e}")
    try:
        alisma.hesapla(KOK, kaynaklar, SIMDI, log=log)
    except Exception as e:
        log(f"Alışma ve liderler hatası: {e}")
    try:
        taksim_rapor.hesapla(KOK, kaynaklar, SIMDI, log=log)
    except Exception as e:
        log(f"Taksim raporu hatası: {e}")
    # Sitenin Telegram kanalına gündem, öncelikli analizler ve bültenler
    try:
        telegram_kanal.calistir(KOK, durum, olay_veri.get("olaylar", []), {h["id"]: h for h in tut}, kaynaklar, SIMDI, log=log)
    except Exception as e:
        log(f"Telegram hatası: {e}")
    try:
        if dosya_geri:
            telegram_kanal.dosya_bildir(durum, dosya_geri, SIMDI, log=log)
    except Exception as e:
        log(f"Telegram dosya bildirimi hatası: {e}")
    # Doğrulama: yöneticinin Telegram komutları ve onayları; olaylardaki çelişkiler öneri olarak yöneticiye gider (otomatik etiket yok)
    try:
        dogrulama.calistir(KOK, durum, olay_veri.get("olaylar", []), {h["id"]: h for h in tut}, kaynaklar, SIMDI, log=log)
    except Exception as e:
        log(f"Doğrulama hatası: {e}")
    # Haftalık bülten: editörün onayladığı taslağı (gizli panel deposunda) yayımla
    try:
        import haftalik
        haftalik.yayimla(log=log, panel=os.environ.get("PANEL_VERI") or None)
    except Exception as e:
        log(f"Haftalık bülten hatası: {e}")
    # Haftalık söylem notu: editörün onayladığı taslak Karşılaştırmalar sayfasına
    try:
        import soylem
        soylem.yayimla(log=log, panel=os.environ.get("PANEL_VERI") or None)
    except Exception as e:
        log(f"Söylem notu hatası: {e}")
    # Instagram: önce bir önceki çalıştırmada hazırlanıp sitede yayımlanmış kartları gönder, sonra yenilerini hazırla
    try:
        instagram.yayinla(KOK, durum, SIMDI, log=log)
        bekle = tarih_coz(durum.get("_gemini_bekle"))
        ig_model = model or (gemini_model(anahtar) if anahtar else None)

        def ig_gemini(metin):
            if not anahtar or not ig_model or (bekle and bekle > SIMDI) or gunluk_istek(durum) >= GEMINI_GUNLUK - 20:
                return 0, None
            gunluk_istek(durum, 1)
            return ekler.gemini_cagir(anahtar, ig_model, metin, zaman=90)
        if not instagram.DURAKLAT:
            instagram.hazirla(KOK, durum, olay_veri.get("olaylar", []), {h["id"]: h for h in tut}, kaynaklar, SIMDI,
                              gemini=ig_gemini, log=log)
    except Exception as e:
        log(f"Instagram hatası: {e}")
    try:
        cevirisiz_bildir(durum, olay_veri.get("olaylar", []), {h["id"]: h for h in tut}, kaynaklar, log=log)
    except Exception as e:
        log(f"Çevrilmemiş haber bildirimi hatası: {e}")
    durum["_son_calisma"] = SIMDI.isoformat()
    for x in getattr(instagram, "NOTLAR", []):
        not_ekle(durum, "Instagram: " + x)
    yz_kapanis(durum, log)
    yaz(DURUM, durum)
    log(f"{len(tut)} haber kaydedildi; süre {int(time.time() - BASLANGIC)} sn")


if __name__ == "__main__":
    main()
