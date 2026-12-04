"""Görsel bankası: kartlarda tekrar tekrar kullanılacak, yer ve konu etiketli görseller (.github/workflows/gorsel-banka.yml).

Çıktı "gorsel" dalında banka/ klasörüdür; yayında data/gorsel/banka/ olur:
  banka/banka.json       {"guncellendi", "sira", "gorseller": [...]}: tam kayıt (Commons sayfası, denetim notları)
  banka/site.json        sayfanın okuduğu yalın liste (site/taslak4.js)
  banka/red.json         denetimden geçmeyen ya da elle çıkarılan adaylar: bir daha denenmez
  banka/harita/<yer>.svg yazısız konum haritası (yer adı sayfada, okurun dilinde üstüne yazılır)

Üç tür görsel:
1) foto: Wikimedia Commons'ta açık lisanslı fotoğraflar. Her çalıştırmada sıradaki birkaç yer (site/gorsel-yerler.json)
   için kategori, arama ve konum sorgusuyla aday toplanır; önce Gündem'de geçen ama bankada az fotoğrafı olan yerler gelir.
   Her aday Gemini'nin görsel denetiminden geçer. Kurallar: insan yalnız Gazze dışında (çocuk ve acı içindeki insan yok), şiddet ve ceset yok, asker ve silah yok, grafik ya da
   afiş yok, silahlı grup bayrağı ya da sembolü öne çıkmıyor, yer ile uyumlu, görsel kalitesi yeterli. İsrail ordusu, hükümet
   basın ofisi ve silahlı grupların kaynak olduğu fotoğraflar hiç denetime girmez (gorsel_denetim._commons, YASAK_KAYNAK).
   Denetimden geçen fotoğraf doğrudan bankaya girer; çıkarmak için kimliği banka-red.json'a yazılır (toplayici/).
2) uydu: günlük Sentinel-2 kesitleri (gunluk_gorsel.py) ve dosya kapakları; yeniden üretildikçe banka da yenilenir.
3) harita: Natural Earth altlığından (site/bolge-harita*.json) her yer için bir kez çizilen konum haritası. Bölge haritasındaki
   ilke geçerli: Filistin'in içinde ve Golan'da sınır çizgisi yoktur.
Fotoğraflar indirilmez: adresleri ve künyeleri saklanır, sayfada wsrv.nl üzerinden küçültülerek gösterilir.
"""
import datetime as dt
import hashlib
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

YER_EN_COK_FOTO = 16          # bir yerde bankada tutulacak en çok fotoğraf (sayfanın okuduğu liste küçük kalsın)
DENEME = int(os.environ.get("BANKA_DENEME", "24"))     # bir çalıştırmada en çok kaç aday denetlenir
YER_SAYISI = int(os.environ.get("BANKA_YER", "6"))     # bir çalıştırmada kaç yer taranır

BAYRAK = ("insan", "siddet", "mustehcen", "asker", "silah", "yazi_grafik", "bayrak_sembol")
# Aralık 2026: Gazze dışındaki yerlerde insanlı fotoğraf kabul (gösteri, pazar, cami, meclis, diplomasi). Çocuk, acı içindeki
# ya da yaralı insan, şiddet her yerde red. Gazze'de otomatik fotoğrafta insan hâlâ yok (yas ve yıkım görüntüsü riski).
BAYRAK_INSANLI = ("siddet", "mustehcen", "asker", "silah", "yazi_grafik", "bayrak_sembol", "cocuk", "aci")
INSANSIZ_YER = {"gazze", "gazze-kenti", "cebaliye", "beyt-lahiya", "beyt-hanun", "deyr-el-belah", "nuseyrat", "han-yunus",
                "refah", "mevasi", "kerem-ebu-salim"}
KONULAR = ("yikim", "sokak", "manzara", "kutsal", "tarim", "liman", "hastane", "okul", "kamp", "duvar", "sinir",
           "yerlesim", "kurum", "yardim", "altyapi", "tarihi", "gosteri", "diplomasi", "gundelik")
TALIMAT = ("Bu fotoğraf bir haber sitesinde, {yer} ({yer_en}) ile ilgili haber kartlarında \"arşiv fotoğrafı\" olarak kullanılacak. "
           "Yalnızca JSON döndür: {{\"insan\": true|false, \"siddet\": true|false, \"mustehcen\": true|false, \"asker\": true|false, "
           "\"silah\": true|false, \"cocuk\": true|false, \"aci\": true|false, \"yazi_grafik\": true|false, \"bayrak_sembol\": true|false, \"yer_uyumlu\": true|false, \"kalite\": 1-5, "
           "\"konu\": [...], \"aciklama\": \"...\", \"aciklama_en\": \"...\", \"odak_x\": 0-100, \"odak_y\": 0-100}}. "
           "insan: tanınabilir ya da belirgin bir insan var mı (çok uzaktaki küçük siluetler hariç)? Şüphedeysen true. "
           "siddet: ceset, kan, yaralı, patlama anı ya da enkaz altında insan var mı? Şüphedeysen true. "
           "mustehcen: çıplaklık ya da müstehcen öğe var mı? "
           "cocuk: fotoğrafta tanınabilir bir çocuk var mı? Şüphedeysen true. "
           "aci: ağlayan, yas tutan, yaralı, korkmuş ya da acı içinde biri var mı? Şüphedeysen true. "
           "asker: asker, polis, tank, zırhlı araç, askerî tesis ya da ordu tanıtım fotoğrafı mı? "
           "silah: silah, füze, roket, mühimmat görünüyor mu? "
           "yazi_grafik: tasarlanmış grafik, afiş, harita, logo, belge ya da ekran görüntüsü mü? "
           "bayrak_sembol: bir silahlı grubun ya da siyasi partinin bayrağı, sembolü, posteri ya da lider portresi öne çıkıyor mu? "
           "yer_uyumlu: fotoğraf {yer} ve çevresinde çekilmiş olabilir mi (manzara, mimari, tabelalar)? Açıkça başka bir yerse false. "
           "kalite: bir haber kartında büyük gösterilmeye uygunluk (net, iyi kadraj, ilgi çekici): 1 kötü, 5 çok iyi. "
           "konu: şunlardan uyanlar: " + ", ".join(KONULAR) + ". "
           "aciklama: fotoğrafta görüneni anlatan, en çok 10 kelimelik nötr Türkçe açıklama (yer adı biliniyorsa ekle); "
           "aciklama_en: aynısı İngilizce. odak_x, odak_y: fotoğrafın en önemli noktası (yüzde). "
           "yuzler: fotoğraftaki her insan yüzünün kutusu, yüzde olarak [[x0, y0, x1, y1], ...]; küçük ve uzaktaki yüzler dahil. Yüz yoksa [].")


# ------------------------------------------------------------------ sözlük ve eşleştirme (taslak4.js ile aynı kurallar)
def sozluk():
    return json.load(open(os.path.join(KOK, "site", "gorsel-yerler.json"), encoding="utf-8"))


def norm(s):
    s = unicodedata.normalize("NFC", str(s or "")).replace("İ", "i").replace("I", "i").lower().replace("ı", "i").replace("̇", "")
    return s.replace("’", "'").replace("`", "'")


HARF = "a-z0-9çğöşüâîûéèêàáíóú؀-ۿ"


def _rx(esler):
    parca = []
    for e in sorted(esler, key=len, reverse=True):
        e = norm(e)
        if e.endswith("*"):
            parca.append(re.escape(e[:-1]))
        elif e.endswith("'"):
            parca.append(re.escape(e))
        else:
            parca.append(re.escape(e) + f"(?![{HARF}])")
    return re.compile(f"(?<![{HARF}])(?:" + "|".join(parca) + ")")


class Eslestirici:
    def __init__(self, S=None):
        S = S or sozluk()
        self.Y = {y["k"]: y for y in S["yerler"]}
        self.yrx = [(y["k"], _rx(y["es"]), [norm(h) for h in y.get("haric", [])]) for y in S["yerler"]]
        self.krx = [(k["k"], _rx(k["es"])) for k in S["konular"]]

    def yerler(self, metin):
        """Metindeki yerler (en özel olan önce): içi içe geçen eşleşmelerde uzun olan kalır ("Ürdün Vadisi" > "Ürdün")."""
        m = norm(metin)
        bulunan = []
        for k, rx, haric in self.yrx:
            # hariç ifadeler ("yeniden refah", "aksa şehitleri hastanesi"): eşleşme bunların içindeyse sayılmaz
            hs = [(i.start(), i.start() + len(h)) for h in haric for i in re.finditer(re.escape(h), m)]
            for x in rx.finditer(m):
                if any(a <= x.start() < c for a, c in hs):
                    continue
                bulunan.append((x.start(), x.end(), k))
        bulunan = [b for b in bulunan if not any(o[0] <= b[0] and b[1] <= o[1] and (o[1] - o[0]) > (b[1] - b[0]) for o in bulunan)]
        sira = []
        for _, _, k in sorted(bulunan):
            if k not in sira:
                sira.append(k)
        return sira

    def ata(self, k):
        z, y = [], self.Y.get(k, {}).get("ust")
        while y and y not in z:
            z.append(y)
            y = self.Y.get(y, {}).get("ust")
        return z

    def konular(self, metin):
        m = norm(metin)
        return [k for k, rx in self.krx if rx.search(m)]


# ------------------------------------------------------------------ banka dosyası
def _yol(cikti, *p):
    return os.path.join(cikti, "banka", *p)


def oku(cikti):
    try:
        b = json.load(open(_yol(cikti, "banka.json"), encoding="utf-8"))
    except (OSError, ValueError):
        b = {"gorseller": [], "sira": 0}
    try:
        b["red"] = json.load(open(_yol(cikti, "red.json"), encoding="utf-8"))
    except (OSError, ValueError):
        b.setdefault("red", [])
    return b


SITE_ALAN = ("id", "tur", "url", "yol", "insani", "yer", "konu", "yil", "kalite", "odak", "atif", "ac", "ac_en", "tarih")


def yaz(cikti, b):
    """banka.json (tam kayıt, toplayıcı için), red.json (denetimden geçmeyenler), site.json (sayfanın okuduğu yalın liste)."""
    os.makedirs(_yol(cikti), exist_ok=True)
    b["guncellendi"] = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    b["gorseller"].sort(key=lambda g: (g["tur"], g["id"]))
    red = b.pop("red", [])
    json.dump(b, open(_yol(cikti, "banka.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(red, open(_yol(cikti, "red.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    onay = _liste("banka-onay.json")
    for g in b["gorseller"]:
        if g["tur"] == "bulanik":
            g["onay"] = g["id"] in onay
    # bulanıklaştırılmış insanlı fotoğraflar editör onayından (toplayici/banka-onay.json) önce sitede görünmez
    site = [{k: g[k] for k in SITE_ALAN if g.get(k) not in (None, "", [])} for g in b["gorseller"] if g["tur"] != "bulanik" or g.get("onay")]
    json.dump({"guncellendi": b["guncellendi"], "gorseller": site}, open(_yol(cikti, "site.json"), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))
    b["red"] = red


def _kimlik(sayfa):
    return "f-" + hashlib.sha1(sayfa.encode()).hexdigest()[:10]


def _liste(ad):
    try:
        return set(json.load(open(os.path.join(KOK, "toplayici", ad), encoding="utf-8")))
    except (OSError, ValueError):
        return set()


def bulaniklastir(veri, yuzler):
    """Yüz kutularını güçlü Gauss bulanıklığıyla kapatır; kutular %15 büyütülür. Özgün görüntü saklanmaz. Döndürür: JPEG baytları."""
    import io
    from PIL import Image, ImageFilter
    im = Image.open(io.BytesIO(veri)).convert("RGB")
    if im.width > 1600:
        im = im.resize((1600, round(im.height * 1600 / im.width)))
    W, H = im.size
    n = 0
    for k in yuzler or []:
        try:
            x0, y0, x1, y1 = [float(v) for v in k][:4]
        except (TypeError, ValueError):
            continue
        gx, gy = (x1 - x0) * .15, (y1 - y0) * .15
        kutu = (max(0, int((x0 - gx) * W / 100)), max(0, int((y0 - gy) * H / 100)), min(W, int((x1 + gx) * W / 100)), min(H, int((y1 + gy) * H / 100)))
        if kutu[2] - kutu[0] < 2 or kutu[3] - kutu[1] < 2:
            continue
        p = im.crop(kutu)
        p = p.resize((max(1, p.width // 12), max(1, p.height // 12))).resize(p.size).filter(ImageFilter.GaussianBlur(max(4, p.width // 6)))
        im.paste(p, kutu); n += 1
    if not n:
        return None
    out = io.BytesIO(); im.save(out, "JPEG", quality=84, optimize=True)
    return out.getvalue()


def _el_red():
    """Yöneticinin bankadan çıkardığı görseller: toplayici/banka-red.json (kimlik ya da Commons sayfa adresi listesi)."""
    try:
        return set(json.load(open(os.path.join(KOK, "toplayici", "banka-red.json"), encoding="utf-8")))
    except (OSError, ValueError):
        return set()


# ------------------------------------------------------------------ 1) Commons fotoğrafları
def _adaylar(y, GD):
    a = []
    for kat in y.get("kat", []):
        try:
            a += GD._commons({"generator": "categorymembers", "gcmtitle": "Category:" + kat, "gcmtype": "file", "gcmlimit": 40})
        except Exception as e:   # noqa: BLE001
            print("  kategori", kat, e)
    for q in y.get("ara", []):
        try:
            a += GD._commons({"generator": "search", "gsrsearch": "filetype:bitmap " + q, "gsrnamespace": 6, "gsrlimit": 20})
        except Exception as e:   # noqa: BLE001
            print("  arama", q, e)
    if y.get("lat") is not None and y.get("r", 9) <= 0.3:
        # Gazze'de dar yarıçap: şeridin dışından (sınırın öbür yanından) fotoğraf gelmesin
        yari = 2500 if (y["k"] == "gazze" or y.get("ust") == "gazze") else 8000
        try:
            a += GD._commons({"generator": "geosearch", "ggscoord": f"{y['lat']}|{y['lon']}", "ggsradius": yari, "ggslimit": 30, "ggsnamespace": 6})
        except Exception as e:   # noqa: BLE001
            print("  konum", y["k"], e)
    gor, cikti = set(), []
    for x in sorted(a, key=lambda x: -x.get("puan", 0)):
        if x.get("sayfa") and x["sayfa"] not in gor:
            gor.add(x["sayfa"])
            cikti.append(x)
    return cikti


def _gundem_yerleri(E, kok_veri):
    """Şu an Gündem'de geçen yerler (çok geçen önce)."""
    try:
        g = json.load(open(os.path.join(kok_veri, "data", "gundem.json"), encoding="utf-8"))
    except (OSError, ValueError):
        return []
    say = {}
    for o in g.get("olaylar", []):
        for k in E.yerler(" ".join(str(o.get(a) or "") for a in ("baslik", "baslik_en", "yer_ad"))):
            say[k] = say.get(k, 0) + 1
    return sorted(say, key=lambda k: -say[k])


def fotolar(cikti, b, E, anahtar, model, kok_veri="."):
    import gorsel_denetim as GD
    import gunluk_gorsel as GG
    yerler = list(E.Y.values())
    say = {}
    for g in b["gorseller"]:
        if g["tur"] == "foto":
            for k in g["yer"]:
                say[k] = say.get(k, 0) + 1
    # önce Gündem'deki, bankada az fotoğrafı olan yerler; sonra sırayla bütün sözlük
    once = [k for k in _gundem_yerleri(E, kok_veri) if say.get(k, 0) < 6][:3]
    sira = b.get("sira", 0) % len(yerler)
    dongu = [y["k"] for y in yerler[sira:] + yerler[:sira]]
    sirali = [k for k in dongu if k not in once][:max(1, YER_SAYISI - len(once))]
    secilen = once + sirali
    b["sira"] = (yerler.index(E.Y[sirali[-1]]) + 1) % len(yerler)
    bilinen = {g.get("sayfa") for g in b["gorseller"] if g.get("sayfa")}
    red = set(b.get("red", [])) | _el_red()
    deneme = DENEME
    for k in secilen:
        y = E.Y[k]
        adaylar = _adaylar(y, GD)
        print(f"{k}: {len(adaylar)} aday (bankada {say.get(k, 0)})")
        yeni = 0
        for a in adaylar:
            if deneme <= 0 or yeni >= 4:
                break
            s = a["sayfa"]
            if s in bilinen or s in red or _kimlik(s) in red:
                continue
            ad = urllib.parse.unquote(s.rsplit("/", 1)[-1]).replace("_", " ")
            if GG.YASAK_KAYNAK.search(a["atif"]) or GG.YASAK_KAYNAK.search(ad):
                red.add(s); continue
            yil = a.get("yil")
            if yil is not None and yil < 2005:
                red.add(s); continue
            # dosya adı ya da Commons kategorileri bu yeri (ya da altındaki, üstündeki bir yeri) anmalı; başka bir yeri anıp
            # bunu anmıyorsa alınmaz (Gazze aramasında sınırın öbür yanı, Golan aramasında Tel Aviv gibi)
            adda = E.yerler(ad + " " + a.get("kat", ""))
            agac = {k, *E.ata(k)}
            if not any(x in agac or k in E.ata(x) for x in adda):
                red.add(s); continue
            deneme -= 1
            time.sleep(4)   # Wikimedia'nın istek sınırı
            try:
                veri, tur = GD._indir(a["url"])
                if not veri:
                    continue
                c = GG._gemini(anahtar, model, veri, tur, TALIMAT.format(yer=y["ad"], yer_en=y["en"]))
            except Exception as e:   # noqa: BLE001
                print("  denetim hatası", ad[:60], e)
                if "429" in str(e):
                    print("  Wikimedia istek sınırı: bu çalıştırmada bu kadar")
                    deneme = 0
                continue
            try:
                kalite = int(c.get("kalite") or 0)
            except (TypeError, ValueError):
                kalite = 0
            uygun = all(c.get(x) is False for x in (BAYRAK if k in INSANSIZ_YER or "gazze" in E.ata(k) else BAYRAK_INSANLI)) and c.get("yer_uyumlu") is True and kalite >= 3
            print("  " + ("uygun" if uygun else "red"), ad[:70], {x: c.get(x) for x in ("insan", "asker", "yer_uyumlu", "kalite")})
            insanli_yer = not (k in INSANSIZ_YER or "gazze" in E.ata(k))
            if (not uygun and insanli_yer and (c.get("cocuk") or c.get("aci")) and c.get("yuzler")
                    and all(c.get(x) is False for x in ("siddet", "mustehcen", "asker", "silah", "yazi_grafik", "bayrak_sembol"))
                    and c.get("yer_uyumlu") is True and kalite >= 3):
                # çocuk ya da yas: yüzler bulanıklaştırılır, editör onayına düşer, yalnız insani durum haberlerinde kullanılır
                try:
                    bv = bulaniklastir(veri, c.get("yuzler"))
                except Exception as e:   # noqa: BLE001
                    print("  bulanıklaştırma hatası", e); bv = None
                if bv:
                    kim = _kimlik(s)
                    os.makedirs(_yol(cikti, "bulanik"), exist_ok=True)
                    open(_yol(cikti, "bulanik", kim + ".jpg"), "wb").write(bv)
                    b["gorseller"].append({"id": kim, "tur": "bulanik", "yol": "banka/bulanik/" + kim + ".jpg", "sayfa": s, "insani": True,
                                           "atif": a["atif"] + " · yüzler Alboroto tarafından bulanıklaştırıldı", "yer": [k],
                                           "konu": [x for x in (c.get("konu") or []) if x in KONULAR][:4], "yil": yil, "kalite": kalite,
                                           "ac": str(c.get("aciklama") or "")[:110], "ac_en": str(c.get("aciklama_en") or "")[:110],
                                           "eklendi": dt.date.today().isoformat()})
                    bilinen.add(s); yeni += 1
                    print("  bulanık, onay bekliyor", ad[:60])
                    continue
            if not uygun:
                red.add(s); continue
            # etiket: dosya adında ya da açıklamada bu yerin altındaki daha özel bir yer geçiyorsa o
            ozel = [x for x in E.yerler(ad + " " + a.get("kat", "") + " " + str(c.get("aciklama_en") or "")) if x == k or k in E.ata(x)]
            konu = [x for x in (c.get("konu") or []) if x in KONULAR][:4]
            try:
                odak = f'{max(0, min(100, int(c.get("odak_x", 50))))}% {max(0, min(100, int(c.get("odak_y", 45))))}%'
            except (TypeError, ValueError):
                odak = "50% 45%"
            b["gorseller"].append({"id": _kimlik(s), "tur": "foto", "url": a["url"], "sayfa": s, "atif": a["atif"],
                                   "yer": ozel[:2] or [k], "konu": konu, "yil": yil, "kalite": kalite, "odak": odak,
                                   "ac": str(c.get("aciklama") or "")[:110], "ac_en": str(c.get("aciklama_en") or "")[:110],
                                   "eklendi": dt.date.today().isoformat()})
            bilinen.add(s)
            yeni += 1
    # yer başına üst sınır: kalitesi düşük ve eski olanlar düşer
    tut, grup = [], {}
    for g in b["gorseller"]:
        if g["tur"] != "foto":
            tut.append(g); continue
        grup.setdefault(g["yer"][0], []).append(g)
    for L in grup.values():
        L.sort(key=lambda g: (-(g.get("kalite") or 0), -(g.get("yil") or 0)))
        tut += L[:YER_EN_COK_FOTO]
    b["gorseller"] = [g for g in tut if g["id"] not in red and g.get("sayfa") not in red]
    b["red"] = sorted(red)[-6000:]


# ------------------------------------------------------------------ 2) uydu ve dosya fotoğrafları (var olan görseller)
UYDU_YER = {"gazze-kenti": ["gazze-kenti"], "kuzey": ["cebaliye", "beyt-lahiya", "beyt-hanun"], "orta": ["deyr-el-belah", "nuseyrat"],
            "han-yunus": ["han-yunus"], "refah": ["refah"]}


def mevcutlar(cikti, b, E):
    b["gorseller"] = [g for g in b["gorseller"] if g["tur"] not in ("uydu", "dosya")]
    try:
        u = json.load(open(os.path.join(cikti, "uydu", "uydu.json"), encoding="utf-8"))
        atif = "Copernicus Sentinel-2, ESA · işleme: Alboroto"
        if os.path.exists(os.path.join(cikti, "uydu", "gazze.jpg")):
            b["gorseller"].append({"id": "u-gazze", "tur": "uydu", "yol": "uydu/gazze.jpg", "yer": ["gazze"], "konu": [],
                                   "tarih": u.get("tarih"), "atif": atif})
        for x in u.get("galeri", []):
            if os.path.exists(os.path.join(cikti, "uydu", x["simdi"])):
                b["gorseller"].append({"id": "u-" + x["id"], "tur": "uydu", "yol": "uydu/" + x["simdi"], "yer": UYDU_YER.get(x["id"], ["gazze"]),
                                       "konu": [], "tarih": u.get("tarih"), "atif": atif})
    except (OSError, ValueError):
        pass
    try:
        d = json.load(open(os.path.join(cikti, "uydu", "dosya", "dosya.json"), encoding="utf-8"))
        for did, x in d.items():
            yer = E.yerler((x.get("yer") or "") + " " + (x.get("yer_en") or ""))
            if yer and os.path.exists(os.path.join(cikti, "uydu", "dosya", x["dosya"])):
                b["gorseller"].append({"id": "u-d-" + did, "tur": "uydu", "yol": "uydu/dosya/" + x["dosya"], "yer": yer[:2], "konu": [],
                                       "tarih": x.get("tarih"), "atif": "Copernicus Sentinel-2, ESA · işleme: Alboroto"})
    except (OSError, ValueError, AttributeError):
        pass
    # dosya fotoğrafları (toplayici/dosya_foto.json; elle seçilmiş, künyeli): yeri açıklamasından
    try:
        df = json.load(open(os.path.join(cikti, "dosya-foto", "kapak.json"), encoding="utf-8"))
    except (OSError, ValueError):
        df = []
    for x in df:
        yer = E.yerler((x.get("tr") or "") + " " + (x.get("en") or ""))
        if yer and os.path.exists(os.path.join(cikti, "dosya-foto", x["dosya"])):
            yazar = re.sub(r"^(.+?)\s*\1$", r"\1", str(x.get("yazar") or "")).strip()
            b["gorseller"].append({"id": "d-" + x["ad"], "tur": "dosya", "yol": "dosya-foto/" + x["dosya"], "yer": yer[:2], "konu": [],
                                   "ac": x.get("tr", ""), "ac_en": x.get("en", ""), "sayfa": x.get("sayfa"),
                                   "atif": f'{yazar or "Wikimedia Commons"} · {x.get("lisans", "")} · Wikimedia Commons'})
    # günlük Gazze yıkım fotoğrafları (gunluk_gorsel.py; aynı kurallarla denetlenmiş): bankaya foto olarak
    try:
        gf = json.load(open(os.path.join(cikti, "gazze-foto.json"), encoding="utf-8")).get("fotolar", [])
    except (OSError, ValueError):
        gf = []
    bilinen = {g.get("sayfa") for g in b["gorseller"]}
    red = set(b.get("red", [])) | _el_red()
    for f in gf:
        if f["sayfa"] in bilinen or f["sayfa"] in red:
            continue
        ad = urllib.parse.unquote(f["sayfa"].rsplit("/", 1)[-1]).replace("_", " ")
        yer = [x for x in E.yerler(ad + " " + (f.get("aciklama_en") or "")) if x == "gazze" or "gazze" in E.ata(x)]
        b["gorseller"].append({"id": _kimlik(f["sayfa"]), "tur": "foto", "url": f["url"], "sayfa": f["sayfa"], "atif": f["atif"],
                               "yer": yer[:2] or ["gazze"], "konu": ["yikim"], "yil": f.get("yil"), "kalite": 3, "odak": "50% 45%",
                               "ac": f.get("aciklama", ""), "ac_en": f.get("aciklama_en", ""), "eklendi": dt.date.today().isoformat()})
        bilinen.add(f["sayfa"])


# ------------------------------------------------------------------ 3) konum haritaları
G, Y_ = 1200, 750      # 16:10
# kara halkaları çizgisiz doldurulur: ülke halkalarının ortak kenarı (Gazze ve Batı Şeria ile İsrail arası) çizgi olarak görünmesin;
# sınır yalnızca altlığın "sinir" katmanından gelir (Filistin'in içi ve Golan orada zaten yok)
RENK = {"deniz": "#d6e0db", "kara": "#f7f6f1", "kiyi": "#c3cac4", "sinir": "#a7afa8", "nokta": "#d0453b"}


def _altlik():
    yakin = json.load(open(os.path.join(KOK, "site", "bolge-harita-yakin.json"), encoding="utf-8"))
    genis = json.load(open(os.path.join(KOK, "site", "bolge-harita.json"), encoding="utf-8"))
    return yakin, genis


def _kirp(halka, p):
    from bolge_haritasi_yakin import _kirp as k
    return k(halka, p)


def _cizgi_kirp(hat, p):
    """Çoklu çizgiyi pencereye kırpar (pencere dışına taşan parçalar atılır, bölünür)."""
    b, g, d, k = p
    ic = lambda q: b <= q[0] <= d and g <= q[1] <= k   # noqa: E731
    parcalar, cur = [], []
    for q in hat:
        if ic(q):
            cur.append(q)
        else:
            if len(cur) > 1:
                parcalar.append(cur)
            cur = []
    if len(cur) > 1:
        parcalar.append(cur)
    return parcalar


def _halka_dp(h, tol):
    """Kapalı halkayı sadeleştirir: ilk ve son nokta aynıysa Douglas-Peucker halkayı tek çizgiye indirir; ikiye bölünerek yapılır."""
    from bolge_haritasi import _dp
    h = list(h)
    if len(h) > 1 and h[0] == h[-1]:
        h = h[:-1]
    if len(h) < 8:
        return h
    i = max(range(len(h)), key=lambda j: (h[j][0] - h[0][0]) ** 2 + (h[j][1] - h[0][1]) ** 2)
    return _dp(h[:i + 1], tol)[:-1] + _dp(h[i:] + [h[0]], tol)[:-1]


def _katman(p, kaynak, genis_mi, olc, tol):
    """Pencere p (batı, güney, doğu, kuzey) için kara yolu ve sınır yolu (SVG path d)."""
    from bolge_haritasi import _dp
    yx, yy = (p[2] - p[0]) / 2, (p[3] - p[1]) / 2
    pp = (p[0] - yx * .05, p[1] - yy * .05, p[2] + yx * .05, p[3] + yy * .05)   # kenarda kıyı çizgisi görünmesin
    halkalar = [h for poli in kaynak["kara"] for h in poli] if genis_mi else kaynak["kara"]
    kara = []
    for h in halkalar:
        xs = [q[0] for q in h]; ys = [q[1] for q in h]
        if max(xs) < pp[0] or min(xs) > pp[2] or max(ys) < pp[1] or min(ys) > pp[3]:
            continue
        k = _halka_dp(_kirp([tuple(q) for q in h], pp), tol)
        if len(k) >= 3:
            kara.append("M" + "L".join(f"{x} {y_}" for x, y_ in map(olc, k)) + "Z")
    sinir = []
    for hat in kaynak["sinir"]:
        for parca in _cizgi_kirp([tuple(q) for q in hat], pp):
            parca = _dp(parca, tol)
            if len(parca) > 1:
                sinir.append("M" + "L".join(f"{x} {y_}" for x, y_ in map(olc, parca)))
    return "".join(kara), "".join(sinir)


def _pencere(lat0, lon0, r, oran):
    import math
    yy = r
    yx = r * oran / math.cos(math.radians(lat0))
    return (lon0 - yx, lat0 - yy, lon0 + yx, lat0 + yy)


def _kaynak(p, yakin, genis):
    W = yakin["pencere"]
    if p[0] >= W[0] and p[1] >= W[1] and p[2] <= W[2] and p[3] <= W[3]:
        return yakin, False
    if p[0] >= -20 and p[2] <= 65 and p[1] >= 5 and p[3] <= 48:
        return genis, True
    return None, None


def _olcek(p, lat0, gen_px):
    """Ölçek çubuğu: harita genişliğinin yaklaşık altıda biri, 1-2-5 basamaklı km."""
    import math
    km = (p[2] - p[0]) * 111.32 * math.cos(math.radians(lat0))
    hedef = km / 6
    b = 10 ** math.floor(math.log10(hedef))
    n = max((x * b for x in (1, 2, 5, 10) if x * b <= hedef), default=b)
    return n, n / km * gen_px


def harita_svg(y, yakin, genis):
    lat0, lon0, r = y["lat"], y["lon"], max(y.get("r") or 0.1, 0.035)
    p = _pencere(lat0, lon0, r, G / Y_)
    kaynak, genis_mi = _kaynak(p, yakin, genis)
    if not kaynak:
        return None
    olc = lambda q: (round((q[0] - p[0]) / (p[2] - p[0]) * G, 1), round((p[3] - q[1]) / (p[3] - p[1]) * Y_, 1))   # noqa: E731
    kara, sinir = _katman(p, kaynak, genis_mi, olc, (p[3] - p[1]) / Y_ * 0.8)
    cx, cy = G / 2, Y_ / 2
    govde = [f'<rect width="{G}" height="{Y_}" fill="{RENK["deniz"]}"/>',
             f'<path d="{kara}" fill="{RENK["kara"]}"/>']
    if sinir:
        govde.append(f'<path d="{sinir}" fill="none" stroke="{RENK["sinir"]}" stroke-width="1.8" stroke-dasharray="8 6" stroke-linecap="round"/>')
    govde += [f'<circle cx="{cx}" cy="{cy}" r="58" fill="{RENK["nokta"]}" fill-opacity=".10"/>',
              f'<circle cx="{cx}" cy="{cy}" r="30" fill="{RENK["nokta"]}" fill-opacity=".20"/>',
              f'<circle cx="{cx}" cy="{cy}" r="13" fill="{RENK["nokta"]}" stroke="#fff" stroke-width="4"/>']
    # ölçek (sağ alt)
    km, uz = _olcek(p, lat0, G)
    x1, x0 = G - 44, G - 44 - uz
    govde.append(f'<g fill="none" stroke="#5f6863" stroke-width="2.4"><path d="M{x0:.1f} {Y_ - 52}V{Y_ - 40}H{x1}V{Y_ - 52}"/></g>'
                 f'<text x="{(x0 + x1) / 2:.1f}" y="{Y_ - 60}" text-anchor="middle" font-family="Plus Jakarta Sans,Helvetica,Arial,sans-serif" '
                 f'font-size="22" font-weight="600" fill="#5f6863">{km:g} km</text>')
    # yer belirleyici (sol alt): altı kat uzaktan bölge, içinde ana kare
    ri = max(r * 6, 1.1)
    pi = _pencere(lat0, lon0, ri, 1.6)
    ki, gi = _kaynak(pi, yakin, genis)
    while not ki and ri > r * 2.5:   # altlığın dışına taşıyorsa biraz yaklaş
        ri *= .8
        pi = _pencere(lat0, lon0, ri, 1.6)
        ki, gi = _kaynak(pi, yakin, genis)
    if ki and r < 2:
        IW, IH, IX, IY = 272, 170, 28, Y_ - 28 - 170
        oi = lambda q: (round(IX + (q[0] - pi[0]) / (pi[2] - pi[0]) * IW, 1), round(IY + (pi[3] - q[1]) / (pi[3] - pi[1]) * IH, 1))   # noqa: E731
        ka, si = _katman(pi, ki, gi, oi, (pi[3] - pi[1]) / IH * 0.8)
        (ax, ay), (bx, by) = oi((p[0], p[3])), oi((p[2], p[1]))
        ax, ay, bx, by = max(ax, IX), max(ay, IY), min(bx, IX + IW), min(by, IY + IH)
        if bx - ax < 8:
            mx, my = (ax + bx) / 2, (ay + by) / 2; ax, bx, ay, by = mx - 4, mx + 4, my - 4, my + 4
        govde.append(f'<defs><clipPath id="ic"><rect x="{IX}" y="{IY}" width="{IW}" height="{IH}" rx="10"/></clipPath></defs>'
                     f'<g clip-path="url(#ic)"><rect x="{IX}" y="{IY}" width="{IW}" height="{IH}" fill="{RENK["deniz"]}"/>'
                     f'<path d="{ka}" fill="{RENK["kara"]}"/>'
                     + (f'<path d="{si}" fill="none" stroke="{RENK["sinir"]}" stroke-width="1.2" stroke-dasharray="4 3"/>' if si else "")
                     + f'<rect x="{ax:.1f}" y="{ay:.1f}" width="{bx - ax:.1f}" height="{by - ay:.1f}" fill="{RENK["nokta"]}" fill-opacity=".15" stroke="{RENK["nokta"]}" stroke-width="2.4"/></g>'
                     f'<rect x="{IX}" y="{IY}" width="{IW}" height="{IH}" rx="10" fill="none" stroke="#fff" stroke-width="5"/>'
                     f'<rect x="{IX}" y="{IY}" width="{IW}" height="{IH}" rx="10" fill="none" stroke="{RENK["kiyi"]}" stroke-width="1.2"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {G} {Y_}" width="{G}" height="{Y_}">' + "".join(govde) + "</svg>"


def haritalar(cikti, b, E):
    yakin, genis = _altlik()
    os.makedirs(_yol(cikti, "harita"), exist_ok=True)
    surum = hashlib.sha1(json.dumps([RENK, G, Y_]).encode()).hexdigest()[:6]
    var = {g["id"]: g for g in b["gorseller"] if g["tur"] == "harita"}
    yeni = []
    for y in E.Y.values():
        if y.get("lat") is None:
            continue
        kim = "h-" + y["k"]
        imza = f'{surum}:{y["lat"]}:{y["lon"]}:{y.get("r")}'
        dosya = _yol(cikti, "harita", y["k"] + ".svg")
        if kim in var and var[kim].get("imza") == imza and os.path.exists(dosya):
            yeni.append(var[kim]); continue
        svg = harita_svg(y, yakin, genis)
        if not svg:
            continue
        open(dosya, "w", encoding="utf-8").write(svg)
        yeni.append({"id": kim, "tur": "harita", "yol": "banka/harita/" + y["k"] + ".svg", "yer": [y["k"]], "konu": [], "imza": imza})
    b["gorseller"] = [g for g in b["gorseller"] if g["tur"] != "harita"] + yeni
    print("konum haritası:", len(yeni))


if __name__ == "__main__":
    cikti = sys.argv[1] if len(sys.argv) > 1 else "cikti"
    kok_veri = sys.argv[2] if len(sys.argv) > 2 else "."
    E = Eslestirici()
    b = oku(cikti)
    for adim in (lambda: haritalar(cikti, b, E), lambda: mevcutlar(cikti, b, E)):
        try:
            adim()
        except Exception as e:   # noqa: BLE001
            print("banka adımı hatası:", e)
    anahtar = os.environ.get("GEMINI_API_KEY")
    if anahtar and os.environ.get("BANKA_FOTO", "1") != "0":
        model = os.environ.get("GEMINI_MODEL")
        if not model:
            try:
                import topla
                model = (topla.gemini_modeller(anahtar) or ["gemini-3.5-flash-lite"])[0]
            except Exception as e:   # noqa: BLE001  (toplayıcının bağımlılıkları bu iş akışında kurulu değil)
                print("model listesi alınamadı:", e)
                model = "gemini-3.5-flash-lite"
        print("model:", model)
        try:
            fotolar(cikti, b, E, anahtar, model, kok_veri)
        except Exception as e:   # noqa: BLE001
            print("fotoğraf adımı hatası:", e)
    yaz(cikti, b)
    tur = {}
    for g in b["gorseller"]:
        tur[g["tur"]] = tur.get(g["tur"], 0) + 1
    print("banka:", tur)
