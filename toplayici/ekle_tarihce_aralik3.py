"""Tarihçe düzeltmeleri (13 Aralık 2026, üçüncü parti). Tekrar çalıştırılabilir."""
import json, pathlib

KOK = pathlib.Path(__file__).resolve().parent.parent
YOL = KOK / "site" / "tarihce-akis.json"
DYOL = KOK / "site" / "donum.json"
GYOL = KOK / "toplayici" / "tarihce_gorsel.json"
d = json.loads(YOL.read_text(encoding="utf-8"))
D = json.loads(DYOL.read_text(encoding="utf-8"))
G = json.loads(GYOL.read_text(encoding="utf-8"))
AK = {a["anahtar"]: a for a in d["akislar"]}


def gorsel(ad, dosya, tr, en):
    if not any(x[0] == ad for x in G):
        G.append([ad, dosya, tr, en])
    return ad


def bul(akis, f):
    return next((o for o in AK[akis]["olaylar"] if f(o)), None)


def tasi(kaynak, hedef, f):
    for o in list(AK[kaynak]["olaylar"]):
        if f(o):
            AK[kaynak]["olaylar"].remove(o)
            AK[hedef]["olaylar"].append(o)
            yield o


def gor_ekle(o, *adlar):
    L = o.setdefault("gorseller", [])
    for a in adlar:
        if a not in L and a != o.get("gorsel"):
            L.append(a)


# 1) Malik bin Nebi alıntısının yorumu geri geldi
mb = bul("baas", lambda o: o.get("tur") == "alinti" and o.get("kisi") == "Malik bin Nebi")
mb["metin"] = "Cezayirli düşünür Malik bin Nebi (1905–1973) “sömürülebilirlik” kavramını Fransız sömürgesi Cezayir’i incelerken ortaya attı: Bir toplumu sömürgeye açık hâle getiren, dışarıdan gelen güçten önce kendi içindeki çözülmedir. Bin Nebi’nin izinden gidenler bu kavramı Avrupa sömürgelerinin çekildiği dönemin sonrasına da taşır: Doğrudan yönetim bitti, ama güvenlik, silah ve para üzerinden kurulan yeni bir bağımlılık başladı. Bu okumaya göre İngiltere ile Fransa’nın bıraktığı boşluğu artık ABD doldurdu; sömürülmeye müsait kalan toplumlar için yalnızca efendi değişti."
mb["metin_en"] = "The Algerian thinker Malek Bennabi (1905–1973) coined the concept of “colonisability” while studying French-ruled Algeria: what makes a society open to colonisation is its inner decay, before any outside force. Those who follow Bennabi carry the concept beyond the end of European colonial rule: direct administration ended, but a new dependence built on security, arms and money began. In this reading, the United States filled the vacuum left by Britain and France; for societies that remained colonisable, only the master changed."

# 2) Ekim 1973: Yom Kippur adı
for o in D["olaylar"]:
    if o.get("tarih") == "1973-10-06" and "Ramazan" in o.get("baslik", ""):
        o["baslik"] = "Ekim 1973 (Ramazan / Yom Kippur) Savaşı"
        o["baslik_en"] = "The October 1973 (Ramadan / Yom Kippur) War"
        if "Yom Kippur" not in o["metin"]:
            o["metin"] = o["metin"].replace("Suriye’de bu savaşa Tişrin (Ekim) Savaşı denir.",
                "Suriye’de bu savaşa Tişrin (Ekim) Savaşı, İsrail’de ise saldırı Yahudilerin en kutsal günü Yom Kippur’a denk geldiği için Yom Kippur Savaşı denir.")
            o["metin_en"] = o["metin_en"].replace("In Syria the war is known as the Tishreen (October) War.",
                "In Syria the war is known as the Tishreen (October) War; in Israel it is called the Yom Kippur War, as the attack fell on Judaism’s holiest day.")
e73 = bul("baas", lambda o: o.get("ref") == "1973-10-06")
gor_ekle(e73, gorsel("suveys-gecis-1973", "File:Egyptians Crossing Suez Canal - Flickr - The Central Intelligence Agency.jpg",
                     "Mısır araçları Süveyş Kanalı’na kurulan köprüden geçiyor, 7 Ekim 1973", "Egyptian vehicles cross a bridge over the Suez Canal, 7 October 1973"),
        gorsel("suveys-kopru-1973", "File:Bridge Crossing.jpg", "Süveyş’in geçilişi, 7 Ekim 1973", "The crossing of the Suez, 7 October 1973"))

# 3) Vedi Haddad: çikolata
h = bul("fedai", lambda o: o.get("kisi") == "Vedi Haddad")
h["satirlar"][-1][1] = "Doğu Berlin’de bir hastanede öldü; resmî açıklama lösemiydi. İsrailli gazeteci Aaron Klein (2006) Mossad’ın ona Bağdat’ta altı ay boyunca zehirli Belçika çikolatası yedirdiğini, Ronen Bergman (2018) ise diş macununa konan zehirle öldürdüğünü yazdı."
h["satirlar_en"][-1][1] = "Died in a hospital in East Berlin; the official cause was leukaemia. Israeli journalist Aaron Klein (2006) wrote that Mossad fed him poisoned Belgian chocolate in Baghdad for six months; Ronen Bergman (2018) wrote that it killed him with poisoned toothpaste."

# 4) İslami kuşak: 1979'da, İran devrimiyle başlar
I = AK["islami"]
I["yillar"] = [1979, 2023]
I["tez"] = "1979’da İran’daki devrim, solun ve Arap milliyetçiliğinin tıkandığı bir anda geldi. Camiden, hayır kurumlarından ve üniversitelerden yeni bir kuşak çıktı. Gazze’de Şeyh Ahmed Yasin’in kurduğu Mücemma İntifada’yla Hamas’a dönüştü; İslami Cihad tevhidi İslam’a göre yeniden örgütlendi. Lübnan’da Hizbullah, Yemen’de Ensarullah ve İran ile birlikte zamanla “direniş ekseni” denen bir cephe oluştu."
I["tez_en"] = "The revolution in Iran in 1979 came at a moment when the left and Arab nationalism had stalled. A new generation emerged from mosques, charities and universities. The Mujamma founded by Sheikh Ahmed Yassin in Gaza became Hamas with the Intifada; Islamic Jihad reorganised itself along the lines of a unifying (tawhidi) Islam. Together with Hezbollah in Lebanon, Ansarullah in Yemen and Iran, a front later called the “axis of resistance” took shape."
# 1979 öncesi öğeler Baas kuşağına, İslami etiketiyle
yeken = bul("islami", lambda o: o.get("kisi") == "Fethi Yeken")
if yeken:
    yeken["sira"] = "1964~b"
for o in tasi("islami", "baas", lambda o: (o.get("tarih") or o.get("ref") or "9999")[:4] < "1979" and o.get("tur") != "biyografi"
              or o.get("kisi") == "Fethi Yeken"):
    if o.get("tur") != "biyografi":
        o["ortak"] = sorted(set(o.get("ortak", []) + ["islami"]))
# İran devrimine ikinci görsel
ir = bul("islami", lambda o: o.get("baslik") == "İran’da devrim")
if ir:
    gor_ekle(ir, gorsel("iran-devrim-1979", "File:1979 Iranian Revolution.jpg", "Tahran’da devrim gösterisi, 1979", "A revolutionary demonstration in Tehran, 1979"),
             gorsel("iran-devrim-ress", "File:Iranian revolution in Rasht.jpg", "Reşt’te devrim gösterisi, 1978–1979", "A revolutionary demonstration in Rasht, 1978–1979"))

# 6) Ahmed Yasin: şehit edildi; biyografisi kartın altında
y = bul("islami", lambda o: o.get("tarih") == "2004-03-22")
y["baslik"] = "Şeyh Ahmed Yasin şehit edildi"
y["baslik_en"] = "Sheikh Ahmed Yassin is martyred"
y["metin"] = "Hamas’ın kurucusu Şeyh Ahmed Yasin, Gazze’de sabah namazından çıkarken İsrail helikopterlerinin attığı füzelerle şehit edildi; saldırıda dokuz kişi daha şehit oldu."
y["metin_en"] = "Hamas founder Sheikh Ahmed Yassin was martyred in Gaza by missiles fired from Israeli helicopters as he left the dawn prayer; nine other people were killed in the strike."
yb = bul("islami", lambda o: o.get("kisi") == "Şeyh Ahmed Yasin")
yb["et"] = "sehit"
yb["sira"] = "2004-03-22~b"
yb["satirlar"][-1][1] = "Sabah namazından çıkarken İsrail helikopterlerinin attığı füzelerle şehit edildi; saldırıda dokuz kişi daha şehit oldu."
if yb.get("satirlar_en"):
    yb["satirlar_en"][-1][1] = "Martyred by missiles fired from Israeli helicopters as he left the dawn prayer; nine other people were killed in the strike."

# 4b) Fethi Şikaki biyografisi
if not bul("islami", lambda o: o.get("kisi") == "Fethi Şikaki"):
    I["olaylar"].append({
        "tur": "biyografi", "et": "sehit", "sira": "1995-10-26~b",
        "kisi": "Fethi Şikaki", "kisi_en": "Fathi Shiqaqi", "yillar": "1951–1995",
        "ozet": "İslami Cihad’ın kurucusu. Nasırcı bir Arap milliyetçisi olarak başladı; 1967 yenilgisinden sonra İslami harekete geçti, İran devriminin ardından Müslüman Kardeşler’den kopup tevhidi bir İslam çizgisinde kendi hareketini kurdu.",
        "ozet_en": "The founder of Islamic Jihad. He began as a Nasserist Arab nationalist, turned to the Islamic movement after the 1967 defeat, and after the Iranian revolution broke with the Muslim Brotherhood to found his own movement along a unifying (tawhidi) Islamic line.",
        "satirlar": [
            ["1951", "Refah’ta, 1948’de Remle yakınlarındaki Zernuka köyünden sürülmüş bir mülteci ailede doğdu; UNRWA okullarında okudu."],
            ["1967’ye kadar", "Gençliğinde siyasete ilgi duydu ve Nasırcı Arap milliyetçiliğine yöneldi."],
            ["1967–1968", "Nekse inançlarını sorgulamasına yol açtı; Şeyh Ahmed Yasin’le tanışıp Müslüman Kardeşler’e katıldı."],
            ["1968–1974", "Birzeit’te matematik okudu, Kudüs’te öğretmenlik yaptı."],
            ["1974", "Mısır’da Zekazik Üniversitesi’nde tıp okumaya başladı."],
            ["1979", "İran devriminden sonra “Humeyni: İslami ve Alternatif Çözüm” kitabını yazdı, Müslüman Kardeşler’le bağını kopardı; siyasi ve İslami faaliyetleri yüzünden Mısır’da tutuklandı."],
            ["1980–1981", "Zekazik’teki Filistinli arkadaşlarıyla İslami Cihad’ın çekirdeğini kurdu; gizlice Filistin’e döndü, Kudüs’te Augusta Victoria Hastanesi’nde hekimlik yaptı."],
            ["1983 ve 1986", "İsrail tarafından tutuklandı; ikinci tutukluluğunda hapis cezasına çarptırıldı. Hareket 1984’te onun önderliğinde silahlı mücadeleye başladı."],
            ["1 Ağustos 1988", "Cezası bitmeden Lübnan’a sürüldü; Şam’a yerleşti."],
            ["26 Ekim 1995", "Libya’dan dönerken Malta’da, kaldığı otelin önünde Mossad tarafından vurularak şehit edildi; Şam’da Yermük kampındaki şehitliğe gömüldü."]],
        "satirlar_en": [
            ["1951", "Born in Rafah to a refugee family expelled in 1948 from Zarnuqa near Ramla; attended UNRWA schools."],
            ["Until 1967", "Drawn to politics young, he leaned toward Nasserist Arab nationalism."],
            ["1967–1968", "The Naksa made him re-examine his beliefs; introduced to Sheikh Ahmed Yassin, he joined the Muslim Brotherhood."],
            ["1968–1974", "Studied mathematics at Birzeit and taught in Jerusalem."],
            ["1974", "Began studying medicine at Zagazig University in Egypt."],
            ["1979", "After the Iranian revolution he wrote “Khomeini: The Islamic and Alternative Solution” and broke with the Brotherhood; he was arrested in Egypt for his political and Islamic activity."],
            ["1980–1981", "With Palestinian colleagues at Zagazig he formed the core of Islamic Jihad; he returned secretly to Palestine and worked as a doctor at the Augusta Victoria Hospital in Jerusalem."],
            ["1983 and 1986", "Arrested by Israel; sentenced to prison the second time. Under his leadership the movement began armed struggle in 1984."],
            ["1 August 1988", "Deported to Lebanon before the end of his sentence; settled in Damascus."],
            ["26 October 1995", "Shot dead by Mossad outside his hotel in Malta on his way back from Libya; buried in the martyrs’ cemetery of the Yarmouk camp in Damascus."]],
        "kaynaklar": [{"ad": "PalQuest: Fathi Shiqaqi", "url": "https://palquest.org/en/node/14247"},
                      {"ad": "Al Jazeera Net Ansiklopedisi (Arapça)", "url": "https://www.aljazeera.net/encyclopedia/2014/12/6/فتحي-الشقاقي"},
                      {"ad": "Encyclopedia.com", "url": "https://www.encyclopedia.com/politics/dictionaries-thesauruses-pictures-and-press-releases/shiqaqi-fathi-1951-1995"}],
        "kaynakca": []})

# 5) Bombalı eylemler kartı
b = bul("duvar", lambda o: o.get("baslik") == "Otobüsler ve kafeler: bombalı eylemler dönemi")
b["metin"] = b["metin"].replace(" düzenledi; ölenlerin çoğu sivildi.", " düzenledi.")
b["metin_en"] = b["metin_en"].replace("; most of the dead were civilians.", ".")
b.pop("vurgu", None); b.pop("vurgu_en", None)

# 7) Kudüs kararı İsrail’i tanımak kuşağına
list(tasi("islami", "tanima", lambda o: o.get("ref") == "2017-12-06"))

# 8) Daha çok görsel
v = bul("cozulme", lambda o: o.get("baslik", "").startswith("İkinci Viyana"))
gor_ekle(v, gorsel("viyana-casteels", "File:Pauwel Casteels - Battle of Vienna - Google Art Project.jpg", "Viyana Muharebesi, Pauwel Casteels", "The Battle of Vienna, Pauwel Casteels"))
l = bul("cozulme", lambda o: o.get("baslik", "").startswith("Lale Devri"))
gor_ekle(l, gorsel("sadabad-zenanname", "File:Women in gardens at Sadabad (from Zenanname).jpg", "Sadabad bahçeleri, Fazıl Enderuni’nin Zenanname’sinden minyatür, 18. yüzyıl", "The gardens of Sadabad, miniature from Fazıl Enderuni’s Zenanname, 18th century"),
        gorsel("ahmed3-cesme", "File:Brunnen Sultan Ahmet III.JPG", "III. Ahmed Çeşmesi bugün, Topkapı Sarayı önü", "The Fountain of Ahmed III today, outside Topkapı Palace"))
r = bul("duvar", lambda o: o.get("baslik", "").startswith("Refah: karakol"))
gor_ekle(r, gorsel("refah-kapisi", "File:Rafah Crossing.jpg", "Refah sınır kapısı", "The Rafah border crossing"))
AK["filistin"]["gorsel"] = gorsel("filistin-bayragi", "File:Palestine flag 11.jpg", "Filistin bayrağı", "The flag of Palestine")
AK["duvar"]["gorsel"] = "refah-tunel-2009"
r["gorseller"] = [g for g in r["gorseller"] if g != "refah-tunel-2009"]

YOL.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
DYOL.write_text(json.dumps(D, ensure_ascii=False, indent=1), encoding="utf-8")
GYOL.write_text(json.dumps(G, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
print("tamam")
