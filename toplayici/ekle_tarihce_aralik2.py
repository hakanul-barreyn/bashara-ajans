"""Tarihçe eklemeleri (13 Aralık 2026, ikinci parti):
Osmanlı'nın tıkanışı (Girit, Viyana, Zenta-Karlofça, Lale Devri), Mescid-i Aksa yangını, FKÖ şartının değişmesi,
yeni "Filistin'i tanımak" ve "Duvar öncesi operasyonlar" kuşakları, er-Rukn eş-Şedid. Tekrar çalıştırılırsa yinelemez."""
import json, pathlib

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


def ekle(akis, o):
    for x in AK[akis]["olaylar"]:
        if o.get("baslik") and x.get("baslik") == o["baslik"]:
            return
        if o.get("ref") and x.get("ref") == o["ref"]:
            return
    AK[akis]["olaylar"].append(o)


def ortak(akis, kosul, yeni):
    for o in AK[akis]["olaylar"]:
        if kosul(o):
            o["ortak"] = sorted(set(o.get("ortak", []) + [yeni]))


def K(ad, url):
    return {"ad": ad, "url": url}


# =============== Osmanlı: Haçova'dan III. Selim'e ===============
ekle("cozulme", {
    "yeni": True, "tarih": "1648-05-01", "tarih_ad": "1645–1669", "tarih_ad_en": "1645–1669",
    "baslik": "Girit: yirmi dört yıllık beraberlik",
    "baslik_en": "Crete: a twenty-four-year draw",
    "metin": "Haçova’dan sonra batıda büyük bir zafer gelmedi. 1645’te Venedik’in elindeki Girit’e çıkan Osmanlı ordusu adanın büyük kısmını üç yılda aldı, ama başkent Kandiye’ye takıldı. Kandiye kuşatması 1648’den 1669’a, 21 yıl sürdü; tarihin en uzun kuşatmalarından biri oldu. Venedik adayı kurtaramadı, Osmanlı da kuşatmayı bir türlü bitiremedi; İstanbul’daki yönetim karmaşası seferi yıllarca uzattı. Kent sonunda 1669’da teslim oldu. Bu sefer bir zaferden çok, iki tükenmiş gücün beraberliği olarak okunabilir: Osmanlı son büyük toprak kazancını yirmi dört yıllık bir savaşla elde etti.",
    "metin_en": "No great victory followed Mezőkeresztes in the west. The Ottoman army that landed on Venetian Crete in 1645 took most of the island in three years but stalled before the capital, Candia. The siege of Candia lasted 21 years, from 1648 to 1669, one of the longest in history. Venice could not save the island and the Ottomans could not finish the siege; confusion in Istanbul dragged the campaign on for years. The city finally surrendered in 1669. The campaign can be read less as a victory than as a draw between two exhausted powers: the Ottomans won their last great territorial gain through a twenty-four-year war.",
    "vurgu": ["iki tükenmiş gücün beraberliği"], "vurgu_en": ["a draw between two exhausted powers"],
    "gorseller": [gorsel("kandiye-1669", "File:Vue du siege de Candie en 1669.jpg", "Kandiye kuşatması, 1669", "The siege of Candia, 1669"),
                  gorsel("kandiye-1672", "File:Siege of Candia Scheither 1672.jpg", "Kandiye kuşatmasının planı, Scheither, 1672", "Plan of the siege of Candia, Scheither, 1672")],
    "kaynaklar": [K("EBSCO, Turks Conquer Crete", "https://www.ebsco.com/research-starters/history/turks-conquer-crete")],
    "kaynakca": [],
})
ekle("cozulme", {
    "yeni": True, "tarih": "1683-09-12",
    "baslik": "İkinci Viyana: altından kalkılamayan sefer",
    "baslik_en": "The second siege of Vienna: a campaign beyond its means",
    "metin": "Vezîriâzam Merzifonlu Kara Mustafa Paşa 14 Temmuz 1683’te Habsburg başkenti Viyana’yı kuşattı. Lağımlar surları birkaç yerden açtı, ama kent iki ay dayandı; 12 Eylül’de Kahlenberg’den inen Lehistan Kralı Sobieski komutasındaki ittifak ordusu Osmanlı ordusunu dağıttı. Kara Mustafa Belgrad’a çekildi, yenilgiyi başkalarına yüklemek için idamlar yaptırdı; 25 Aralık’ta kendisi padişahın emriyle boğduruldu. İmparatorluğun lojistiği, maliyesi ve komuta düzeni böyle bir seferi taşıyacak durumda değildi. Viyana, Osmanlı’nın Orta Avrupa’daki ilerleyişinin sonu oldu.",
    "metin_en": "On 14 July 1683 Grand Vizier Merzifonlu Kara Mustafa Pasha besieged Vienna, the Habsburg capital. Mines breached the walls in several places, but the city held for two months; on 12 September the allied army under the Polish king Sobieski came down from the Kahlenberg and routed the Ottoman army. Kara Mustafa withdrew to Belgrade and ordered executions to shift the blame; on 25 December he himself was strangled on the sultan’s orders. The empire’s logistics, finances and command were in no state to carry such a campaign. Vienna marked the end of the Ottoman advance into Central Europe.",
    "vurgu": ["böyle bir seferi taşıyacak durumda değildi"], "vurgu_en": ["in no state to carry such a campaign"],
    "gorseller": [gorsel("viyana-1683", "File:Anonym Entsatz Wien 1683.jpg", "Viyana kuşatması ve kurtarılışı, Eylül 1683; çağdaş, anonim tablo", "The siege and relief of Vienna, September 1683; contemporary anonymous painting"),
                  gorsel("viyana-brandt", "File:Battle of Vienna (1683) by Józef Brandt.PNG", "Viyana Muharebesi, Józef Brandt", "The Battle of Vienna, Józef Brandt")],
    "kaynaklar": [K("EBSCO, Defeat of the Ottomans at Vienna", "https://www.ebsco.com/research-starters/history/defeat-ottomans-vienna")],
    "kaynakca": [],
})
ekle("cozulme", {
    "yeni": True, "tarih": "1697-09-11", "tarih_ad": "1697–1699", "tarih_ad_en": "1697–1699",
    "baslik": "Zenta ve Karlofça: on altı yıllık savaşın sonu",
    "baslik_en": "Zenta and Karlowitz: the end of a sixteen-year war",
    "metin": "Viyana’dan sonra Habsburglar, Lehistan, Venedik ve Rusya Kutsal İttifak’ta birleşti; savaş on altı yıl sürdü ve Osmanlı ordusu cepheden cepheye geri çekildi. Macaristan’ı geri almak için son büyük seferi bizzat Sultan II. Mustafa yönetti; 11 Eylül 1697’de Zenta’da Tisa nehrini geçerken baskına uğrayan ordu ağır bir bozguna uğradı. 26 Ocak 1699’da imzalanan Karlofça Antlaşması’yla Osmanlı, Avrupa’da ilk kez büyük toprak kaybetti: Macaristan’ın çoğu, Erdel ve Slavonya elden çıktı. Bundan sonra imparatorlukta siyasi ve askerî bir tıkanıklık başladı: savaşlar artık kazanmak için değil, kaybı sınırlamak için yapılıyordu.",
    "metin_en": "After Vienna the Habsburgs, Poland, Venice and Russia joined in the Holy League; the war lasted sixteen years and the Ottoman army fell back front after front. Sultan Mustafa II personally led the last great campaign to retake Hungary; on 11 September 1697 the army was caught crossing the Tisza at Zenta and suffered a crushing defeat. With the Treaty of Karlowitz, signed on 26 January 1699, the Ottomans lost substantial territory in Europe for the first time: most of Hungary, Transylvania and Slavonia were gone. A political and military deadlock set in: wars were now fought not to win but to limit losses.",
    "vurgu": ["ilk kez büyük toprak kaybetti"], "vurgu_en": ["lost substantial territory in Europe for the first time"],
    "gorseller": [gorsel("zenta-eisenhut", "File:A zentai csata Eisenhut Ferenc képe.jpg", "Zenta Muharebesi, Franz Eisenhut, 1896", "The Battle of Zenta, Franz Eisenhut, 1896"),
                  gorsel("zenta-blaas", "File:Karl von Blaas - Die Schlacht bei Zenta 1697 - 2732 - Kunsthistorisches Museum.jpg", "Zenta Muharebesi, Karl von Blaas", "The Battle of Zenta, Karl von Blaas"),
                  gorsel("karlofca-1699", "File:Negotiation of the peace of Karlowitz.jpg", "Karlofça barış görüşmeleri, 1699; çağdaş gravür", "The peace talks at Karlowitz, 1699; contemporary engraving")],
    "kaynaklar": [K("EBSCO, Holy League (1684–1699)", "https://ebsco.com/research-starters/history/holy-league-1684-1699"),
                  K("Taylor & Francis", "https://www.taylorfrancis.com/books/9781315840826/chapters/10.4324/9781315840826-11")],
    "kaynakca": [],
})
ekle("cozulme", {
    "yeni": True, "tarih": "1718-07-21", "tarih_ad": "1718–1730", "tarih_ad_en": "1718–1730",
    "baslik": "Lale Devri: yıkılışı bilen bir saray",
    "baslik_en": "The Tulip Era: a court that knew the fall was coming",
    "metin": "Pasarofça Antlaşması’ndan (1718) sonra III. Ahmed ve damadı Vezîriâzam Nevşehirli İbrahim Paşa savaştan çekildi; on iki yıl boyunca Sadabad köşkleri, bahçe eğlenceleri, lale merakı ve yeni çeşmeler devrin simgesi oldu. İlk Osmanlı matbaası da bu yıllarda kuruldu. Aynı dönemde Osmanlı aydınları İbn Haldun’un devletlerin doğup yükseldiği ve kaçınılmaz olarak çöktüğü teorisini benimsemişti: Kâtip Çelebi ve Naima bu teoriden etkilendi, Pîrîzâde Mukaddime’yi 1725–1730 arasında Türkçeye çevirdi. Lale Devri’ni, yıkılışı kaçınılmaz gören bir yönetici sınıfın kalanı harcamaya yöneldiği bir dönem olarak okumak mümkün; bu bir yorum, bazı tarihçiler devri yenileşmenin başlangıcı sayıyor. Devir, Eylül 1730’da Patrona Halil isyanıyla kanlı biçimde kapandı; I. Mahmud açılımların çoğunu geri aldı. Tıkanıklık, 1789’da III. Selim tahta çıkana kadar sürdü.",
    "metin_en": "After the Treaty of Passarowitz (1718) Ahmed III and his son-in-law, Grand Vizier Nevşehirli İbrahim Pasha, withdrew from war; for twelve years the pavilions of Sadabad, garden parties, the craze for tulips and new fountains became the emblems of the age. The first Ottoman printing press was set up in these years. In the same period Ottoman intellectuals had adopted Ibn Khaldun’s theory that states are born, rise and inevitably decline: Katib Çelebi and Naima were influenced by it, and Pirizade translated the Muqaddimah into Turkish between 1725 and 1730. The Tulip Era can be read as a ruling class that saw the fall as inevitable turning to spend what was left; this is an interpretation, and some historians see the era as the beginning of reform. It ended in blood with the Patrona Halil revolt of September 1730; Mahmud I reversed most of its openings. The deadlock lasted until Selim III came to the throne in 1789.",
    "vurgu": ["bu bir yorum"], "vurgu_en": ["this is an interpretation"],
    "gorseller": [gorsel("ahmed3-cesme-1867", "File:Ahmed III Fountain, Pascal Sebah, 1867.jpg", "III. Ahmed Çeşmesi (1728), Pascal Sébah’ın 1867 fotoğrafı", "The Fountain of Ahmed III (1728), photographed by Pascal Sébah in 1867"),
                  gorsel("patrona-halil", "File:Patrona khalil calkoen.jpeg", "Patrona Halil, Jean Baptiste Vanmour", "Patrona Halil, by Jean Baptiste Vanmour")],
    "kaynaklar": [K("Encyclopedia.com, Tulip Era", "https://www.encyclopedia.com/history/encyclopedias-almanacs-transcripts-and-maps/tulip-era-ottoman-empire"),
                  K("Ejder Okumuş, İbn Haldûn’un Osmanlı düşüncesine etkisi", "https://dergipark.org.tr/en/download/article-file/2274735"),
                  K("Birsen Aybüke Evranos", "https://dergipark.org.tr/tr/download/article-file/2205529"),
                  K("Yavuz Yıldırım, Dîvân 2006/2", "https://dergipark.org.tr/en/download/article-file/254507")],
    "kaynakca": [{"ad": "Cornell Fleischer, “Royal Authority, Dynastic Cyclism, and ‘Ibn Khaldûnism’ in Sixteenth-Century Ottoman Letters”, Journal of Asian and African Studies 18 (1983)",
                  "ad_en": "Cornell Fleischer, “Royal Authority, Dynastic Cyclism, and ‘Ibn Khaldûnism’ in Sixteenth-Century Ottoman Letters”, Journal of Asian and African Studies 18 (1983)", "tur": "akademik"}],
})

# =============== Mescid-i Aksa yangını ===============
ekle("islami", {
    "yeni": True, "tarih": "1969-08-21",
    "baslik": "Mescid-i Aksa yandı",
    "baslik_en": "Al-Aqsa burns",
    "metin": "21 Ağustos 1969 sabahı Avustralyalı Denis Michael Rohan, Mağaribe Kapısı’ndan girdiği Mescid-i Aksa’nın kıble mescidini ateşe verdi. Selahaddin Eyyubi’nin 1187’de Kudüs’ü geri aldığında koydurduğu sekiz asırlık minber yandı. BM Güvenlik Konseyi 271 sayılı kararla İsrail’i kınadı; ABD çekimser kaldı. Müslüman devletler birkaç hafta sonra Rabat’ta toplandı ve İslam Konferansı Örgütü bu zirveden doğdu. Başbakan Golda Meir’e atfedilen, ama kaynağı gösterilemeyen bir söze göre o gece uyuyamamış, ertesi gün Arapların her yönden geleceğini düşünmüştü. O gün kimse gelmedi. Gelenler, 7 Ekim 2023 sabahı geldi.",
    "metin_en": "On the morning of 21 August 1969 the Australian Denis Michael Rohan entered al-Aqsa through the Moroccans’ Gate and set fire to the qibla prayer hall. The eight-century-old minbar that Saladin had installed when he retook Jerusalem in 1187 burned. The UN Security Council condemned Israel in Resolution 271; the United States abstained. Muslim states met in Rabat a few weeks later, and the Organisation of the Islamic Conference was born of that summit. According to words attributed to Prime Minister Golda Meir, for which no source has been produced, she could not sleep that night, thinking the Arabs would come from every direction the next day. No one came that day. Those who came, came on the morning of 7 October 2023.",
    "vurgu": ["O gün kimse gelmedi. Gelenler, 7 Ekim 2023 sabahı geldi."], "vurgu_en": ["No one came that day. Those who came, came on the morning of 7 October 2023."],
    "gorseller": [gorsel("aksa-minber", "File:El Aksa (i.e., al-Aqsa) Mosque. Cedar pulpit & mihrab LOC matpc.03246 (cropped and retouched).jpg", "1969’da yanan Selahaddin minberi, yangından önce (Matson koleksiyonu)", "Saladin’s minbar, burned in 1969, before the fire (Matson collection)"),
                  gorsel("aksa-minber-kapi", "File:Saladin Minbar-Aqsa.JPG", "Selahaddin minberinin kapıları, Manda dönemi", "The doors of Saladin’s minbar, Mandate period")],
    "kaynaklar": [K("Al Jazeera Net (Arapça)", "https://www.ajnet.me/encyclopedia/2016/8/21/كيف-أحرق-المسجد-الأقصى-عام-1969"),
                  K("BM UNISPAL, 1969 yazışmaları", "https://www.un.org/unispal/?p=178356"),
                  K("The New Arab", "https://www.newarab.com/analysis/fifty-years-after-they-burned-al-aqsa")],
    "kaynakca": [],
})

# =============== FKÖ şartı ===============
ekle("tanima", {
    "yeni": True, "tarih": "1996-04-24",
    "baslik": "Filistin İsrail’i yok etmekten vazgeçti",
    "baslik_en": "Palestine gave up destroying Israel",
    "metin": "FKÖ 9 Eylül 1993’te İsrail’i tanımıştı. 24 Nisan 1996’da Filistin Ulusal Konseyi, 32 yıl sonra ilk kez Filistin toprağında, Gazze’de toplandı ve Ulusal Şart’ın İsrail’in yok edilmesini öngören maddelerini 54’e karşı 504 oyla kaldırdı. Başkan Clinton kararı memnuniyetle karşıladı; İsrail ise kararın yeterince açık olmadığını söyledi. 14 Aralık 1998’de Clinton’ın Gazze ziyaretinde konsey üyeleri bu kararı el kaldırarak bir kez daha onayladı. İsrail bugüne kadar Filistin devletini tanımadı.",
    "metin_en": "The PLO had recognised Israel on 9 September 1993. On 24 April 1996 the Palestinian National Council met in Gaza, on Palestinian soil for the first time in 32 years, and voted 504 to 54 to remove the clauses of the National Charter that called for Israel’s destruction. President Clinton welcomed the decision; Israel said it was not explicit enough. On 14 December 1998, during Clinton’s visit to Gaza, council members reaffirmed the decision by a show of hands. Israel has never recognised the State of Palestine.",
    "vurgu": ["İsrail bugüne kadar Filistin devletini tanımadı."], "vurgu_en": ["Israel has never recognised the State of Palestine."],
    "kaynaklar": [K("BM UNISPAL", "https://www.un.org/unispal/?p=188240"),
                  K("Christian Science Monitor, 26 Nisan 1996", "https://csmonitor.com/1996/0426/042696.intl.intl.4.html"),
                  K("Encyclopedia.com", "https://www.encyclopedia.com/politics/dictionaries-thesauruses-pictures-and-press-releases/palestine-national-charter")],
    "kaynakca": [],
})

# =============== Yeni kuşak: Filistin'i tanımak ===============
if "filistin" not in AK:
    yeni = {"anahtar": "filistin", "ad": "Filistin’i tanımak", "ad_en": "Recognising Palestine", "ar": "الاعتراف بفلسطين",
            "yillar": [1988, 2025], "renk": "#2e7d4f",
            "tez": "Filistin devleti 15 Kasım 1988’de Cezayir’de, bir işgalin ortasında ilan edildi. Onu ilk tanıyanlar Arap, Afrika, Asya ve Doğu Bloku ülkeleriydi; Batı otuz yıl bekledi. Bugün BM’nin 193 üyesinden 157’si Filistin’i tanıyor, ama devletin toprağı hâlâ İsrail’in denetiminde ve BM’ye tam üyeliği ABD vetosuyla kapalı.",
            "tez_en": "The State of Palestine was declared in Algiers on 15 November 1988, in the middle of an occupation. The first to recognise it were Arab, African, Asian and Eastern Bloc states; the West waited thirty years. Today 157 of the 193 UN members recognise Palestine, yet its land is still under Israeli control and full UN membership is blocked by a US veto.",
            "gecis": "Tanıyanların listesi uzadı; sahada ise Filistin’in toprağı daralmaya devam etti.",
            "gecis_en": "The list of those recognising Palestine grew longer; on the ground its land kept shrinking.",
            "olaylar": []}
    i = [a["anahtar"] for a in d["akislar"]].index("tanima")
    d["akislar"].insert(i + 1, yeni)
    AK["filistin"] = yeni

ortak("fedai", lambda o: o.get("ref") == "1988-11-15", "filistin")
ortak("tanima", lambda o: o.get("baslik") == "Batı’da tanıma dalgası", "filistin")
ekle("filistin", {"yeni": True, "tarih": "1988-11-15", "sira": "1988-11-15~t",
    "baslik": "İlk tanıyanlar: Cezayir, Türkiye, Malezya", "baslik_en": "The first to recognise: Algeria, Turkey, Malaysia",
    "metin": "Cezayir, Arafat’ın bağımsızlığı ilan etmesinden dakikalar sonra Filistin devletini tanıyan ilk ülke oldu. Türkiye ve Malezya aynı gün tanıdı; Türkiye FKÖ ile 1975’ten beri resmî ilişki içindeydi. Yıl sonuna kadar Arap Birliği üyeleri, eski Sovyet bloku ve Afrika ile Asya’dan yaklaşık 80 ülke Filistin’i tanımıştı. Avrupa’da Filistin’i tanıyan tek ülkeler uzun süre Türkiye ve Doğu Bloku’ydu.",
    "metin_en": "Algeria became the first country to recognise the State of Palestine, minutes after Arafat proclaimed independence. Turkey and Malaysia recognised it the same day; Turkey had had official relations with the PLO since 1975. By the end of the year about 80 countries from the Arab League, the former Soviet bloc, Africa and Asia had recognised Palestine. For a long time Turkey and the Eastern Bloc were the only ones in Europe to do so.",
    "kaynaklar": [K("Khaleej Times", "https://www.khaleejtimes.com/world/mena/palestine-countries-recognising-why-does-it-matter"),
                  K("Palestine Studies kronolojisi", "https://chronology.palestine-studies.org/node/12466"),
                  K("T.C. Dışişleri Bakanlığı", "https://mfa.gov.tr/turkiye_s-political-relations-with-the-palestinian-national-authority.en.mfa")],
    "kaynakca": []})
ekle("filistin", {"ref": "2012-11-29"})
ekle("filistin", {"yeni": True, "tarih": "2011-10-31",
    "baslik": "UNESCO’ya tam üyelik", "baslik_en": "Full membership of UNESCO",
    "metin": "BM’ye tam üyelik başvurusu Güvenlik Konseyi’nde takılınca Filistin, BM’nin kültür kurumu UNESCO’ya tam üye oldu. ABD buna kurumun finansmanını keserek karşılık verdi.",
    "metin_en": "When its application for full UN membership stalled in the Security Council, Palestine became a full member of UNESCO, the UN’s cultural agency. The United States responded by cutting the agency’s funding.",
    "kaynaklar": [K("Al Jazeera, 22 Mayıs 2024", "https://www.aljazeera.com/news/2024/5/22/mapping-which-countries-recognise-palestine-in-2024")], "kaynakca": []})
ekle("filistin", {"yeni": True, "tarih": "2014-10-30",
    "baslik": "İsveç: AB’nin içinden ilk tanıma", "baslik_en": "Sweden: the first recognition from inside the EU",
    "metin": "İsveç, Avrupa Birliği üyesiyken Filistin’i tanıyan ilk ülke oldu. Polonya, Çekya, Macaristan, Romanya, Bulgaristan ve Kıbrıs da Filistin’i tanıyordu, ama hepsi bunu AB’ye girmeden önce yapmıştı.",
    "metin_en": "Sweden became the first country to recognise Palestine while already a member of the European Union. Poland, Czechia, Hungary, Romania, Bulgaria and Cyprus also recognised Palestine, but all had done so before joining the EU.",
    "kaynaklar": [K("UNRIC", "https://unric.org/en/recognition-of-palestine-a-long-history/"),
                  K("The National", "https://www.thenationalnews.com/news/mena/2024/05/22/which-countries-recognise-palestine-state")], "kaynakca": []})
ekle("filistin", {"yeni": True, "tarih": "2024-04-18",
    "baslik": "Tek bir veto", "baslik_en": "A single veto",
    "metin": "Filistin’in BM’ye tam üyeliğini tavsiye eden karar tasarısı Güvenlik Konseyi’nde 12 oy aldı; İngiltere ve İsviçre çekimser kaldı. Tasarıyı ABD tek başına veto etti.",
    "metin_en": "The draft resolution recommending Palestine’s full UN membership won 12 votes in the Security Council; Britain and Switzerland abstained. The United States vetoed it alone.",
    "vurgu": ["ABD tek başına veto etti"], "vurgu_en": ["vetoed it alone"],
    "kaynaklar": [K("Middle East Eye", "https://www.middleeasteye.net/news/these-countries-recognise-palestine-statehood")], "kaynakca": []})
ekle("filistin", {"yeni": True, "tarih": "2024-05-10",
    "baslik": "Genel Kurul: 143 evet", "baslik_en": "The General Assembly: 143 in favour",
    "metin": "BM Genel Kurulu, Filistin’in BM üyeliğine uygun olduğunu 9’a karşı 143 oyla karara bağladı ve Güvenlik Konseyi’nden meseleyi yeniden ele almasını istedi; 25 ülke çekimser kaldı. Karar Filistin’e Eylül 2024’ten itibaren yeni haklar tanıdı. Türkiye tasarının yaklaşık 80 eş sunucusu arasındaydı.",
    "metin_en": "The UN General Assembly decided by 143 votes to 9 that Palestine is qualified for UN membership and asked the Security Council to reconsider; 25 countries abstained. The resolution gave Palestine new rights from September 2024. Turkey was among the draft’s roughly 80 co-sponsors.",
    "kaynaklar": [K("VOA (GlobalSecurity)", "https://www.globalsecurity.org/military/library/news/2024/05/mil-240510-voa03.htm"),
                  K("Anadolu Ajansı", "https://www.aa.com.tr/en/europe/belgium-denmark-spain-welcome-un-resolution-to-reconsider-palestines-membership-bid/3216205")], "kaynakca": []})
ekle("filistin", {"yeni": True, "tarih": "2024-05-28",
    "baslik": "İspanya, İrlanda, Norveç", "baslik_en": "Spain, Ireland, Norway",
    "metin": "Üç Avrupa ülkesi Filistin’i aynı gün tanıdı; tanıyan ülke sayısı 146’ya çıktı. İsrail üç ülkedeki büyükelçilerini geri çağırdı.",
    "metin_en": "Three European countries recognised Palestine on the same day, bringing the total to 146. Israel recalled its ambassadors from all three.",
    "kaynaklar": [K("Al Jazeera, 28 Mayıs 2024", "https://www.aljazeera.com/news/2024/5/28/ireland-norway-and-spain-recognised-palestine-what-has-that-changed")], "kaynakca": []})
ekle("filistin", {"yeni": True, "tarih": "2025-09-23",
    "baslik": "157 ülke", "baslik_en": "157 countries",
    "metin": "Fransa’nın ardından Belçika, Lüksemburg, Malta, Monako ve Andorra da BM Genel Kurulu’nda Filistin’i tanıdı. Böylece Filistin’i tanıyan BM üyesi sayısı 157’ye, üyelerin yüzde 81’ine çıktı. Tanımayanlar arasında ABD, Almanya, İtalya ve Japonya kaldı.",
    "metin_en": "After France, Belgium, Luxembourg, Malta, Monaco and Andorra also recognised Palestine at the UN General Assembly. The number of UN members recognising Palestine rose to 157, or 81 per cent. The United States, Germany, Italy and Japan remained among those that do not.",
    "kaynaklar": [K("Al Jazeera, 23 Eylül 2025", "https://aljazeera.com/news/2025/9/23/which-are-the-150-countries-that-have-recognised-palestine-as-of-2025"),
                  K("Siasat", "https://www.siasat.com/157-countries-now-recognise-palestine-at-united-nations-3274966/")], "kaynakca": []})

# =============== Yeni kuşak: Duvar öncesi operasyonlar ===============
if "duvar" not in AK:
    yeni = {"anahtar": "duvar", "ad": "Duvar öncesi operasyonlar", "ad_en": "Operations before the wall", "ar": "عمليات ما قبل الجدار",
            "yillar": [1993, 2021], "renk": "#5c4a2e",
            "tez": "İsrail, Gazze sınırına yer altına inen 65 kilometrelik bir “demir duvar”ı Aralık 2021’de tamamladı. Duvarı yaptıran, 2014’te tünellerden çıkan Kassam savaşçılarıydı. Bu kuşak, duvardan önceki çeyrek yüzyılı anlatıyor: kentlerdeki bombalı eylemlerden karakolların altına kazılan tünellere, denizden çıkarmadan dört savaşa kadar.",
            "tez_en": "In December 2021 Israel completed a 65-kilometre “iron wall” that reaches underground along the Gaza border. What made it build the wall were the Qassam fighters who came out of tunnels in 2014. This current covers the quarter-century before the wall: from bombings in Israeli cities to tunnels dug under outposts, from a landing by sea to four wars.",
            "gecis": "Duvar 7 Aralık 2021’de tamamlandı. Yirmi iki ay sonra Aksa Tufanı’nda aşıldı.",
            "gecis_en": "The wall was completed on 7 December 2021. Twenty-two months later it was breached in Al-Aqsa Flood.",
            "olaylar": []}
    i = [a["anahtar"] for a in d["akislar"]].index("islami")
    d["akislar"].insert(i + 1, yeni)
    AK["duvar"] = yeni

ortak("islami", lambda o: o.get("ref") == "2021-05-10", "duvar")
ekle("duvar", {"yeni": True, "tarih": "1994-04-06", "tarih_ad": "1993–2005", "tarih_ad_en": "1993–2005",
    "baslik": "Otobüsler ve kafeler: bombalı eylemler dönemi", "baslik_en": "Buses and cafés: the era of bombings",
    "metin": "Kassam Tugayları 1993’ten 2000’lerin ortasına kadar İsrail kentlerinde otobüsleri, durakları, pazar yerlerini ve lokantaları hedef alan bombalı eylemler düzenledi; ölenlerin çoğu sivildi. İlk eylem 16 Nisan 1993’te Mehola Kavşağı’ndaydı. Büyük dalga, 25 Şubat 1994’te bir yerleşimcinin El-Halil’deki İbrahim Camii’nde namaz kılan 29 Filistinliyi öldürmesinin ardından geldi: Hamas, katliamın kırkıncı gününde Afula’da (8 ölü) ve bir hafta sonra Hadera’da (5 ölü) otobüsleri vurdu ve bunları katliama misilleme olarak sundu. Ekim 1994’te Tel Aviv’de bir otobüste 22 kişi öldü. İkinci İntifada’da en ağır kayıplar Kudüs’teki Sbarro lokantasında (Ağustos 2001, 15 ölü) ve Netanya’daki Park Oteli’nde (Mart 2002, 30 ölü) verildi. Uluslararası Af Örgütü daha 1994’te Hamas’a sivillere saldırmaktan koşulsuz vazgeçmesi çağrısı yaptı.",
    "metin_en": "From 1993 to the mid-2000s the Qassam Brigades carried out bombings in Israeli cities targeting buses, bus stops, markets and restaurants; most of the dead were civilians. The first was at Mehola Junction on 16 April 1993. The great wave came after a settler killed 29 Palestinians at prayer in the Ibrahimi Mosque in Hebron on 25 February 1994: on the fortieth day after the massacre Hamas struck buses in Afula (8 dead) and a week later in Hadera (5 dead), presenting them as retaliation. In October 1994, 22 people were killed on a bus in Tel Aviv. In the Second Intifada the heaviest tolls came at the Sbarro restaurant in Jerusalem (August 2001, 15 dead) and the Park Hotel in Netanya (March 2002, 30 dead). As early as 1994 Amnesty International called on Hamas to stop attacking civilians unconditionally.",
    "vurgu": ["ölenlerin çoğu sivildi"], "vurgu_en": ["most of the dead were civilians"],
    "kaynaklar": [K("İsrail Devlet Arşivi", "https://catalog.archives.gov.il/en/?p=24992"),
                  K("Uluslararası Af Örgütü, 1994", "https://www.amnesty.org/en/wp-content/uploads/2021/06/mde150041994en.pdf"),
                  K("JTA kronolojisi", "https://jta.org/archive/israels-struggle-against-terror-a-chronology-of-deadly-attacks")],
    "kaynakca": []})
ekle("duvar", {"yeni": True, "tarih": "2004-12-12",
    "baslik": "Refah: karakolun altındaki tünel", "baslik_en": "Rafah: the tunnel under the outpost",
    "metin": "Mısır sınırındaki Refah kapısını tutan İsrail karakolunun altına kazılan yaklaşık 250 metrelik tünele 1,5 ton patlayıcı yerleştirildi. Patlamanın ardından iki savaşçı karakola girdi. Beş İsrail askeri öldürüldü, karakol yıkıldı. Eylemi Kassam Tugayları ve Fetih’e bağlı Fetih Kartalları ortak üstlendi; Kartallar savaşçılarından Muhayyed el-Ağa’nın şehit düştüğünü açıkladı ve eylemi Arafat’ın ölümüne karşılık olarak sundu.",
    "metin_en": "About 1.5 tonnes of explosives were placed in a roughly 250-metre tunnel dug under the Israeli outpost guarding the Rafah crossing on the Egyptian border. After the blast two fighters stormed the outpost. Five Israeli soldiers were killed and the outpost was destroyed. The Qassam Brigades and the Fatah Hawks, linked to Fatah, claimed the attack jointly; the Hawks announced that their fighter Muhayyed al-Agha had been martyred and presented the attack as a response to Arafat’s death.",
    "gorseller": [gorsel("refah-tunel-2009", "File:Smuggling tunnel in Rafah (2009).jpg", "Refah’ta bir tünel, 2009", "A tunnel in Rafah, 2009")],
    "kaynaklar": [K("JTA", "https://www.jta.org/archive/palestinian-sappers-blew-up-an-israeli-army-outpost"),
                  K("Dawn", "https://www.dawn.com/news/376889"),
                  K("Albawaba", "https://www.albawaba.net/news/gaza-strip-least-five-israeli-soldiers-killed-palestinian-attack-militay-outpost")],
    "kaynakca": []})
ekle("duvar", {"yeni": True, "tarih": "2006-06-25",
    "baslik": "“Dağılan Yanılsama”: Kerem Şalom ve Şalit", "baslik_en": "“Dispelled Illusion”: Kerem Shalom and Shalit",
    "metin": "Kassam Tugayları, Halk Direniş Komiteleri ve İslam Ordusu’nun ortak kazdığı tünelden çıkan savaşçılar Kerem Şalom yakınındaki bir İsrail mevzisini bastı. İki asker öldürüldü, Onbaşı Gilad Şalit esir alındı. Şalit beş yıl Gölge Timi’nin elinde kaldı; Ekim 2011’de 1.027 Filistinli tutsak karşılığında teslim edildi.",
    "metin_en": "Fighters emerging from a tunnel dug jointly by the Qassam Brigades, the Popular Resistance Committees and the Army of Islam raided an Israeli position near Kerem Shalom. Two soldiers were killed and Corporal Gilad Shalit was captured. Shalit was held by the Shadow Unit for five years and handed over in October 2011 in exchange for 1,027 Palestinian prisoners.",
    "gorseller": ["salit-2011"] if any(x[0] == "salit-2011" for x in G) else [],
    "kaynaklar": [K("İsrail Dışişleri, tüneller", "https://embassies.gov.il/MFA/Hasbara/Pages/Hamas-terror-tunnels.aspx")],
    "kaynakca": []})
ekle("duvar", {"ref": "2008-12-27", "baslik": "El-Furkan Savaşı (İsrail’in adıyla Dökme Kurşun)", "baslik_en": "The Battle of al-Furqan (Israel’s “Cast Lead”)",
    "sonuc": "Kassam’ın Grad roketleri ilk kez Beerşeba ve Aşdod’a ulaştı. Savaş bir anlaşmayla değil, iki tek taraflı ateşkesle bitti.",
    "sonuc_en": "Qassam’s Grad rockets reached Beersheba and Ashdod for the first time. The war ended not with an agreement but with two unilateral ceasefires."})
ekle("duvar", {"yeni": True, "tarih": "2012-11-14",
    "baslik": "Siccil Taşları (İsrail’in adıyla Bulut Sütunu)", "baslik_en": "Stones of Sijjil (Israel’s “Pillar of Defence”)",
    "metin": "Sekiz günlük savaş, Kassam komutanı Ahmed el-Caberi’nin bir hava saldırısında şehit edilmesiyle başladı. Gazze’den atılan roketler ilk kez Tel Aviv ve Kudüs yönüne ulaştı. 162 Filistinli şehit oldu; savaş 21 Kasım’da, Mursi dönemindeki Mısır’ın arabuluculuğuyla Kahire’de varılan ateşkesle bitti.",
    "metin_en": "The eight-day war began with the killing of Qassam commander Ahmed al-Jabari in an air strike. Rockets fired from Gaza reached towards Tel Aviv and Jerusalem for the first time. 162 Palestinians were killed; the war ended on 21 November with a ceasefire reached in Cairo through the mediation of Egypt under Morsi.",
    "kaynaklar": [K("Al Jazeera, 22 Kasım 2012", "https://www.aljazeera.com/news/2012/11/22/gaza-ceasefire-goes-into-effect")], "kaynakca": []})
ekle("duvar", {"ref": "2014-07-08", "baslik": "Yenilmiş Ekin (İsrail’in adıyla Koruyucu Kenar)", "baslik_en": "Eaten Straw (Israel’s “Protective Edge”)",
    "sonuc": "51 gün süren savaşta Kassam tünellerden ve denizden İsrail tarafına geçti; iki İsrail askeri Kassam’ın eline geçti. Bu savaş, İsrail’in yeraltı duvarını inşa etme kararının nedeni oldu.",
    "sonuc_en": "In the 51-day war Qassam crossed into Israel through tunnels and from the sea; two Israeli soldiers fell into Qassam’s hands. This war led Israel to decide to build the underground wall."})
ekle("duvar", {"yeni": True, "tarih": "2014-07-08", "sira": "2014-07-08~z",
    "baslik": "Zikim: denizden ilk baskın", "baslik_en": "Zikim: the first raid from the sea",
    "metin": "Savaşın ilk günü Kassam’ın beş deniz komandosu dalış ekipmanıyla Gazze’nin kuzeyinden yüzerek Zikim’deki İsrail üssünün kıyısına çıktı. Hareket, denizden sızma kapasitesini ilk kez gösterdi. Beş mücahit de şehit düştü.",
    "metin_en": "On the first day of the war five Qassam naval commandos in diving gear swam from northern Gaza and came ashore at the Israeli base at Zikim. The movement showed its ability to infiltrate from the sea for the first time. All five fighters were martyred.",
    "kaynaklar": [K("İsrail ordusu sitesi (yalnız metin)", "https://www.idf.il/en/mini-sites/hamas/watch-5-of-the-scariest-moments-from-the-2014-israel-gaza-conflict/")], "kaynakca": []})
ekle("duvar", {"yeni": True, "tarih": "2014-07-17",
    "baslik": "Sufa: kara harekâtını getiren tünel", "baslik_en": "Sufa: the tunnel that brought the ground offensive",
    "metin": "İnsani ateşkesten saatler önce 13 Kassam savaşçısı Sufa kibbutzu yakınında bir tünelden çıktı. Netanyahu ve Yaalon aynı akşam tünellere karşı kara harekâtı emri verdi. Dört gün sonra Nir Am yakınında tünelden çıkan savaşçılar bir İsrail birliğini tanksavar füzesiyle vurdu, dört asker öldürüldü.",
    "metin_en": "Hours before a humanitarian truce, 13 Qassam fighters emerged from a tunnel near Kibbutz Sufa. That evening Netanyahu and Yaalon ordered a ground offensive against the tunnels. Four days later fighters emerging from a tunnel near Nir Am hit an Israeli unit with an anti-tank missile, killing four soldiers.",
    "kaynaklar": [K("Globes", "https://en.globes.co.il/en/article-israel-thwarts-major-gaza-tunnel-infiltration-1000955611"),
                  K("İsrail Dışişleri", "https://embassies.gov.il/zagreb/NewsAndEvents/Pages/Rise-in-rocket-fire-from-Gaza-3-Jul-2014.aspx")], "kaynakca": []})
ekle("duvar", {"yeni": True, "tarih": "2014-07-20", "tarih_ad": "20 Temmuz ve 1 Ağustos 2014", "tarih_ad_en": "20 July and 1 August 2014",
    "baslik": "Şucaiye ve Refah: Kassam’ın elindeki iki asker", "baslik_en": "Shujaiya and Rafah: two soldiers in Qassam’s hands",
    "metin": "Şucaiye’de Golani Tugayı’nın zırhlı aracı vuruldu, yedi asker öldürüldü; Oron Şaul’un cesedi Kassam’ın eline geçti. 1 Ağustos’ta, ateşkesin yürürlüğe girmesinden iki saat sonra Refah’ta Teğmen Hadar Goldin Kassam’ın eline geçti. İki asker on bir yıl Gazze’de kaldı: Şaul’un cesedini İsrail ordusu Ocak 2025’te buldu, Goldin’in cesedini Kassam 9 Kasım 2025’te Refah’taki bir tünelden çıkarıp teslim etti.",
    "metin_en": "In Shujaiya an armoured vehicle of the Golani Brigade was hit and seven soldiers were killed; Oron Shaul’s body fell into Qassam’s hands. On 1 August, two hours after a ceasefire took effect, Lieutenant Hadar Goldin was taken by Qassam in Rafah. The two soldiers remained in Gaza for eleven years: the Israeli army found Shaul’s body in January 2025, and Qassam recovered Goldin’s body from a tunnel in Rafah and handed it over on 9 November 2025.",
    "kaynaklar": [K("İsrail Dışişleri", "https://embassies.gov.il/zagreb/NewsAndEvents/Pages/Rise-in-rocket-fire-from-Gaza-3-Jul-2014.aspx"),
                  K("AP (PBS), 9 Kasım 2025", "https://www.pbs.org/newshour/world/hamas-hands-over-remains-israel-believes-are-of-soldier-hadar-goldin-held-since-2014"),
                  K("NBC News", "https://www.nbcnews.com/world/israel/hamas-return-israeli-soldier-body-gaza-rcna242809")], "kaynakca": []})
ekle("duvar", {"yeni": True, "tarih": "2014-07-28",
    "baslik": "Nahal Oz: kamera kayıttaydı", "baslik_en": "Nahal Oz: the camera was rolling",
    "metin": "Kassam’ın tünel birliği Nahal Oz yakınında, sınırın 150 metre içinde tünelden çıktı ve bir İsrail askerî mevzisine girdi. Beş asker öldürüldü. Savaşçılar mevzideki makineli tüfeklerle tünele döndü; operasyonun kamera kaydı Arap kanallarında tekrar tekrar gösterildi. Ynet, ordunun bu baskını nasıl göremediğini sordu.",
    "metin_en": "Qassam’s tunnel unit emerged from a tunnel 150 metres inside the border near Nahal Oz and entered an Israeli army position. Five soldiers were killed. The fighters returned to the tunnel with the position’s machine guns; footage of the operation was shown again and again on Arab channels. Ynet asked how the army had failed to see the raid coming.",
    "kaynaklar": [K("Reuters (Yahoo)", "https://news.yahoo.com/gaza-militants-kill-five-israeli-soldiers-infiltrating-tunnel-033649910.html"),
                  K("Bloomberg", "https://www.bloomberg.com/news/articles/2014-08-20/retooled-hamas-bloodies-israel-with-help-from-hezbollah"),
                  K("Ynet", "https://www.ynetnews.com/article/4552236")], "kaynakca": []})
ekle("duvar", {"yeni": True, "tarih": "2021-12-07",
    "baslik": "“Demir duvar” tamamlandı", "baslik_en": "The “iron wall” is completed",
    "metin": "İsrail Savunma Bakanlığı, Gazze sınırındaki 65 kilometrelik bariyerin üç buçuk yıllık inşaattan sonra tamamlandığını açıkladı: yer altında sensörlü bir duvar, altı metre yüksekliğinde “akıllı” bir çit, radarlar, kameralar ve denizde bir izleme sistemi. Bakan Gantz’a göre bu, Hamas ile İsrail’in güneyindeki yerleşimler arasına konan bir “demir duvar”dı. Bariyer, Hamas’ın 2014’te tünellerle İsrail ordusunu gafil avlamasından sonra tasarlanmıştı.",
    "metin_en": "Israel’s Defence Ministry announced that the 65-kilometre barrier on the Gaza border had been completed after three and a half years of construction: an underground wall with sensors, a six-metre “smart” fence, radars, cameras and a maritime monitoring system. Minister Gantz called it an “iron wall” between Hamas and the residents of southern Israel. The barrier had been designed after Hamas used tunnels to blindside the Israeli army in 2014.",
    "gorseller": [gorsel("gazze-sinir-duvari", "File:Gaza Border Wall.jpg", "Gazze sınırında yıkılıp yeniden örülmüş bir duvar parçası", "A section of the Gaza border wall that was broken down and filled back in")],
    "kaynaklar": [K("Al Jazeera, 7 Aralık 2021", "https://www.aljazeera.com/news/2021/12/7/israel-announces-completion-of-underground-gaza-border-barrier"),
                  K("Dawn", "https://www.dawn.com/news/1662467"),
                  K("Reuters (Yahoo)", "https://news.yahoo.com/israel-announces-completion-underground-gaza-140555188.html")], "kaynakca": []})

# =============== er-Rukn eş-Şedid ===============
ekle("tufan", {"yeni": True, "tarih": "2023-09-12", "tarih_ad": "2020–2023", "tarih_ad_en": "2020–2023",
    "baslik": "Er-Rukn eş-Şedid: dört yıl, herkesin gözü önünde", "baslik_en": "Al-Rukn al-Shadid: four years, in plain sight",
    "metin": "Gazze’deki silahlı gruplar 29 Aralık 2020’de Ortak Operasyon Odası komutasında ilk ortak tatbikatlarını yaptı; adı Kur’an’daki “sağlam dayanak” ifadesinden geliyordu. Senaryolarda tank basma ve asker esir alma vardı. Tatbikat her yıl tekrarlandı: Aralık 2021’de bir hafta sürdü, Aralık 2022’de bir askerî üsse baskın ve esir alma oynandı. Dördüncüsü 12 Eylül 2023’te, Gazze’den çekilmenin yıldönümünde yapıldı; dalış ekipmanlı savaşçılar da görüntülendi. İsrail basını bunları çoğu zaman bir propaganda gösterisi olarak okudu. Dördüncü tatbikattan 25 gün sonra Aksa Tufanı başladı.",
    "metin_en": "On 29 December 2020 the armed groups in Gaza held their first joint exercise under the command of the Joint Operations Room; its name came from the Qur’anic phrase “a strong support”. The scenarios included storming a tank and capturing a soldier. The drill was repeated every year: in December 2021 it lasted a week, and in December 2022 a raid on a military base and the capture of a soldier were rehearsed. The fourth was held on 12 September 2023, the anniversary of the withdrawal from Gaza; fighters in diving gear were filmed too. The Israeli press mostly read these as a propaganda show. Twenty-five days after the fourth drill, Al-Aqsa Flood began.",
    "vurgu": ["Dördüncü tatbikattan 25 gün sonra Aksa Tufanı başladı."], "vurgu_en": ["Twenty-five days after the fourth drill, Al-Aqsa Flood began."],
    "ortak": ["islami"],
    "kaynaklar": [K("Al-Monitor, Aralık 2020", "https://al-monitor.com/originals/2020/12/palestinian-factions-groups-joint-military-drill-gaza-israel.html"),
                  K("Jerusalem Post, Eylül 2023", "https://www.jpost.com/middle-east/article-758693"),
                  K("Jerusalem Post, Aralık 2020", "https://jpost.com/arab-israeli-conflict/gazas-drill-preparation-for-war-or-a-pr-stunt-653632")], "kaynakca": []})

YOL.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
GYOL.write_text(json.dumps(G, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
print("tamam", len(G))
