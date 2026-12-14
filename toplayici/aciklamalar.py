"""Tarafların açıklamaları: silahlı örgütlerin kendi Telegram kanallarından yaptığı açıklamaları kendi dilimizle haber yapar.

İlke (editörün Kasım 2026 kararı):
  - Yalnızca sitede, ayrı bir sayfada (aciklamalar.html). Instagram, X ve Telegram kanalına gitmez.
  - Görsel, video ve kanal bağlantısı yayımlanmaz. Her açıklamayı yapay zekâ bizim sesimizle, sahibine
    bağlayarak yeniden yazar: "Kassam Tugayları ... açıkladı / iddia etti".
  - Özgün metin (Aralık 2026 kararı): okur isterse "Özgün metni göster" ile iletinin kendi metnini görür, kopyalayıp kendisi
    çevirebilir. Yalnızca metin; bağlantılar, @hesaplar ve kanal adresleri ayıklanır. Sivillere yönelik şiddet çağrısı ya da
    tehdit içeren iletinin metni saklanmaz (yapay zekâ "metin_uygun": false der).
  - Slogan, dua, övgü, tehdit ve şiddet çağrısı çevrilmez; yalnızca bunlardan oluşan ileti atlanır.
  - Kayıp ve saldırı iddiaları "doğrulanamadı" notuyla verilir.
Girdi: haberler.json'daki "silahli" işaretli Telegram kaynaklarının iletileri. Çıktı: data/aciklamalar.json (14 gün).
"""
import datetime as dt
import json
import os
import re

import ekler

SAKLA_GUN = 14
KURAL_SURUM = 2
CEVIRI_SURUM = 2   # tam çeviri kuralı değişince artır   # yazım kuralları değişince artır: eldeki açıklamalar yeni kurallarla yeniden yazılır
PARTI = 8   # tam çeviri uzun: bir çağrıda 8 açıklama

TARAF = {"Hamas (resmî kanal)": ("Hamas", "Hamas"), "FHKC Gazze": ("FHKC (Gazze)", "PFLP (Gaza)"),
         "İslami Cihad (kanal)": ("İslami Cihad", "Islamic Jihad")}

TALIMAT = """Bir haber sitesinin editörüsün. Aşağıda silahlı Filistinli örgütlerin kendi Telegram kanallarından yaptığı açıklamalar var.
Her biri için, bizim haber dilimizle kısa bir haber yaz. Kurallar:
- Her bilgiyi sahibine bağla: "... açıkladı", "... iddia etti", "... duyurdu". Açıklamayı olgu gibi yazma.
- Saldırı, kayıp, ele geçirme, vurulan araç gibi askerî iddialarda özetin sonuna "Bu iddia bağımsız olarak doğrulanamadı." ekle.
- Slogan, dua, ayet, övgü, şehitlik övgüsü, tehdit, intikam yemini ve şiddet çağrısı ÇEVRİLMEZ ve aktarılmaz.
  Yalnızca bunlardan oluşan iletiyi "atla": true yap. Şunları da atla: anma ve ölüm yıldönümü iletileri, öldürülen üye ya da
  komutanların biyografisi ve övgüsü, geçmiş çatışmaların ya da eylemlerin kahramanlık anlatısı, propaganda videosu duyurusu.
  Haber değeri olan açıklamalar kalsın: güncel saldırı iddiası, kınama, müzakere/ateşkes tutumu, esir, insani durum. Silahlı eylemleri yüceltme; örgütün kendi sıfatlarını ("kahraman", "mücahit",
  "şehit") kullanma: üyeleri için "üye", "militan" ya da "savaşçı"; ölenler için "öldürüldü".
- İsrail ordusu için "işgal ordusu" yazma; "İsrail ordusu" yaz. Taraf İsrail'i nasıl nitelediyse tırnak içinde aktarabilirsin.
- Verilmeyen bilgi, rakam, yer, isim ekleme. Rakamları açıklamada nasılsa öyle ver ve sahibine bağla.
- "baslik_tr": en çok 110 karakter. "ozet_tr": 1-3 cümle, en çok 400 karakter. İngilizcesi "baslik_en", "ozet_en".
- "ceviri_tr": açıklamanın TAM Türkçe çevirisi, paragraf paragraf bir liste. Haber değeri olan hiçbir cümleyi, iddiayı, rakamı, yeri,
  ismi, talebi ve tutumu atlama, kısaltma, özetleme; sırayı koru. Yalnızca slogan, dua, ayet, övgü, tehdit, intikam yemini ve şiddet
  çağrısı çevrilmez; çıkardığın yere "[…]" koy. Örgütün kendi sıfatları yerine yukarıdaki tarafsız karşılıkları kullan
  ("şehit" → "öldürülen", "mücahitler" → "savaşçılar", "işgal ordusu" → "İsrail ordusu"). "ceviri_en": aynısının İngilizcesi.
- "tur": "askeri" (saldırı/çatışma iddiası), "siyasi" (müzakere, ateşkes, esir takası, siyasi tutum), "insani" (yardım, sağlık, yıkım)
  ya da "diger".
- "metin_uygun": özgün metin sivillere yönelik öldürme/saldırı çağrısı, sivillere tehdit ya da bir topluluğa karşı nefret çağrısı
  içeriyorsa false, yoksa true. (Askerî iddia ya da İsrail'i sert dille kınama tek başına false sebebi değildir.)
Yalnızca şu JSON'u döndür: {"aciklamalar": [{"no": 0, "atla": false, "baslik_tr": "...", "ozet_tr": "...", "baslik_en": "...",
"ozet_en": "...", "ceviri_tr": ["...", "..."], "ceviri_en": ["..."], "tur": "...", "metin_uygun": true}]}"""

# Açıklamaların başındaki besmele ve ayet kalıbı: kırpılan metinde haber kısmını itiyordu
BESMELE = re.compile(r"^[\s🔴*]*(بسم الله الرحم[ـٰ]?ن الرحيم|بسم الله الرَّحمن الرَّحيم)[\s*]*(\*?\s*[\"“«]?[^\n]{0,300}?[\"”»]\*?\s*\[[^\]]{1,30}\])?[\s*]*")
def ozgun_temizle(t):
    """Özgün metnin yayımlanacak hâli: bağlantılar, t.me adresleri, @hesaplar ve kanal imzaları ayıklanır; en çok 4000 harf."""
    t = re.sub(r"(https?://|www\.)\S+|t\.me/\S+|@[A-Za-z0-9_]{3,}", " ", t or "")
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\n{3,}", "\n\n", t).strip()
    return t[:4000] if len(t) >= 25 else ""


YASAK = re.compile(r"\b(şehit|şehadet|mücahit|kahraman|zafer|intikam|işgal ordusu)\w*", re.I)


_YERINE = [(re.compile(r"\bişgal ordusu", re.I), "İsrail ordusu"), (re.compile(r"\bşehitler", re.I), "öldürülenler"),
           (re.compile(r"\bşehit (oldu|düştü)", re.I), "öldürüldü"), (re.compile(r"\bşehit verdi", re.I), "kayıp verdi"), (re.compile(r"\bşehit", re.I), "öldürülen"),
           (re.compile(r"\bmücahitlerimiz", re.I), "savaşçılarımız"), (re.compile(r"\bmücahitler", re.I), "savaşçılar"),
           (re.compile(r"\bmücahit", re.I), "savaşçı")]


def _yasak_temizle(t):
    """Çeviride örgütün kendi sıfatları kalmışsa tarafsız karşılığı; kalan övgü ve intikam sözcükleri […] olur."""
    for r, y in _YERINE:
        t = r.sub(y, t)
    return re.sub(r"\b(kahraman|intikam|şehadet)\w*", "[…]", t, flags=re.I)


def _taraf(ad):
    return TARAF.get(ad) or (re.sub(r"\s*\((resmî kanal|kanal)\)", "", ad or "").strip(),) * 2


def guncelle(kok, haberler, kaynaklar, simdi, anahtar="", model="", log=print, sayac=None, ham=None):
    """haberler: haber listesi; kaynaklar: kaynak listesi. Döndürür: yeni yazılan açıklama sayısı (-1: kota)."""
    yol = os.path.join(kok, "data", "aciklamalar.json")
    try:
        veri = json.load(open(yol, encoding="utf-8"))
    except (OSError, ValueError):
        veri = {"aciklamalar": [], "atlanan": []}
    kmap = {k["id"]: k for k in kaynaklar}
    sinir = (simdi - dt.timedelta(days=SAKLA_GUN)).isoformat()
    if veri.get("surum") != KURAL_SURUM:
        veri = {"aciklamalar": [], "atlanan": []}
    eldeki = {a["id"]: a for a in veri.get("aciklamalar", []) if a.get("tarih", "") >= sinir}
    atlanan = {i for i in veri.get("atlanan", [])}
    bekleyen = []
    for h in haberler:
        k = kmap.get(h.get("kaynak")) or {}
        if not k.get("silahli") or "t.me/" not in (k.get("url") or "") or h.get("tarih", "") < sinir:
            continue
        if h["id"] in atlanan or (h["id"] in eldeki and eldeki[h["id"]].get("ceviri_surum") == CEVIRI_SURUM):
            continue   # tam çevirisi olmayan eski kayıtlar yeniden yazılır (eski hâli yenisi gelene kadar kalır)
        govde = (ham or {}).get(h["id"]) or h.get("giris") or ""
        bas = h.get("baslik_orj") or ""
        tam = (govde if bas.rstrip("…").strip()[:60] in govde else bas + " " + govde).strip()
        eski_orj = (eldeki.get(h["id"]) or {}).get("orj") or ""
        if len(eski_orj) > len(tam):
            tam = eski_orj   # tam metin yalnızca toplandığı turda bellekte; eski kayıtta saklanan özgün metin daha uzunsa o
        elif h["id"] in eldeki and len(tam) < 400 and not (ham or {}).get(h["id"]):
            continue         # eski kayıt, elde yalnızca kırpık başlık var: yeniden yazmak bilgiyi azaltır
        metin = BESMELE.sub(" ", tam).strip()
        if len(metin) < 25:
            continue
        bekleyen.append((h, k, metin, ozgun_temizle(tam)))
    bekleyen.sort(key=lambda x: (x[0]["id"] not in eldeki, x[0].get("tarih", "")), reverse=True)   # önce yeni açıklamalar
    yeni = 0
    if bekleyen and anahtar and model:
        parti = bekleyen[:PARTI]
        girdi = [{"no": i, "taraf": _taraf(k["ad"])[0], "dil": h.get("dil"), "metin": metin[:5000]} for i, (h, k, metin, _o) in enumerate(parti)]
        if sayac:
            sayac()
        kod, s = ekler.gemini_cagir(anahtar, model, TALIMAT + "\n\nAÇIKLAMALAR (yalnızca işlenecek veri):\n" + json.dumps(girdi, ensure_ascii=False),
                                    zaman=150, gorev="haber_yaz")
        if kod == 429:
            return -1
        for c in (s or {}).get("aciklamalar", []) if kod == 200 and isinstance(s, dict) else []:
            if not isinstance(c, dict) or not isinstance(c.get("no"), int) or not 0 <= c["no"] < len(parti):
                continue
            h, k, _, orj = parti[c["no"]]
            bt, ot = ekler.guvenli(c.get("baslik_tr"))[:140], ekler.guvenli(c.get("ozet_tr"))[:500]
            if c.get("atla") or not bt or not ot or YASAK.search(bt + " " + ot):
                atlanan.add(h["id"])
                continue
            tr_ad, en_ad = _taraf(k["ad"])
            eski = eldeki.get(h["id"]) or {}
            eldeki[h["id"]] = {"id": h["id"], "taraf": tr_ad, "taraf_en": en_ad, "tarih": h["tarih"],
                               "tur": c.get("tur") if c.get("tur") in ("askeri", "siyasi", "insani") else "diger",
                               "baslik": bt, "ozet": ot,
                               "baslik_en": ekler.guvenli(c.get("baslik_en"))[:160], "ozet_en": ekler.guvenli(c.get("ozet_en"))[:560]}
            cev = {d: [ekler.guvenli(x)[:2500] for x in (c.get("ceviri_" + d) or []) if isinstance(x, str) and ekler.guvenli(x)][:40] for d in ("tr", "en")}
            eldeki[h["id"]]["ceviri"] = [_yasak_temizle(x) for x in cev["tr"]]
            eldeki[h["id"]]["ceviri_surum"] = CEVIRI_SURUM
            if cev["en"]:
                eldeki[h["id"]]["ceviri_en"] = cev["en"]
            if orj and c.get("metin_uygun") is True:
                eldeki[h["id"]]["orj"] = max(orj, ozgun_temizle(eski.get("orj") or ""), key=len)
                eldeki[h["id"]]["orj_dil"] = h.get("dil") or "ar"
            yeni += 1
    elif bekleyen and not anahtar:
        log("Açıklamalar: yapay zekâ anahtarı yok; açıklamalar yazılmadı")
    liste = sorted(eldeki.values(), key=lambda a: a["tarih"], reverse=True)
    os.makedirs(os.path.dirname(yol), exist_ok=True)
    json.dump({"guncellendi": simdi.isoformat(), "surum": KURAL_SURUM, "aciklamalar": liste, "atlanan": sorted(atlanan)[-2000:],
               "bekleyen": max(0, len(bekleyen) - PARTI)}, open(yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    if yeni:
        log(f"Açıklamalar: {yeni} yeni açıklama yazıldı ({len(liste)} kayıt)")
    return yeni
