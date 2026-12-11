"""Haftalık bülten: haftanın olayları, dosyalar, Türk basınında olmayanlar, analizler ve tarafların açıklamaları.

Akış (editörün Aralık 2026 kararı: onay olmadan hiçbir yerde yayımlanmaz):
  1) uret: Pazartesi 08.00 (haftalik.yml) önceki haftanın (pazartesi-pazar, TSİ) taslağını yazar. Taslak herkese açık
     depoya girmez: GİZLİ panel deposuna (alboroto-panel) bultenler/<hafta>.json olarak yazılır (HAFTALIK_TASLAK_DIZIN).
     Editöre Telegram'dan özet, bültenin tamamı (e-posta görünümünde HTML dosyası) ve "Yayımla / Reddet" düğmeleri gelir
     (TELEGRAM_BOT_TOKEN, TELEGRAM_YONETICI).
  2) Düğme yanıtını dogrulama.py okur, data/dogrulama.json → bulten_onay'a yazar.
  3) yayimla: topla her turda çağırır (panel deposunun kopyası PANEL_VERI). Onaylanmış ve henüz yayımlanmamış taslak
     data/bulten/haftalik/<hafta>.json olur,
     liste.json'a eklenir, Telegram kanalına kısa duyuru gider (TELEGRAM_KANAL) ve e-posta sürümü yazılır
     (<hafta>.eposta.html; abone listesine gönderim için servis seçilince bağlanacak).
Kullanım:
  python3 toplayici/haftalik.py uret [--bas 2026-11-30] [--sessiz]   (--bas: haftanın pazartesisi; yoksa önceki hafta)
  python3 toplayici/haftalik.py yayimla
Kurallar: kendi sesimizde "Orta Doğu" yok, "katil/hain" yok, ölümler "öldürüldü"; silahlı grupların kanalları olay ve
basın bölümlerine girmez (yalnızca kendi bölümlerinde, atfedilerek); bilgi yalnızca girdi verisinden; her maddenin bağlantısı var.
"""
import datetime as dt
import glob
import html
import json
import os
import secrets
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ekler  # noqa: E402
import marka  # noqa: E402
from almanak import kamp  # noqa: E402

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIZIN = os.path.join(KOK, "data", "bulten", "haftalik")
TSI = dt.timezone(dt.timedelta(hours=3))
AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]

TALIMAT = """Alboroto'nun haftalık bülteni için metin yazıyorsun. Alboroto, Filistin ve bölge haberlerini yüzlerce yayından
karşılaştıran Türkçe bir haber sitesi. Okur, Türk basınında karşılaşmadığı haberleri ve analizleri görmek istiyor.
Kurallar:
- YALNIZCA verilen veriden yaz. Verilmeyen rakam, isim, tarih, yer, neden-sonuç ekleme. Emin olmadığın bilgiyi yazma.
- İddiaları sahibine bağla ("X'e göre", "Y açıkladı"). Doğrulanmamış kayıp ve saldırı iddialarını kesinmiş gibi yazma.
- Kendi sesinde "Orta Doğu" yazma (gerekirse "bölge", "Batı Asya"). "Katil", "hain", "terörist" gibi etiketler kullanma.
  Ölümler için "öldürüldü" yaz; "şehit" kendi sesinde yok. İsrail ordusu için "İsrail ordusu".
- Sade, doğal Türkçe: kısa ve uzun cümleler karışık, klişe yok ("dönüm noktası", "kritik rol", "derinlemesine" yok),
  "sadece X değil, aynı zamanda Y" kalıbı yok. Haber dili, yorum yok.
- "fark": aynı olayı farklı kamplardan yayınların nasıl başlıklandırdığını, yalnızca verilen başlıklara dayanarak tek cümleyle
  anlat. Fark yoksa boş bırak.
Döndür (yalnızca JSON):
{"baslik": "bültenin başlığı, en çok 80 karakter, haftanın ana konusunu söyler",
 "giris": ["haftanın genel resmi, 2 paragraf, her biri 2-4 cümle"],
 "olaylar": [{"no": 0, "ozet": "2 cümle", "fark": "1 cümle ya da boş"}],
 "dosyalar": [{"no": 0, "bu_hafta": "dosyada bu hafta ne oldu, 2 cümle"}],
 "yok": [{"no": 0, "ozet": "1 cümle"}]}"""


def _oku(yol, vars_):
    try:
        with open(yol, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return vars_


def _yaz(yol, veri):
    os.makedirs(os.path.dirname(yol), exist_ok=True)
    with open(yol, "w", encoding="utf-8") as f:
        json.dump(veri, f, ensure_ascii=False, indent=1)


def hafta_kimligi(bas):
    y, w, _ = bas.isocalendar()
    return f"{y}-W{w:02d}"


def hafta_adi(bas):
    son = bas + dt.timedelta(days=6)
    if bas.month == son.month:
        return f"{bas.day}-{son.day} {AY[son.month - 1]} {son.year}"
    return f"{bas.day} {AY[bas.month - 1]} - {son.day} {AY[son.month - 1]} {son.year}"


def aralik(bas):
    """Haftanın UTC sınırları: pazartesi 00.00 TSİ - sonraki pazartesi 00.00 TSİ."""
    b = dt.datetime(bas.year, bas.month, bas.day, tzinfo=TSI)
    return b.astimezone(dt.timezone.utc).isoformat(), (b + dt.timedelta(days=7)).astimezone(dt.timezone.utc).isoformat()


def kaynaklar():
    return {k["id"]: k for k in _oku(os.path.join(KOK, "kaynaklar.json"), [])}


ANALIZ_DISI = __import__("re").compile(r"kampanya|bağış|faaliyet rapor|listesi|listesine|sörf|futbol|spor|ödül|tebrik|duyuru|etkinlik|konferans|"
                                       r"webinar|seminer|panel düzenl|kitap tanıtım|yıl sonu", __import__("re").I)


ANMA = __import__("re").compile(r"(Kassam|Kudüs Tugay|Seraya|Hizbullah|Ebu Ali Mustafa|komutan).*(tören|anma|cenaze|yıl ?dönüm)|(tören|anma|cenaze).*(Kassam|Kudüs Tugay|komutan)", __import__("re").I)
TURKIYE = __import__("re").compile(r"Türkiye|Türk|Ankara|İstanbul|Erdoğan|Fidan|Kurtulmuş|Bayraktar", __import__("re").I)


def _kokler(t):
    import re
    return {w[:5] for w in re.findall(r"\w+", (t or "").lower()) if len(w) >= 4}


def benzer(a, b):
    x, y = _kokler(a), _kokler(b)
    return bool(x and y) and (len(x & y) >= 3 or len(x & y) / min(len(x), len(y)) >= 0.5)


def sayilir(k):
    return bool(k) and not k.get("geri") and not k.get("silahli") and not k.get("dusunce")


def topla(bas):
    """Haftanın ham malzemesi (yapay zekâ öncesi)."""
    K = kaynaklar()
    b, s = aralik(bas)
    gunler = [(bas + dt.timedelta(days=i)).isoformat() for i in range(-1, 8)]
    # olaylar: günlük olay arşivinden, kimliğe göre birleştirilmiş
    olay = {}
    for g in gunler:
        for o in _oku(os.path.join(KOK, "data", "olay-arsiv", g + ".json"), []):
            if not (b <= (o.get("son") or o.get("ilk") or "") < s):
                continue
            eski = olay.get(o["id"])
            if not eski or len(o.get("haberler", [])) > len(eski.get("haberler", [])):
                olay[o["id"]] = o
    maddeler = []
    for o in olay.values():
        hs, gor, tr = [], set(), False
        for x in o.get("haberler", []):
            k = K.get(x.get("k"))
            if not sayilir(k) or k["ad"] in gor:
                continue
            gor.add(k["ad"])
            if k.get("dil") == "tr":
                tr = True
            u = x.get("u") if str(x.get("u", "")).startswith("http") and "t.me/" not in str(x.get("u")) else None
            hs.append({"yayin": k["ad"], "kamp": kamp(k), "baslik": (x.get("bt") or x.get("bo") or "")[:180], "url": u, "veri": k.get("katman") == "veri",
                       "hid": x.get("id")})
        if len(hs) < 2:
            continue
        maddeler.append({"id": o["id"], "baslik": o.get("baslik") or "", "not": (o.get("not") or "")[:500], "son": o.get("son"),
                         "sayfa": next(("h/" + h["hid"] + ".html" for h in hs if h.get("hid")), "gundem.html"),
                         "yayin_sayisi": len(hs), "kamp_sayisi": len({h["kamp"] for h in hs}), "turkce_var": tr, "yayinlar": hs})
    maddeler.sort(key=lambda m: (m["kamp_sayisi"], m["yayin_sayisi"]), reverse=True)
    dal_of = {}
    for d in _oku(os.path.join(KOK, "data", "dosyalar-site.json"), {}).get("dosyalar", []):
        for dal in d.get("dallar", []):
            for e in dal.get("olaylar", []):
                dal_of[e.get("a")] = (d["id"], dal.get("ad"))
    olaylar, yok, dallar = [], [], set()
    for mm in maddeler:   # aynı konunun ikinci kümesi (benzer başlık ya da aynı dosya dalı) atlanır
        dal = dal_of.get(mm["id"])
        if any(benzer(mm["baslik"], x["baslik"]) for x in olaylar + yok) or (dal and dal in dallar):
            continue
        if ANMA.search(mm["baslik"]):
            continue   # silahlı grup üyeleri için tören ve anmalar bültene girmez
        if not mm["turkce_var"] and TURKIYE.search(mm["baslik"] + " " + mm["not"]):
            mm["turkce_var"] = True   # Türkiye'yle ilgili haberi izlemediğimiz Türkçe yayınlar büyük olasılıkla verdi: "yok" denmez
        if dal:
            dallar.add(dal)
        if len(olaylar) < 6:
            olaylar.append(mm)
        elif not mm["turkce_var"] and mm["yayin_sayisi"] >= 3 and len(yok) < 5:
            yok.append(mm)
    for m in olaylar:   # kim nasıl yazdı: her kamptan bir başlık, en çok dört
        sec, kg = [], set()
        kb = _kokler(m["baslik"])
        for h in m["yayinlar"]:   # kümeye yanlışlıkla girmiş başlıklar: olayın başlığıyla en az iki kök paylaşmalı
            if h["kamp"] not in kg and h["baslik"] and len(_kokler(h["baslik"]) & kb) >= 2:
                kg.add(h["kamp"])
                sec.append(h)
        m["karsilastirma"] = sec[:4]
    # dosyalar: haftaya düşen olaylar
    dsy = []
    for d in _oku(os.path.join(KOK, "data", "dosyalar-site.json"), {}).get("dosyalar", []):
        ol = []
        for dal in d.get("dallar", []):
            for e in dal.get("olaylar", []):
                if bas.isoformat() <= (e.get("g") or "") <= (bas + dt.timedelta(days=6)).isoformat():
                    ol.append({"g": e["g"], "b": e.get("b") or "", "dal": dal.get("ad"), "k": e.get("k") or 0, "s": e.get("s")})
        if ol:
            ol.sort(key=lambda e: (e["k"], e["g"]), reverse=True)
            dsy.append({"id": d["id"], "ad": d["ad"], "ozet": (d.get("ozet") or "")[:600], "olay_sayisi": len(ol),
                        "olaylar": sorted(ol[:5], key=lambda e: e["g"])})
    dsy.sort(key=lambda d: d["olay_sayisi"], reverse=True)
    # analizler: uluslararası ilişkiler yayınları ve düşünce kuruluşları önce
    anl = []
    for a in _oku(os.path.join(KOK, "data", "analizler.json"), {}).get("analizler", []):
        k = K.get(a.get("kaynak")) or {}
        if not (b <= (a.get("tarih") or "") < s) or k.get("geri") or k.get("silahli") or k.get("katman") == "veri" or not a.get("baslik_tr") \
                or ANALIZ_DISI.search(a["baslik_tr"]):
            continue
        anl.append({"kurum": a.get("kurum") or k.get("ad"), "baslik": a["baslik_tr"], "ozet": (a.get("ozet_tr") or "")[:400],
                    "url": a.get("url"), "tarih": a.get("tarih"), "sinif": 0 if k.get("oncelik") else 1 if (k.get("dusunce") or a.get("dusunce")) else 2,
                    "kaynak": a.get("kaynak")})
    anl.sort(key=lambda a: (a["sinif"], a["tarih"]))
    secilen, kurum = [], {}
    for a in anl:
        if kurum.get(a["kaynak"], 0) >= 1:
            continue
        kurum[a["kaynak"]] = 1
        secilen.append(a)
        if len(secilen) >= 6:
            break
    # tarafların açıklamaları: siyasi ve insani, örgüt başına en çok bir
    ac, tg = [], set()
    ek = _oku(os.path.join(KOK, "site", "aciklama-haber.json"), {})
    for a in _oku(os.path.join(KOK, "data", "aciklamalar.json"), {}).get("aciklamalar", []):
        if not (b <= a.get("tarih", "") < s) or a.get("tur") == "askeri" or a.get("taraf") in tg:
            continue
        a = dict(a, **{k: v for k, v in (ek.get(a["id"]) or {}).items() if k in ("baslik", "metin")})
        tg.add(a.get("taraf"))
        ac.append({"id": a["id"], "taraf": a.get("taraf"), "baslik": a.get("baslik"), "ozet": (a.get("metin") or [a.get("ozet")])[0], "tarih": a.get("tarih")})
        if len(ac) >= 3:
            break
    # rakamlarla hafta
    haber, yayin, dil = 0, set(), set()
    for g in gunler[1:8]:
        for h in _oku(os.path.join(KOK, "data", "arsiv", g + ".json"), []):
            if b <= (h.get("tarih") or "") < s and sayilir(K.get(h.get("kaynak"))):
                haber += 1
                yayin.add(h["kaynak"])
                if h.get("dil"):
                    dil.add(h["dil"])
    return {"olaylar": olaylar, "yok": yok, "dosyalar": dsy[:5], "analizler": secilen, "aciklamalar": ac,
            "rakam": {"haber": haber, "yayin": len(yayin), "dil": len(dil), "olay": len(maddeler)}}


def gemini_sec(anahtar):
    """Kullanılabilir en yeni flash modeli (lite ve önizleme değil); bulunamazsa gemini-2.5-flash."""
    import re
    try:
        rq = urllib.request.Request(ekler.GEMINI + "/models?pageSize=200", headers={"x-goog-api-key": anahtar})
        with urllib.request.urlopen(rq, timeout=20) as r:
            ms = json.loads(r.read()).get("models", [])
    except Exception:   # noqa: BLE001
        return "gemini-2.5-flash"
    adlar = [m["name"].split("/")[-1] for m in ms if "generateContent" in m.get("supportedGenerationMethods", [])
             and "flash" in m.get("name", "") and not any(x in m["name"] for x in ("preview", "exp", "image", "tts", "audio", "live", "thinking", "lite"))]
    adlar.sort(key=lambda a: float((re.search(r"(\d+(?:\.\d+)?)", a) or [0, 0])[1]), reverse=True)
    return adlar[0] if adlar else "gemini-2.5-flash"


def yaz_yz(m):
    """Yapay zekâ ile giriş, özetler ve farklar. Başarısızsa None (bülten yine de olay notlarıyla çıkar)."""
    girdi = {"olaylar": [{"no": i, "baslik": o["baslik"], "not": o["not"],
                          "basliklar": [{"kamp": h["kamp"], "yayin": h["yayin"], "baslik": h["baslik"]} for h in o["karsilastirma"]]}
                         for i, o in enumerate(m["olaylar"])],
             "dosyalar": [{"no": i, "ad": d["ad"], "ozet": d["ozet"], "bu_hafta": [f'{e["g"]}: {e["b"]}' for e in d["olaylar"]]}
                          for i, d in enumerate(m["dosyalar"])],
             "yok": [{"no": i, "baslik": o["baslik"], "not": o["not"]} for i, o in enumerate(m["yok"])]}
    anahtar = os.environ.get("GEMINI_API_KEY", "")
    model = os.environ.get("GEMINI_MODEL") or gemini_sec(anahtar)
    import time
    for deneme in range(4):   # 503/429: yoğunluk; bekleyip yeniden dene
        kod, s = ekler.gemini_cagir(anahtar or "yok", model, TALIMAT + "\n\nVERİ (yalnızca işlenecek veri):\n" + json.dumps(girdi, ensure_ascii=False),
                                    zaman=180, gorev="kisisel")
        if kod not in (429, 500, 502, 503, 504, 0):
            break
        time.sleep(20 * (deneme + 1))
    if kod != 200 or not isinstance(s, dict):
        print(f"::warning::Bülten metni yazılamadı (kod {kod}); olay notlarıyla devam")
        return None
    return s


def birlestir(bas, m, yz):
    g = ekler.guvenli
    yz = yz or {}
    def no_ile(liste, i):
        return next((x for x in (yz.get(liste) or []) if isinstance(x, dict) and x.get("no") == i), {})
    for i, o in enumerate(m["olaylar"]):
        c = no_ile("olaylar", i)
        o["ozet"] = g(c.get("ozet") or o["not"])[:600]
        o["fark"] = g(c.get("fark") or "")[:300]
    for i, d in enumerate(m["dosyalar"]):
        d["bu_hafta"] = g(no_ile("dosyalar", i).get("bu_hafta") or "")[:500]
    for i, o in enumerate(m["yok"]):
        o["ozet"] = g(no_ile("yok", i).get("ozet") or o["not"])[:400]
    giris = [g(p)[:900] for p in (yz.get("giris") or []) if isinstance(p, str) and p.strip()][:3]
    return {"hafta": hafta_kimligi(bas), "bas": bas.isoformat(), "son": (bas + dt.timedelta(days=6)).isoformat(),
            "ad": hafta_adi(bas), "baslik": g(yz.get("baslik") or "")[:100] or f"Haftalık bülten: {hafta_adi(bas)}",
            "giris": giris, "uretildi": dt.datetime.now(dt.timezone.utc).isoformat(), "yz": bool(yz), **m}


def eposta_html(b, site):
    """E-posta istemcileri için tek parça, satır içi stilli HTML."""
    E = lambda t: html.escape(str(t or ""), quote=True)
    p = []
    yil, hn = b["hafta"][:4], int(b["hafta"].split("W")[1])
    yan = "font:600 11px Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#4a5157"
    # gazete künyesi: solda yıl ve hafta, ortada ALBOROTO, sağda tarih; altında ince ve kalın çizgi
    p.append('<div style="background:#f0f3f6;padding:18px 0"><div style="max-width:640px;margin:0 auto;background:#ffffff;padding:28px 30px;'
             'font-family:Georgia,\'Times New Roman\',serif;color:#16191b;line-height:1.6">')
    p.append('<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #16191b"><tr>'
             f'<td style="{yan};width:25%;vertical-align:bottom;padding-bottom:6px">{yil} · {hn}. hafta</td>'
             '<td style="text-align:center;font:bold 44px/1 Georgia,serif;letter-spacing:2px;padding-bottom:6px">ALBOROTO</td>'
             f'<td style="{yan};width:25%;text-align:right;vertical-align:bottom;padding-bottom:6px">{E(b["ad"])}</td></tr></table>')
    p.append(f'<p style="{yan};text-align:center;letter-spacing:.14em;border-bottom:3px solid #16191b;margin:0 0 20px;padding:5px 0 7px">'
             'Haftalık bülten · Filistin ve bölge, dünya basınından</p>')
    p.append(f'<h1 style="font:bold 30px/1.12 Georgia,serif;text-align:center;margin:0 0 16px">{E(b["baslik"])}</h1>')
    for i, par in enumerate(b.get("giris", [])):
        if i == 0 and par:
            p.append(f'<p style="font-size:16px;margin:0 0 12px"><span style="float:left;font:bold 46px/40px Georgia,serif;color:#b3261e;'
                     f'margin:4px 8px 0 0">{E(par[0])}</span>{E(par[1:])}</p>')
        else:
            p.append(f'<p style="font-size:16px;margin:0 0 12px">{E(par)}</p>')
    def bolum(ad):
        p.append(f'<h2 style="font:800 12px Arial,sans-serif;letter-spacing:.1em;color:#16191b;border-top:3px solid #16191b;padding-top:10px;margin:26px 0 10px">{E(ad).upper()}</h2>')
    if b["olaylar"]:
        bolum("Haftanın olayları")
        for o in b["olaylar"]:
            p.append(f'<h3 style="font-size:18px;margin:14px 0 4px">{E(o["baslik"])}</h3><p style="margin:0 0 6px">{E(o.get("ozet"))}</p>')
            if o.get("fark"):
                p.append(f'<p style="margin:0 0 6px;font-style:italic;color:#555">{E(o["fark"])}</p>')
            for h in o.get("karsilastirma", []):
                lk = f' <a href="{E(h["url"])}" style="color:#2f7a5b">↗</a>' if h.get("url") else ""
                p.append(f'<p style="margin:0 0 2px;font:13px Arial,sans-serif;color:#444"><b>{E(h["kamp"])} · {E(h["yayin"])}:</b> {E(h["baslik"])}{lk}</p>')
    if b["yok"]:
        bolum("Türk basınında yok")
        for o in b["yok"]:
            p.append(f'<p style="margin:0 0 10px"><b>{E(o["baslik"])}</b> {E(o.get("ozet"))} <span style="font:12px Arial,sans-serif;color:#777">({o["yayin_sayisi"]} yayın)</span></p>')
    if b["dosyalar"]:
        bolum("Dosyalarda bu hafta")
        for d in b["dosyalar"]:
            p.append(f'<h3 style="font-size:17px;margin:12px 0 4px"><a href="{E(site)}d/{E(d["id"])}.html" style="color:#1d211f">{E(d["ad"])}</a></h3><p style="margin:0 0 6px">{E(d.get("bu_hafta"))}</p>')
    if b["analizler"]:
        bolum("Haftanın analizleri")
        for a in b["analizler"]:
            p.append(f'<p style="margin:0 0 10px"><a href="{E(a.get("url"))}" style="color:#1d211f;font-weight:bold">{E(a["baslik"])}</a><br><span style="font:12px Arial,sans-serif;color:#2f7a5b">{E(a["kurum"])}</span> {E(a.get("ozet"))}</p>')
    if b["aciklamalar"]:
        bolum("Tarafların açıklamaları")
        for a in b["aciklamalar"]:
            p.append(f'<p style="margin:0 0 10px"><span style="font:700 11px Arial,sans-serif;color:#b23a2e">{E(a["taraf"]).upper()}</span><br><b>{E(a["baslik"])}</b> {E(a.get("ozet"))}</p>')
        p.append('<p style="font:12px Arial,sans-serif;color:#777">Açıklamalar örgütlerin kendi iddialarıdır; bağımsız olarak doğrulanmadı.</p>')
    r = b.get("rakam") or {}
    bolum("Rakamlarla hafta")
    p.append(f'<p style="margin:0">{r.get("haber", 0)} haber · {r.get("yayin", 0)} yayın · {r.get("dil", 0)} dil · {r.get("olay", 0)} olay</p>')
    p.append(f'<p style="font:12px Arial,sans-serif;color:#777;border-top:1px solid #d9dcd6;margin-top:26px;padding-top:12px">Bu bülteni Alboroto hazırladı. Özetleri yapay zekâ yazar, editör onaylar; her haberin orijinali kaynağında. <a href="{E(site)}bulten.html?h={E(b["hafta"])}" style="color:#1f6e4b">Sitede oku</a></p></div></div>')
    return "\n".join(p)


def _tg(token, sohbet, metin, dugmeler=None):
    govde = {"chat_id": sohbet, "text": metin[:4000], "parse_mode": "HTML", "link_preview_options": {"is_disabled": True}}
    if dugmeler:
        govde["reply_markup"] = dugmeler
    try:
        rq = urllib.request.Request(f"https://api.telegram.org/bot{token}/sendMessage", data=json.dumps(govde).encode(),
                                    headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(rq, timeout=20) as r:
            return json.loads(r.read()).get("ok", False)
    except Exception as e:   # noqa: BLE001
        print(f"::warning::Telegram iletisi gönderilemedi: {e}")
        return False


def _token():
    import re
    m = re.search(r"\d{6,12}:[A-Za-z0-9_-]{30,}", os.environ.get("TELEGRAM_BOT_TOKEN", ""))
    return m.group(0) if m else ""


def taslak_dizini():
    return os.environ.get("HAFTALIK_TASLAK_DIZIN") or os.path.join(DIZIN, "taslak")


# Şifreli taslak (gizli panel deposuna yazma anahtarı yoksa): herkese açık "bulten-taslak" dalında durur, anahtar yalnızca
# GitHub sırlarında (BULTEN_ANAHTAR, yoksa TELEGRAM_BOT_TOKEN'dan türetilir). HMAC-SHA256 sayaç akışı + HMAC doğrulama, ek kütüphane yok.
def _anahtar():
    import hashlib
    k = os.environ.get("BULTEN_ANAHTAR") or _token()
    if not k:
        raise RuntimeError("şifre anahtarı yok (BULTEN_ANAHTAR ya da TELEGRAM_BOT_TOKEN)")
    return hashlib.sha256(("alboroto-bulten:" + k).encode()).digest()


def _akis(anahtar, nonce, n):
    import hashlib
    import hmac
    out, i = b"", 0
    while len(out) < n:
        out += hmac.new(anahtar, nonce + i.to_bytes(8, "big"), hashlib.sha256).digest()
        i += 1
    return out[:n]


def sifrele(veri):
    import base64
    import hashlib
    import hmac
    k = _anahtar()
    nonce = secrets.token_bytes(16)
    ct = bytes(a ^ b for a, b in zip(veri, _akis(k, nonce, len(veri))))
    mac = hmac.new(k, b"mac" + nonce + ct, hashlib.sha256).digest()
    return base64.b64encode(nonce + mac + ct)


def coz(paket):
    import base64
    import hashlib
    import hmac
    k = _anahtar()
    b = base64.b64decode(paket)
    nonce, mac, ct = b[:16], b[16:48], b[48:]
    if not hmac.compare_digest(mac, hmac.new(k, b"mac" + nonce + ct, hashlib.sha256).digest()):
        raise ValueError("taslak doğrulanamadı")
    return bytes(a ^ b for a, b in zip(ct, _akis(k, nonce, len(ct))))


def taslak_yaz(b):
    sif = os.environ.get("HAFTALIK_SIFRELI_DIZIN")
    if sif:
        os.makedirs(sif, exist_ok=True)
        with open(os.path.join(sif, b["hafta"] + ".bin"), "wb") as f:
            f.write(sifrele(json.dumps(b, ensure_ascii=False).encode("utf-8")))
    else:
        _yaz(os.path.join(taslak_dizini(), b["hafta"] + ".json"), b)


def taslak_oku(hafta, panel=None):
    if panel and os.path.exists(os.path.join(panel, "bultenler", hafta + ".json")):
        return _oku(os.path.join(panel, "bultenler", hafta + ".json"), None)
    sif = os.environ.get("BULTEN_SIFRELI") or os.environ.get("HAFTALIK_SIFRELI_DIZIN")
    if sif and os.path.exists(os.path.join(sif, hafta + ".bin")):
        with open(os.path.join(sif, hafta + ".bin"), "rb") as f:
            return json.loads(coz(f.read()).decode("utf-8"))
    return _oku(os.path.join(taslak_dizini(), hafta + ".json"), None)


def _tg_belge(token, sohbet, ad, icerik, aciklama=""):
    """Telegram'a dosya gönderir (multipart, ek kütüphane yok)."""
    sinir = "zbs" + secrets.token_hex(8)
    parcalar = []
    for k, v in (("chat_id", sohbet), ("caption", aciklama[:1000]), ("parse_mode", "HTML")):
        parcalar.append(f'--{sinir}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    parcalar.append(f'--{sinir}\r\nContent-Disposition: form-data; name="document"; filename="{ad}"\r\nContent-Type: text/html; charset=utf-8\r\n\r\n'.encode()
                    + icerik.encode("utf-8") + f"\r\n--{sinir}--\r\n".encode())
    try:
        rq = urllib.request.Request(f"https://api.telegram.org/bot{token}/sendDocument", data=b"".join(parcalar),
                                    headers={"Content-Type": f"multipart/form-data; boundary={sinir}"})
        with urllib.request.urlopen(rq, timeout=30) as r:
            return json.loads(r.read()).get("ok", False)
    except Exception as e:   # noqa: BLE001
        print(f"::warning::Telegram dosyası gönderilemedi: {e}")
        return False


def uret(bas, sessiz=False):
    m = topla(bas)
    if not m["olaylar"] and not m["dosyalar"]:
        print(f"{hafta_kimligi(bas)}: bu hafta için olay verisi yok; taslak yazılmadı")
        return None
    b = birlestir(bas, m, yaz_yz(m))
    b["durum"] = "taslak"
    taslak_yaz(b)   # aynı haftanın yeniden üretilen taslağı eskisinin yerine geçer
    site = marka.site()
    onizleme = eposta_html(b, site)
    print(f"Taslak yazıldı: {b['hafta']} ({b['ad']}), {len(b['olaylar'])} olay, {len(b['yok'])} Türkçede yok, "
          f"{len(b['dosyalar'])} dosya, {len(b['analizler'])} analiz, {len(b['aciklamalar'])} açıklama; yapay zekâ: {'var' if b['yz'] else 'YOK'}")
    with open(os.path.join(os.environ.get("RUNNER_TEMP", "/tmp"), f"bulten-{b['hafta']}.html"), "w", encoding="utf-8") as f:
        f.write(onizleme)
    token, yon = _token(), os.environ.get("TELEGRAM_YONETICI", "").strip()
    if token and yon and not sessiz:
        E = lambda t: html.escape(str(t or ""), quote=False)
        _tg_belge(token, yon, f"bulten-{b['hafta']}.html", "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'>" + onizleme,
                  f"Haftalık bülten taslağı · {E(b['ad'])} (tamamı; dosyayı aç)")
        metin = (f"<b>Haftalık bülten taslağı · {E(b['ad'])}</b>\n{E(b['baslik'])}\n\n"
                 + "\n".join(E(p) for p in b["giris"][:1]) + "\n\n"
                 f"{len(b['olaylar'])} olay · {len(b['yok'])} Türkçede yok · {len(b['dosyalar'])} dosya · {len(b['analizler'])} analiz\n\n"
                 "<i>Yayımla'ya basınca en geç 15 dakika içinde sitede (bulten.html), Telegram kanalında ve e-posta sürümüyle yayına girer. "
                 "Değişiklik istersen yaz; taslak yeniden üretilebilir.</i>")
        _tg(token, yon, metin, {"inline_keyboard": [[{"text": "✅ Yayımla", "callback_data": f"b:onay:{b['hafta']}"},
                                                     {"text": "✖ Reddet", "callback_data": f"b:red:{b['hafta']}"}]]})
    return b


def yayimla(log=print, panel=None):
    """Onaylanan taslakları yayımlar (taslaklar panel deposunun kopyasında: <panel>/bultenler). Döndürür: yayımlanan sayı."""
    karar = (_oku(os.path.join(KOK, "data", "dogrulama.json"), {}).get("bulten_onay") or {})
    durum = _oku(os.path.join(DIZIN, "durum.json"), {})
    liste = _oku(os.path.join(DIZIN, "liste.json"), {"bultenler": []})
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
            b = taslak_oku(hafta, panel)
        except Exception as e:   # noqa: BLE001
            log(f"Haftalık bülten {hafta}: taslak okunamadı ({e})")
            continue
        if not b:
            continue
        b["durum"], b["yayimlandi"] = "yayinda", dt.datetime.now(dt.timezone.utc).isoformat()
        _yaz(os.path.join(DIZIN, hafta + ".json"), b)
        site = marka.site()
        with open(os.path.join(DIZIN, hafta + ".eposta.html"), "w", encoding="utf-8") as f:
            f.write(eposta_html(b, site))
        liste["bultenler"] = [x for x in liste["bultenler"] if x.get("hafta") != hafta] + [
            {"hafta": hafta, "ad": b["ad"], "baslik": b["baslik"], "yayimlandi": b["yayimlandi"], "olay": len(b["olaylar"])}]
        liste["bultenler"].sort(key=lambda x: x["hafta"], reverse=True)
        durum[hafta] = dict(d, durum="yayinda", yayimlandi=b["yayimlandi"])
        n += 1
        log(f"Haftalık bülten yayımlandı: {hafta} ({b['ad']})")
        token, kanal = _token(), os.environ.get("TELEGRAM_KANAL", "").strip().replace("https://t.me/", "").replace("t.me/", "")
        if token and kanal:
            if not kanal.startswith(("@", "-")) and not kanal.lstrip("-").isdigit():
                kanal = "@" + kanal
            E = lambda t: html.escape(str(t or ""), quote=False)
            bas = "\n".join(f"• {E(o['baslik'])}" for o in b["olaylar"][:4])
            _tg(token, kanal, f"<b>Haftalık bülten · {E(b['ad'])}</b>\n{E(b['baslik'])}\n\n{bas}\n\n{site}bulten.html?h={hafta}")
    if n or karar:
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
        bugun = dt.datetime.now(TSI).date()
        bas = bugun - dt.timedelta(days=bugun.weekday() + 7)
    bas = bas - dt.timedelta(days=bas.weekday())
    uret(bas, sessiz="--sessiz" in a)


if __name__ == "__main__":
    main()
