"""Tarihçe düzeltmeleri (13 Aralık 2026, dördüncü parti). Tekrar çalıştırılabilir."""
import json, pathlib, re

KOK = pathlib.Path(__file__).resolve().parent.parent
YOL = KOK / "site" / "tarihce-akis.json"
GYOL = KOK / "toplayici" / "tarihce_gorsel.json"
d = json.loads(YOL.read_text(encoding="utf-8"))
G = json.loads(GYOL.read_text(encoding="utf-8"))
AK = {a["anahtar"]: a for a in d["akislar"]}

def gorsel(ad, dosya, tr, en):
    if not any(x[0] == ad for x in G):
        G.append([ad, dosya, tr, en])
    return ad
def bul(akis, f):
    return next((o for o in AK[akis]["olaylar"] if f(o)), None)
def gor_ekle(o, *adlar):
    L = o.setdefault("gorseller", [])
    for a in adlar:
        if a not in L and a != o.get("gorsel"):
            L.append(a)

# Şikaki: dönüşümü kendi okumalarıyla
s = bul("islami", lambda o: o.get("kisi") == "Fethi Şikaki")
s["ozet"] = "İslami Cihad’ın kurucusu. Fikri yolculuğu olayların peşinden gitmedi, kendi okumalarıyla ilerledi: Nasırcı bir Arap milliyetçisi olarak başladı, Müslüman Kardeşler’den geçti ve tevhidi bir İslam anlayışıyla kendi hareketini kurdu."
s["ozet_en"] = "The founder of Islamic Jihad. His intellectual journey did not follow events; it moved through his own reading: he began as a Nasserist Arab nationalist, passed through the Muslim Brotherhood and founded his own movement on a unifying (tawhidi) understanding of Islam."
S = dict((x[0], i) for i, x in enumerate(s["satirlar"]))
s["satirlar"][S["1967’ye kadar"]][1] = "Gençliğinde siyasete ilgi duydu, Nasırcı Arap milliyetçiliğini benimsedi."
s["satirlar"][S["1967–1968"]][1] = "1967 yenilgisinden sonra inançlarını kendi okumalarıyla yeniden tarttı ve İslami harekete yöneldi; Şeyh Ahmed Yasin’le tanışıp Müslüman Kardeşler’e katıldı."
s["satirlar"][S["1979"]][1] = "İran devrimini kendi süzgecinden geçirdi ve “Humeyni: İslami ve Alternatif Çözüm” kitabını yazdı. İslami çalışmanın yöntemi ve Filistin’in bu çalışmanın merkezinde olması gerektiği konusunda ayrıştığı Müslüman Kardeşler’le yollarını ayırdı; bu faaliyetleri yüzünden Mısır’da tutuklandı."
s["satirlar_en"][S["1967’ye kadar"]][1] = "Drawn to politics young, he embraced Nasserist Arab nationalism."
s["satirlar_en"][S["1967–1968"]][1] = "After the 1967 defeat he weighed his beliefs anew through his own reading and turned to the Islamic movement; introduced to Sheikh Ahmed Yassin, he joined the Muslim Brotherhood."
s["satirlar_en"][S["1979"]][1] = "He read the Iranian revolution through his own lens and wrote “Khomeini: The Islamic and Alternative Solution”. He parted ways with the Brotherhood, from which he differed on the method of Islamic work and on putting Palestine at its centre; he was arrested in Egypt for this activity."
s["kaynaklar"][2] = {"ad": "Al Jazeera Net: “Şam’ın dışında öldürün” (Arapça)", "url": "https://www.ajnet.me/news/2020/5/11/اقتلوه-خارج-دمشق-خمس-رصاصات-في-رأس-مؤس"}

# Hz. Musa (yalnız Türkçe alanlar, kadim kuşağı)
K = AK["kadim"]
musa = re.compile(r"(?<!Hz\. )(?<![A-Za-zÇĞİÖŞÜçğıöşüâîû])Musa(?![A-Za-zÇĞİÖŞÜçğıöşüâîû])")
def hz(x):
    if isinstance(x, str): return musa.sub("Hz. Musa", x)
    if isinstance(x, list): return [hz(y) for y in x]
    if isinstance(x, dict): return {k: (v if k.endswith("_en") or k in ("url", "anahtar", "sira", "tarih") else hz(v)) for k, v in x.items()}
    return x
for k in ("ad", "tez", "gecis"):
    if K.get(k): K[k] = hz(K[k])
K["olaylar"] = [hz(o) for o in K["olaylar"]]
K["ad"] = K["ad"].replace("Hz. Musa’dan Ömer’e", "Hz. Musa’dan Hz. Ömer’e")

# Talut: kral değil, komutan
dv = bul("kadim", lambda o: o.get("baslik", "").startswith("Davud"))
dv["metin"] = dv["metin"].replace("kendilerine bir hükümdar istedi; Tâlût kral oldu,", "kendilerine bir hükümdar istedi; Tâlût kral olmadı, onlara savaşta önderlik edecek komutan olarak seçildi.")
dv["metin_en"] = dv["metin_en"].replace("asked a later prophet for a king; Saul became king,", "asked a later prophet for a king; Saul did not become king but was chosen as the commander to lead them in battle.").replace("in battle. David killed", "in battle. David killed")

# Selçuklu kartı: yeni başlık
sl = bul("hacli", lambda o: o.get("baslik") == "Selçuklu’nun batıya girişi")
if sl:
    sl["baslik"] = "Bozkırın atlıları Kudüs kapısında"
    sl["baslik_en"] = "Riders of the steppe at the gates of Jerusalem"

# Haçlı seferleri: çizimler
gor_ekle(bul("hacli", lambda o: o.get("baslik") == "İki yüz yıllık haçlı seferleri"),
         gorsel("hacli-gouda-1486", "File:Siege of Jerusalem by Crusaders, 1099 LCCN2005692121.jpg", "Haçlıların Kudüs kuşatması, 1099; Gouda’da basılmış bir kitaptan gravür, y. 1486", "The crusaders’ siege of Jerusalem, 1099; woodcut from a book printed in Gouda, c. 1486"))
gor_ekle(bul("hacli", lambda o: o.get("baslik") == "Haçlılar Kudüs’ü aldı"),
         gorsel("hacli-sur-minyatur", "File:1099 Siege of Jerusalem.jpg", "Kudüs kuşatması, Sur’lu Guillaume’un Historia’sından minyatür", "The siege of Jerusalem, miniature from William of Tyre’s Historia"),
         gorsel("hacli-outremer", "File:Siege of Jerusalem (Histoire d'Outremer, Yates Thompson 12 f. 40v).jpg", "Kudüs kuşatması, Histoire d’Outremer’den minyatür, 13. yüzyıl", "The siege of Jerusalem, miniature from the Histoire d’Outremer, 13th century"))
AK["hacli"]["gorsel"] = "hacli-gouda-1486"

# Siyasi Siyonizm: kongreden görseller
AK["siyonizm"]["gorsel"] = gorsel("kongre-salonu-1897", "File:Congress Hall (ZO) (1897).jpg", "Birinci Siyonist Kongresi’nin toplandığı Basel Stadtcasino salonu, 1897", "The Stadtcasino hall in Basel where the First Zionist Congress met, 1897")
gor_ekle(bul("siyonizm", lambda o: o.get("tarih") == "1897-08-29"),
         gorsel("kongre-tutanak-1897", "File:Front Cover of the Official Protocol of the First Zionist Congress Basel 1897.jpg", "Birinci Siyonist Kongresi’nin resmî tutanağının kapağı, Viyana 1898", "Cover of the official protocol of the First Zionist Congress, Vienna 1898"))

YOL.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
GYOL.write_text(json.dumps(G, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
print("tamam")
