"""Ana sayfa manşeti: Al Jazeera ve The Jerusalem Post'un aynı konudaki en yeni başlık çifti (yayin_hazirla.py, her yayında).

Manşet eskiden Gündem'in en yüksek puanlı olayıydı; yapay zekâ kümelemesi durunca aynı olay günlerce tepede kalıyordu.
Şimdi iki yayının son 18 saatteki başlıkları karşılaştırılır: ortak özel isimler (iki yayında da az geçen kelimeler
daha ağır basar) aynı konuyu gösterir. En yeni çift manşet olur; önce Al Jazeera'nın, sonra Jerusalem Post'un başlığı.
Çift bir Gündem olayına denk gelirse olayın başlığı ve "kim nasıl yazdı" bağlantısı da gösterilir.
Çıktı: data/manset.json. Yapay zekâ kullanmaz; başlıkların Türkçe ve İngilizceleri toplayıcının çevirisinden gelir.
"""
import datetime as dt
import json
import math
import os
import re

AJ = {25: "Al Jazeera", 26: "Al Jazeera"}     # İngilizce ve Arapça siteler
JP = {20: "The Jerusalem Post"}
PENCERE_SAAT = 18      # iki başlık da son bu kadar saat içinde
ARALIK_SAAT = 12       # iki başlık arasındaki en büyük fark

DUR = set("""the and for with from after over into says said amid against about will that this have has more than their they
were been news live report reports new year years week weeks first last two three four five what when where while which who
whom why how not but its also could would should may might must after before under between during since until upon
amid among across along around behind beyond near off onto toward towards within without because there here than then
just only even still back down out up again very much many most some such each every other another any all both few""".split())


def _tarih(t):
    try:
        return dt.datetime.fromisoformat(str(t).replace("Z", "+00:00"))
    except ValueError:
        return None


def _en(h):
    """Eşleştirme için İngilizce başlık."""
    if h.get("dil") == "en" and h.get("baslik_orj"):
        return h["baslik_orj"]
    return h.get("baslik_en") or ""


ONEK = re.compile(r"^\s*(?:son dakika|breaking|urgent|acil|عاجل)\s*[|:\-–]\s*", re.I)


def temiz(s):
    """Telegram başlıklarındaki "Son dakika |" öneki ve # işaretleri."""
    if not s:
        return s
    s = ONEK.sub("", s.strip())
    s = re.sub(r"#(\w)", r"\1", s)
    return s[:1].upper() + s[1:]


def _goster(h):
    tr = h.get("baslik_tr") or (h.get("baslik_orj") if h.get("dil") == "tr" else None)
    en = h.get("baslik_en") or (h.get("baslik_orj") if h.get("dil") == "en" else None)
    return temiz(tr), temiz(en)


def _kelimeler(s):
    s = s.lower().replace("’", "'")
    out = set()
    for w in re.findall(r"[a-z][a-z'\-]{2,}", s):
        w = re.sub(r"'s$", "", w).strip("'-")
        if len(w) < 4 or w in DUR:
            continue
        if len(w) > 5 and w.endswith("s") and not w.endswith("ss"):
            w = w[:-1]
        out.add(w)
    return out


def sec(haberler, olaylar, simdi=None, kaynak_ad=None, red=frozenset()):
    simdi = simdi or dt.datetime.now(dt.timezone.utc)
    alt = simdi - dt.timedelta(hours=PENCERE_SAAT)
    havuz = []
    for h in haberler:
        k = h.get("kaynak")
        if k not in AJ and k not in JP or h.get("ilgili") is False:
            continue
        t = _tarih(h.get("tarih"))
        en = _en(h)
        tr, en_g = _goster(h)
        if not t or t < alt or t > simdi + dt.timedelta(minutes=30) or not en or not (tr and en_g):
            continue
        havuz.append((h, t, _kelimeler(en)))
    if not havuz:
        return None
    # kelime ağırlığı: iki yayında da sık geçen kelime (Israel, Gaza...) az, ender özel isim çok sayılır
    df = {}
    for _, _, W in havuz:
        for w in W:
            df[w] = df.get(w, 0) + 1
    N = len(havuz)
    idf = {w: math.log(N / c) for w, c in df.items()}
    aj = [x for x in havuz if x[0]["kaynak"] in AJ]
    jp = [x for x in havuz if x[0]["kaynak"] in JP]
    adaylar = []
    for ha, ta, Wa in aj:
        for hj, tj, Wj in jp:
            if abs((ta - tj).total_seconds()) > ARALIK_SAAT * 3600:
                continue
            if ha["id"] + "|" + hj["id"] in red:   # panelde editörün reddettiği eşleşme
                continue
            ortak = Wa & Wj
            if len(ortak) < 2:
                continue
            puan = sum(idf[w] for w in ortak)
            if puan < 7.5 or max(idf[w] for w in ortak) < 3:
                continue
            # konunun büyüklüğü: havuzda bu ortak kelimelerden en az ikisini taşıyan başlık sayısı
            kume = sum(1 for _, _, W in havuz if len(W & ortak) >= 2)
            adaylar.append((min(ta, tj), puan, ha, hj, sorted(ortak, key=lambda w: -idf[w]), kume))
    if not adaylar:
        return None
    # en yeni çiftten geriye altı saat içindekiler arasında iki yayının en çok yazdığı ve en güçlü eşleşen konu
    son = max(a[0] for a in adaylar)
    yakin = [a for a in adaylar if a[0] >= son - dt.timedelta(hours=6)]
    yakin.sort(key=lambda a: (a[1] * math.log(1 + a[5]), a[0]), reverse=True)
    _, puan, ha, hj, ortak, _k = yakin[0]
    kimlik = {ha["id"], hj["id"]}
    olay = next((o["id"] for o in olaylar if kimlik & set(o.get("haberler") or [])), None)

    def kayit(h, ad):
        tr, en = _goster(h)
        return {"id": h["id"], "k": h["kaynak"], "ad": ad, "tr": tr, "en": en, "tarih": h.get("tarih"), "url": h.get("url"),
                "gorsel": h.get("gorsel") if h.get("gorsel_ok") is True else None}
    return {"guncellendi": simdi.isoformat(timespec="seconds"), "olay": olay, "puan": round(puan, 2), "ortak": ortak[:6],
            "aj": kayit(ha, AJ[ha["kaynak"]]), "jp": kayit(hj, JP[hj["kaynak"]])}


def yaz(kok):
    def oku(y, v):
        try:
            return json.load(open(os.path.join(kok, y), encoding="utf-8"))
        except (OSError, ValueError):
            return v
    H = oku("data/haberler.json", {})
    H = H.get("haberler", []) if isinstance(H, dict) else H
    if not H:   # yerelde yalnız ilk listeler olabilir
        H = (oku("data/haberler-ilk.json", {}) or {}).get("haberler", []) + (oku("data/haberler-akis.json", {}) or {}).get("haberler", [])
    O = (oku("data/gundem.json", {}) or {}).get("olaylar", [])
    red = set(oku("data/panel/manset-red.json", []) or [])
    m = sec(H, O, red)
    yol = os.path.join(kok, "data", "manset.json")
    if m:
        json.dump(m, open(yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    elif os.path.exists(yol):
        os.remove(yol)
    return m


if __name__ == "__main__":
    import sys
    m = yaz(sys.argv[1] if len(sys.argv) > 1 else ".")
    print(json.dumps(m, ensure_ascii=False, indent=1) if m else "eşleşme yok")
