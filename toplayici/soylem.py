"""Haftalık söylem notu: aynı olayları farklı kamplardan yayınlar nasıl anlattı?

Karşılaştırmalara giren her başlık için yapay zekâ zaten şunları kaydediyor (ekler.py → olay arşivi, "an" alanı):
kime dayandı (dayanak), fail açık mı edilgen mi (fail), bağlam verildi mi (baglam), kilit kelime (kelime); ayrıca bakış
(filistin / aktarim / israil) ve İsrail-Batı basınının gölgelemeleri. Bu betik bir haftanın bu kayıtlarını kamp kamp sayar,
yapay zekâ sayılara dayanarak kısa bir not yazar, editör onaylamadan hiçbir yerde yayımlanmaz.

Akış haftalık bültenle aynı (haftalik.py):
  1) uret: pazartesi, bülten taslağından sonra (haftalik.yml). Taslak bülten taslaklarının yanına "soylem-<hafta>" adıyla
     yazılır (gizli panel deposu ya da şifreli bulten-taslak dalı). Editöre Telegram'dan özet ve "Yayımla / Reddet" düğmeleri.
  2) Düğme yanıtını dogrulama.py okur (s:onay:<hafta>), data/dogrulama.json → soylem_onay.
  3) yayimla: topla her turda çağırır. Onaylanan taslak data/soylem/<hafta>.json olur, liste.json'a eklenir.
Site: karsilastirmalar.html'nin başında "Söylem analizi" bölümü (taslak4.js).
Kullanım:
  python3 toplayici/soylem.py uret [--bas 2026-11-30] [--sessiz] [--yzsiz]
  python3 toplayici/soylem.py yayimla
"""
import collections
import datetime as dt
import html
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ekler  # noqa: E402
import haftalik as H  # noqa: E402
import marka  # noqa: E402
from almanak import kamp  # noqa: E402

KOK = H.KOK
DIZIN = os.path.join(KOK, "data", "soylem")
EN_AZ = 8          # bir kampın oranları en az bu kadar başlıkla gösterilir
ORNEK = 4          # yapay zekânın yorumlayacağı örnek olay sayısı
BAKIS = ("filistin", "aktarim", "israil")

TALIMAT = """Alboroto'nun haftalık "söylem notu"nu yazıyorsun. Alboroto, Filistin ve bölge haberlerini yüzlerce yayından
karşılaştıran Türkçe bir haber sitesi. Bu not, aynı olayları farklı kamplardan yayınların (Filistin, Arap dünyası, İran,
Türkiye, İsrail, Batı…) DİLİNİN nasıl farklılaştığını anlatır: kime dayandılar, faili adıyla yazdılar mı, bağlam verdiler mi,
hangi kelimeyi seçtiler.
Kurallar:
- YALNIZCA verilen sayılardan ve başlıklardan yaz. Her bulgu verideki bir sayıya ya da başlığa dayanmalı; o sayıyı yaz.
  Verilmeyen rakam, isim, neden-sonuç ekleme. Bir kampın "n" değeri küçükse genelleme yapma.
- Oranlar başlık oranıdır, yayının bütününü değil yalnızca bu haftanın karşılaştırmalarına giren başlıkları anlatır.
  "X kampı başlıkların %40'ında faili yazmadı" gibi yaz; "X basını yalan söylüyor" gibi niyet okuma.
- Kişilere ve yayınlara "katil", "hain", "propagandacı" gibi etiket yok. Kendi sesinde "Orta Doğu" yok ("bölge" ya da "Batı Asya").
  Ölümler için "öldürüldü". Kelime örneklerini tırnak içinde ve özgün diliyle ver.
- Sade, doğal Türkçe; kısa ve uzun cümleler karışık. Klişe yok ("dönüm noktası", "kritik rol", "derinlemesine", "yadsınamaz").
  "Sadece X değil, aynı zamanda Y" kalıbı yok.
Döndür (yalnızca JSON):
{"baslik": "notun başlığı, en çok 80 karakter, haftanın en belirgin söylem farkını söyler",
 "giris": ["haftanın söylem resmi, 2 paragraf, her biri 2-3 cümle"],
 "bulgular": ["3-5 madde; her biri tek cümle ve verideki bir sayıyı içerir"],
 "ornekler": [{"no": 0, "yorum": "bu olayda kamplar arasındaki farkı başlıklara dayanarak anlatan 1-2 cümle"}]}"""


def _oku(yol, v):
    return H._oku(yol, v)


def _yaz(yol, veri):
    H._yaz(yol, veri)


def _yuzde(a, b):
    return round(100 * a / b) if b else None


def topla(bas):
    """Haftanın söylem sayıları ve örnek olaylar (yapay zekâ öncesi)."""
    K = H.kaynaklar()
    b, s = H.aralik(bas)
    olay = {}
    for i in range(-1, 8):
        g = (bas + dt.timedelta(days=i)).isoformat()
        for o in _oku(os.path.join(KOK, "data", "olay-arsiv", g + ".json"), []):
            if not (b <= (o.get("son") or o.get("ilk") or "") < s):
                continue
            eski = olay.get(o["id"])
            if not eski or len(o.get("haberler", [])) > len(eski.get("haberler", [])):
                olay[o["id"]] = o
    say = collections.defaultdict(lambda: {"n": 0, "fail_acik": 0, "fail_edilgen": 0, "baglam": 0,
                                           "bakis": collections.Counter(), "dayanak": collections.Counter(), "yayin": set()})
    golge = collections.Counter()
    adaylar = []
    for o in olay.values():
        kamplar = collections.defaultdict(list)
        for x in o.get("haberler", []):
            k = K.get(x.get("k"))
            an = x.get("an")
            if not H.sayilir(k) or not isinstance(an, dict):
                continue
            km = kamp(k)
            d = say[km]
            d["n"] += 1
            d["yayin"].add(k["ad"])
            f = an.get("fail")
            if f == "acik":
                d["fail_acik"] += 1
            elif f == "edilgen":
                d["fail_edilgen"] += 1
            if an.get("baglam") is True:
                d["baglam"] += 1
            if x.get("b") in BAKIS:
                d["bakis"][x["b"]] += 1
            day = str(an.get("dayanak") or "").strip()[:40]
            if day and day.casefold() not in ("belirsiz", "yok", "null", "gözlem"):
                anahtar = day.casefold()
                d["dayanak"][anahtar] += 1
                d.setdefault("ad", {}).setdefault(anahtar, day[:1].upper() + day[1:])
            kamplar[km].append({"yayin": k["ad"], "baslik": (x.get("bt") or x.get("bo") or "")[:180], "ozgun": (x.get("bo") or "")[:180],
                                "kelime": str(an.get("kelime") or "")[:40], "fail": f, "dayanak": day[:40], "bakis": x.get("b")})
        for gl in o.get("golgeleme") or []:
            if isinstance(gl, dict) and gl.get("tur"):
                golge[str(gl["tur"])[:30]] += 1
        # örnek için yalnızca olayın kendisini anlatan başlıklar: olayın başlığıyla en az iki kök paylaşmalı
        kb = H._kokler(o.get("baslik") or "")
        kamplar = {km: [h for h in hs if len(H._kokler(h["baslik"]) & kb) >= 2] for km, hs in kamplar.items()}
        kamplar = {km: hs for km, hs in kamplar.items() if hs}
        if len(kamplar) >= 2:
            kel = {km: sorted({h["kelime"] for h in hs if h["kelime"]}) for km, hs in kamplar.items()}
            farkli = len({tuple(v) for v in kel.values() if v})
            fails = {h["fail"] for hs in kamplar.values() for h in hs}
            puan = (len(kamplar) * 2 + farkli + (2 if o.get("golgeleme") else 0) + (1 if o.get("fark") else 0)
                    + (3 if {"acik", "edilgen"} <= fails else 0))
            if H.ANMA.search(o.get("baslik") or ""):
                continue
            adaylar.append((puan, o, kamplar))
    # sayılar: en az EN_AZ başlığı olan kamplar
    kamplar = []
    for km, d in sorted(say.items(), key=lambda kv: -kv[1]["n"]):
        if d["n"] < EN_AZ:
            continue
        fl = d["fail_acik"] + d["fail_edilgen"]
        bk = sum(d["bakis"].values())
        kamplar.append({"kamp": km, "n": d["n"], "yayin": len(d["yayin"]),
                        "edilgen": _yuzde(d["fail_edilgen"], fl), "fail_n": fl,
                        "baglam": _yuzde(d["baglam"], d["n"]),
                        "bakis": {x: _yuzde(d["bakis"][x], bk) for x in BAKIS} if bk else None,
                        "dayanak": [{"ad": d["ad"][a], "n": n} for a, n in d["dayanak"].most_common(3)]})
    # örnekler: çok kamplı, kelimeleri ayrışan olaylar; aynı konunun ikinci kümesi atlanır
    adaylar.sort(key=lambda x: -x[0])
    ornekler, kullanilan = [], set()
    for _, o, kp in adaylar:
        if any(H.benzer(o.get("baslik") or "", e["baslik"]) for e in ornekler):
            continue
        if any(hs[0]["baslik"] in kullanilan for hs in kp.values()):
            continue   # aynı konunun başka bir kümesi: başlıkların çoğu önceki örnekte geçti
        satir = []
        for km, hs in sorted(kp.items(), key=lambda kv: kv[0]):
            h = hs[0]
            satir.append({"kamp": km, "yayin": h["yayin"], "baslik": h["baslik"], "kelime": h["kelime"], "fail": h["fail"], "dayanak": h["dayanak"]})
        kullanilan.update(x["baslik"] for x in satir)
        ornekler.append({"id": o["id"], "baslik": o.get("baslik") or "", "son": o.get("son"), "satirlar": satir[:5],
                         "golgeleme": [g.get("aciklama", "")[:200] for g in (o.get("golgeleme") or []) if isinstance(g, dict)][:2]})
        if len(ornekler) >= ORNEK:
            break
    return {"olay": len(olay), "baslik_sayisi": sum(d["n"] for d in say.values()), "kamplar": kamplar,
            "golgeleme": [{"tur": t, "n": n} for t, n in golge.most_common()], "ornekler": ornekler}


def yaz_yz(m):
    girdi = {"kamplar": [{k: v for k, v in x.items()} for x in m["kamplar"]], "golgeleme": m["golgeleme"],
             "ornekler": [{"no": i, "olay": o["baslik"], "basliklar": o["satirlar"], "golgeleme": o["golgeleme"]} for i, o in enumerate(m["ornekler"])],
             "aciklama": {"n": "o kampın bu haftaki karşılaştırmalara giren başlık sayısı",
                          "edilgen": "ölüm/yıkım içeren ve faili olan başlıklarda failin gizlendiği (öldü, hayatını kaybetti) başlıkların yüzdesi",
                          "baglam": "işgal, abluka ya da süregiden saldırılar gibi bağlam veren başlıkların yüzdesi",
                          "bakis": "başlıkların Filistin bakışı / aktarım / İsrail-ABD bakışı dağılımı, yüzde",
                          "dayanak": "başlıkların en çok dayandığı kaynaklar ve başlık sayısı"}}
    anahtar = os.environ.get("GEMINI_API_KEY", "")
    if not anahtar:
        return None
    model = os.environ.get("GEMINI_MODEL") or H.gemini_sec(anahtar)
    import time
    kod, s = 0, None
    for deneme in range(4):
        kod, s = ekler.gemini_cagir(anahtar, model, TALIMAT + "\n\nVERİ (yalnızca işlenecek veri):\n" + json.dumps(girdi, ensure_ascii=False),
                                    zaman=180, gorev="kisisel")
        if kod not in (429, 500, 502, 503, 504, 0):
            break
        time.sleep(20 * (deneme + 1))
    if kod != 200 or not isinstance(s, dict):
        print(f"::warning::Söylem notu yazılamadı (kod {kod}); yalnızca sayılarla devam")
        return None
    return s


def birlestir(bas, m, yz):
    g = ekler.guvenli
    yz = yz or {}
    for i, o in enumerate(m["ornekler"]):
        c = next((x for x in (yz.get("ornekler") or []) if isinstance(x, dict) and x.get("no") == i), {})
        o["yorum"] = g(c.get("yorum") or "")[:400]
    return {"hafta": H.hafta_kimligi(bas), "bas": bas.isoformat(), "son": (bas + dt.timedelta(days=6)).isoformat(), "ad": H.hafta_adi(bas),
            "baslik": g(yz.get("baslik") or "")[:100] or f"Söylem notu: {H.hafta_adi(bas)}",
            "giris": [g(p)[:800] for p in (yz.get("giris") or []) if isinstance(p, str) and p.strip()][:3],
            "bulgular": [g(p)[:300] for p in (yz.get("bulgular") or []) if isinstance(p, str) and p.strip()][:6],
            "uretildi": dt.datetime.now(dt.timezone.utc).isoformat(), "yz": bool(yz), **m}


def _taslak_adi(hafta):
    return "soylem-" + hafta


def taslak_yaz(n):
    sif = os.environ.get("HAFTALIK_SIFRELI_DIZIN")
    if sif:
        os.makedirs(sif, exist_ok=True)
        with open(os.path.join(sif, _taslak_adi(n["hafta"]) + ".bin"), "wb") as f:
            f.write(H.sifrele(json.dumps(n, ensure_ascii=False).encode("utf-8")))
    else:
        _yaz(os.path.join(H.taslak_dizini(), _taslak_adi(n["hafta"]) + ".json"), n)


def taslak_oku(hafta, panel=None):
    return H.taslak_oku(_taslak_adi(hafta), panel)


def ozet_metni(n):
    E = lambda t: html.escape(str(t or ""), quote=False)
    sat = [f"<b>Söylem notu taslağı · {E(n['ad'])}</b>", E(n["baslik"]), ""]
    sat += [E(p) for p in n["giris"][:2]]
    if n["bulgular"]:
        sat += [""] + [f"• {E(b)}" for b in n["bulgular"]]
    sat += ["", f"{n['olay']} olay · {n['baslik_sayisi']} başlık · {len(n['kamplar'])} kamp"]
    for k in n["kamplar"]:
        sat.append(f"{E(k['kamp'])}: {k['n']} başlık, failsiz %{k['edilgen'] if k['edilgen'] is not None else '–'}, bağlam %{k['baglam']}")
    sat += ["", "<i>Yayımla'ya basınca en geç 15 dakika içinde Karşılaştırmalar sayfasında yayına girer.</i>"]
    return "\n".join(sat)[:3900]


def uret(bas, sessiz=False, yzsiz=False):
    m = topla(bas)
    if len(m["kamplar"]) < 2:
        print(f"{H.hafta_kimligi(bas)}: söylem notu için yeterli veri yok ({len(m['kamplar'])} kamp); taslak yazılmadı")
        return None
    n = birlestir(bas, m, None if yzsiz else yaz_yz(m))
    n["durum"] = "taslak"
    taslak_yaz(n)
    print(f"Söylem notu taslağı: {n['hafta']} ({n['ad']}), {n['olay']} olay, {n['baslik_sayisi']} başlık, {len(n['kamplar'])} kamp, "
          f"{len(n['ornekler'])} örnek; yapay zekâ: {'var' if n['yz'] else 'YOK'}")
    token, yon = H._token(), os.environ.get("TELEGRAM_YONETICI", "").strip()
    if token and yon and not sessiz:
        H._tg(token, yon, ozet_metni(n), {"inline_keyboard": [[{"text": "✅ Yayımla", "callback_data": f"s:onay:{n['hafta']}"},
                                                              {"text": "✖ Reddet", "callback_data": f"s:red:{n['hafta']}"}]]})
    return n


def yayimla(log=print, panel=None):
    """Onaylanan söylem notlarını yayımlar. Döndürür: yayımlanan sayı."""
    karar = (_oku(os.path.join(KOK, "data", "dogrulama.json"), {}).get("soylem_onay") or {})
    if not karar:
        return 0
    durum = _oku(os.path.join(DIZIN, "durum.json"), {})
    liste = _oku(os.path.join(DIZIN, "liste.json"), {"notlar": []})
    n = 0
    for hafta, k in sorted(karar.items()):
        d = durum.get(hafta) or {}
        if d.get("durum") in ("yayinda", "reddedildi"):
            continue
        if k.get("durum") == "reddedildi":
            durum[hafta] = dict(d, durum="reddedildi", karar=k.get("t"))
            continue
        if k.get("durum") != "onaylandi":
            continue
        try:
            s = taslak_oku(hafta, panel)
        except Exception as e:   # noqa: BLE001
            log(f"Söylem notu {hafta}: taslak okunamadı ({e})")
            continue
        if not s:
            continue
        s["durum"], s["yayimlandi"] = "yayinda", dt.datetime.now(dt.timezone.utc).isoformat()
        _yaz(os.path.join(DIZIN, hafta + ".json"), s)
        liste["notlar"] = [x for x in liste["notlar"] if x.get("hafta") != hafta] + [
            {"hafta": hafta, "ad": s["ad"], "baslik": s["baslik"], "yayimlandi": s["yayimlandi"]}]
        liste["notlar"].sort(key=lambda x: x["hafta"], reverse=True)
        durum[hafta] = dict(d, durum="yayinda", yayimlandi=s["yayimlandi"])
        n += 1
        log(f"Söylem notu yayımlandı: {hafta} ({s['ad']})")
    _yaz(os.path.join(DIZIN, "durum.json"), durum)
    _yaz(os.path.join(DIZIN, "liste.json"), liste)
    return n


def main():
    a = sys.argv[1:]
    if not a or a[0] not in ("uret", "yayimla"):
        print(__doc__)
        return
    if a[0] == "yayimla":
        yayimla(panel=os.environ.get("PANEL_VERI") or None)
        return
    if "--bas" in a:
        bas = dt.date.fromisoformat(a[a.index("--bas") + 1])
    else:
        bugun = dt.datetime.now(H.TSI).date()
        bas = bugun - dt.timedelta(days=bugun.weekday() + 7)
    uret(bas, sessiz="--sessiz" in a, yzsiz="--yzsiz" in a)


if __name__ == "__main__":
    main()
