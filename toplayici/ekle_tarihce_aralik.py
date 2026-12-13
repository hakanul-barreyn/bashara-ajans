"""Tarihçe eklemeleri (13 Aralık 2026): Hannibal ve savaş ilanı, şehit kartları,
Hizbullah'ın 8 Ekim kartına Celile notu, Siyonist örgütlerin kuruluş kartları.
Bir kez çalıştırılır; aynı başlık/kişi varsa tekrar eklemez."""
import json, pathlib

YOL = pathlib.Path(__file__).resolve().parent.parent / "site" / "tarihce-akis.json"
d = json.loads(YOL.read_text(encoding="utf-8"))
AK = {a["anahtar"]: a for a in d["akislar"]}


def var_mi(akis, o):
    for x in AK[akis]["olaylar"]:
        if o.get("kisi") and x.get("kisi") == o["kisi"]:
            return True
        if o.get("baslik") and x.get("baslik") == o["baslik"]:
            return True
    return False


def ekle(akis, o):
    if not var_mi(akis, o):
        AK[akis]["olaylar"].append(o)


# ---------- 1) Hannibal ve savaş ilanı ----------
ekle("tufan", {
    "yeni": True, "tarih": "2023-10-07", "sira": "2023-10-07~h",
    "baslik": "Hannibal Direktifi: Be’eri’deki ev",
    "baslik_en": "The Hannibal Directive: the house in Be’eri",
    "metin": "Haaretz’in Temmuz 2024’te ortaya çıkardığına göre İsrail ordusu 7 Ekim’de Hannibal Direktifi’ni uyguladı: esir alınmayı önlemek için, içinde kendi insanları olsa da araçlara ve binalara ateş açılması. En çok tartışılan olay Be’eri kibbutzundaki Pessi Cohen’in eviydi. 99. Tümen komutanı Tuğgeneral Barak Hiram, içinde 14 rehine bulunan eve tank atışı emri verdi; rehinelerden 13’ü öldü. Ordunun kendi soruşturması ölümlerin çoğunu Kassam savaşçılarının ateşine bağladı ve komutanı akladı; ama ordu sözcüsü Hagari, evin dışındaki bir rehinenin büyük olasılıkla tank şarapnelinden öldüğünü kabul etti. Hiram, New York Times’a verdiği röportajda tanka “sivil kayıplar pahasına da olsa” içeri girme emri verdiğini söylemişti.",
    "metin_en": "According to Haaretz’s July 2024 revelations, the Israeli army applied the Hannibal Directive on 7 October: firing on vehicles and buildings to prevent captures, even with its own people inside. The most disputed case was Pessi Cohen’s house in Kibbutz Be’eri. The commander of the 99th Division, Brig. Gen. Barak Hiram, ordered a tank to fire on the house, where 14 hostages were held; 13 of them died. The army’s own probe blamed most of the deaths on Qassam fighters’ fire and cleared the commander; but army spokesman Hagari admitted that a hostage outside the house was very likely killed by tank shrapnel. Hiram had told The New York Times that he ordered the tank in “even at the cost of civilian casualties”.",
    "vurgu": ["kendi insanları olsa da"], "vurgu_en": ["even with its own people inside"],
    "kaynaklar": [
        {"ad": "Times of Israel, Be’eri soruşturması", "url": "https://www.timesofisrael.com/liveblog_entry/people-slaughtered-in-their-homes-beeri-families-presented-with-idf-probe-into-oct-7-battle-at-kibbutz/"},
        {"ad": "İsrail ordusu basın brifingi, 11 Temmuz 2024", "url": "https://www.globalsecurity.org/military/library/news/2024/07/mil-240711-idf01.htm"},
        {"ad": "The JC", "url": "https://www.thejc.com/news/israel/idf-investigation-clears-commander-of-killing-civilians-in-kibbutz-beeri-tank-attack-pja31a8a"},
    ],
    "kaynakca": [{"ad": "Yaniv Kubovich, “IDF Ordered Hannibal Directive on October 7 to Prevent Hamas Taking Soldiers Captive”, Haaretz, 7 Temmuz 2024",
                  "ad_en": "Yaniv Kubovich, “IDF Ordered Hannibal Directive on October 7 to Prevent Hamas Taking Soldiers Captive”, Haaretz, 7 July 2024", "tur": "birincil"}],
})

ekle("tufan", {
    "yeni": True, "tarih": "2023-10-08",
    "baslik": "Savaş ilanı: 40/A maddesi elli yıl sonra",
    "baslik_en": "Declaring war: Article 40A after fifty years",
    "metin": "İsrail Güvenlik Kabinesi 7’yi 8 Ekim’e bağlayan gece, Temel Yasa’nın (Hükûmet) “devlet ancak hükûmet kararıyla savaşa girebilir” diyen 40. maddesini işleterek resmen savaş ilan etti. Bu madde en son 1973’te, Mısır ve Suriye ordularına karşı işletilmişti; bu kez karşıda bir devlet değil, kuşatma altındaki Gazze’den çıkan bir direniş hareketi vardı. Başbakanlık açıklamasına göre savaş 7 Ekim sabah 06.00’da başlamıştı. Kara harekâtı 27 Ekim gecesi genişletildi.",
    "metin_en": "On the night of 7–8 October the Israeli Security Cabinet formally declared war by invoking Article 40 of the Basic Law: The Government, which says the state may begin a war only by a government decision. The article had last been invoked in 1973, against the armies of Egypt and Syria; this time the other side was not a state but a resistance movement that had come out of besieged Gaza. According to the Prime Minister’s Office, the war had begun at 06:00 on 7 October. The ground offensive was expanded on the night of 27 October.",
    "vurgu": ["en son 1973’te"], "vurgu_en": ["last been invoked in 1973"],
    "kaynaklar": [
        {"ad": "NBC News, 8 Ekim 2023", "url": "https://www.nbcnews.com/news/amp/live-blog/rcna119362?page=7"},
        {"ad": "JURIST", "url": "https://www.jurist.org/news/2023/10/israel-declares-state-of-war-amid-hamas-attacks/"},
        {"ad": "Siasat", "url": "https://www.siasat.com/israel-invokes-article-40-aleph-to-declare-war-after-50-years-2716436"},
    ],
    "kaynakca": [],
})

# ---------- 3) Hizbullah: beklenen Celile harekâtı gelmedi ----------
for o in AK["tufan"]["olaylar"]:
    if o.get("baslik") == "Hizbullah 8 Ekim’de cepheye girdi" and "Celile" not in o["metin"]:
        o["metin"] = o["metin"].replace(
            "saldırının Gazze’deki direnişle dayanışma için yapıldığını açıkladı.",
            "saldırının Gazze’deki direnişle dayanışma için yapıldığını açıkladı. Kuzeyde beklenen kara harekâtı ise gelmedi. İsrail ordusu, Rıdvan Kuvveti’nin yıllardır hazırladığı “Celile’yi fethetme” planını biliyordu ve Kuzey Komutanlığı bir istilaya hazırlanmıştı. Yedioth Ahronoth’a göre 8 Ekim’de sınırda 2.400 Rıdvan savaşçısı ve 500 İslami Cihad mensubu emir bekliyordu. Hizbullah ise kendini “destek cephesi” ile sınırladı.")
        o["metin_en"] = o["metin_en"].replace(
            "saying the attack was in solidarity with the resistance in Gaza.",
            "saying the attack was in solidarity with the resistance in Gaza. The expected ground offensive in the north never came. The Israeli army knew of the Radwan Force’s long-prepared plan to “conquer the Galilee”, and Northern Command had braced for an invasion. According to Yedioth Ahronoth, 2,400 Radwan fighters and 500 Islamic Jihad members were waiting for the order on the border on 8 October. Hezbollah instead limited itself to a “support front”.")
        o["vurgu"] = ["Gazze’deki direnişle dayanışma için", "beklenen kara harekâtı ise gelmedi"]
        o["vurgu_en"] = ["in solidarity with the resistance in Gaza", "never came"]
        o["kaynaklar"] = o["kaynaklar"] + [
            {"ad": "Ynet, Ocak 2026", "url": "https://www.ynetnews.com/magazine/article/r1fcm6yrbl"},
            {"ad": "Times of Israel, 1 Ekim 2024", "url": "https://www.timesofisrael.com/idf-hezbollah-was-ready-to-invade-en-mass"},
        ]


# ---------- 2) Şehit kartları ----------
def sehit(sira, kisi, kisi_en, yillar, ozet, ozet_en, satirlar, satirlar_en, kaynaklar):
    ekle("tufan", {"tur": "biyografi", "et": "sehit", "sira": sira, "kisi": kisi, "kisi_en": kisi_en, "yillar": yillar,
                   "ozet": ozet, "ozet_en": ozet_en, "satirlar": satirlar, "satirlar_en": satirlar_en, "kaynaklar": kaynaklar})


sehit("2024-01-02~b", "Salih el-Aruri", "Saleh al-Arouri", "1966–2024",
      "Kassam Tugayları’nın Batı Şeria’daki kurucusu, Hamas Siyasi Bürosu’nun başkan yardımcısı. Hareketin İran ve Hizbullah’la ilişkilerini yürütüyordu.",
      "Founder of the Qassam Brigades in the West Bank and deputy head of Hamas’s political bureau. He handled the movement’s relations with Iran and Hezbollah.",
      [["1966", "Ramallah yakınlarındaki Arura köyünde doğdu; El-Halil Üniversitesi’nde şeriat okudu."],
       ["1987", "Birinci İntifada’yla kurulan Hamas’a katıldı."],
       ["1991", "Kassam Tugayları’nın Batı Şeria’daki askerî yapısını kurdu; uzun yıllar İsrail hapishanelerinde kaldı."],
       ["2010", "Siyasi Büro’ya girdi; Ekim 2017’de başkan yardımcısı oldu."],
       ["2 Ocak 2024", "Beyrut’un Dahiye semtinde bir Hamas bürosuna yapılan İsrail insansız hava aracı saldırısında şehit oldu."]],
      [["1966", "Born in the village of Arura near Ramallah; studied sharia at Hebron University."],
       ["1987", "Joined Hamas, founded with the First Intifada."],
       ["1991", "Built the Qassam Brigades’ military structure in the West Bank; spent long years in Israeli prisons."],
       ["2010", "Joined the political bureau; became its deputy head in October 2017."],
       ["2 January 2024", "Killed in an Israeli drone strike on a Hamas office in Beirut’s Dahiyeh district."]],
      [{"ad": "Al Jazeera, 3 Ocak 2024", "url": "https://www.aljazeera.com/news/2024/1/3/who-was-saleh-al-arouri-the-hamas-leader-killed-in-beirut"},
       {"ad": "Al-Monitor (AFP)", "url": "https://www.al-monitor.com/originals/2024/01/who-was-saleh-al-aruri-hamas-deputy-killed-lebanon"},
       {"ad": "ECFR", "url": "https://ecfr.eu/mapping_palestinian_politics/detail/saleh_al_arouri"}])

sehit("2024-03-10~b", "Mervan İsa", "Marwan Issa", "1965–2024",
      "Kassam Tugayları’nın genelkurmay başkan yardımcısı, Muhammed Dayf’in sağ kolu. “Gölge adam” diye anılırdı.",
      "Deputy chief of staff of the Qassam Brigades and Mohammed Deif’s right hand. He was known as the “shadow man”.",
      [["1965", "Nekbe’de Beyt Tima köyünden sürülen bir ailenin çocuğu olarak Bureyc kampında doğdu."],
       ["1987–1993", "Birinci İntifada’da tutuklandı; yaklaşık beş yıl hapis yattı. Basketbol kariyeri böyle bitti."],
       ["1991", "Kassam Tugayları’nın Bureyc’teki ilk kadroları arasında yer aldı."],
       ["Mart 2024", "Nuseyrat kampına yapılan İsrail hava saldırısında şehit oldu."],
       ["30 Ocak 2025", "Kassam sözcüsü Ebu Ubeyde ölümünü doğruladı ve onu “Kassam’ın aklı” diye andı."]],
      [["1965", "Born in Bureij camp to a family driven from the village of Beit Tima in the Nakba."],
       ["1987–1993", "Arrested in the First Intifada; spent about five years in prison, which ended his basketball career."],
       ["1991", "Among the first Qassam Brigades cadres in Bureij."],
       ["March 2024", "Killed in an Israeli air strike on Nuseirat camp."],
       ["30 January 2025", "Qassam spokesman Abu Obeida confirmed his death and called him “the mind of al-Qassam”."]],
      [{"ad": "Al Majalla", "url": "https://en.majalla.com/node/313896/profiles/marwan-issa-shadow-man-hamas"},
       {"ad": "ECFR", "url": "https://ecfr.eu/special/mapping_palestinian_politics/marwan_issa"},
       {"ad": "FDD’s Long War Journal, 30 Ocak 2025", "url": "https://www.fdd.org/analysis/2025/01/30/hamas-confirms-the-death-of-mohammad-deif-and-other-senior-leaders/"}])

sehit("2024-07-13~b", "Muhammed Dayf", "Mohammed Deif", "1965–2024",
      "Kassam Tugayları’nın kurucularından ve yirmi yılı aşkın komutanı. 7 Ekim’in planlayıcılarından biriydi; düşmanları ona “dokuz canlı kedi” diyordu.",
      "One of the founders of the Qassam Brigades and its commander for more than twenty years. He was one of the planners of 7 October; his enemies called him “the cat with nine lives”.",
      [["1965", "Han Yunus kampında Muhammed Diyab el-Masri adıyla doğdu."],
       ["1990’lar", "Kassam Tugayları’nın kurucuları arasında yer aldı."],
       ["2002", "Kassam’ın komutanı oldu; sayısız suikast girişiminden sağ çıktı."],
       ["13 Temmuz 2024", "Mevasi’deki “insani bölge”ye yapılan ve en az 90 kişiyi öldüren saldırıda şehit oldu."],
       ["30 Ocak 2025", "Ebu Ubeyde ölümünü doğruladı: “Düşmanı otuz yıldan fazla yordu.”"]],
      [["1965", "Born Mohammed Diab al-Masri in Khan Younis camp."],
       ["1990s", "Among the founders of the Qassam Brigades."],
       ["2002", "Became Qassam commander; survived countless assassination attempts."],
       ["13 July 2024", "Killed in the strike on the al-Mawasi “humanitarian zone” that killed at least 90 people."],
       ["30 January 2025", "Abu Obeida confirmed his death: “He exhausted the enemy for more than 30 years.”"]],
      [{"ad": "Al Jazeera, 30 Ocak 2025", "url": "https://www.aljazeera.com/news/2025/1/30/hamas-confirms-the-killing-of-military-commander-mohammed-deif"},
       {"ad": "Inquirer (AFP)", "url": "https://globalnation.inquirer.net/262934/hamas-confirms-death-of-its-military-chief-mohammed-deif/amp"},
       {"ad": "Dunya News", "url": "https://dunyanews.tv/amp/english/865601.php"}])

sehit("2024-07-31~b", "İsmail Heniyye", "Ismail Haniyeh", "1962–2024",
      "Hamas Siyasi Bürosu başkanı ve 2006–2007’de Filistin başbakanı. Ateşkes müzakerelerinde hareketin baş müzakerecisiydi.",
      "Head of Hamas’s political bureau and Palestinian prime minister in 2006–2007. He was the movement’s chief negotiator in the ceasefire talks.",
      [["1962", "Aşkelon’dan (el-Cura) sürülen bir ailenin çocuğu olarak Şati kampında doğdu."],
       ["1987", "Kuruluşuyla birlikte Hamas’a katıldı."],
       ["2006", "Seçimleri kazanan Hamas’ın listesinden Filistin başbakanı oldu."],
       ["2017", "Siyasi Büro başkanlığına seçildi."],
       ["Nisan 2024", "Üç oğlu ve dört torunu bir İsrail saldırısında şehit oldu."],
       ["31 Temmuz 2024", "İran Cumhurbaşkanı Pezeşkiyan’ın yemin törenine katıldıktan saatler sonra Tahran’da kaldığı binaya yapılan saldırıda şehit oldu. İsrail saldırıyı Aralık 2024’te üstlendi."]],
      [["1962", "Born in Shati camp to a family driven from Ashkelon (al-Jura)."],
       ["1987", "Joined Hamas at its founding."],
       ["2006", "Became Palestinian prime minister on the list of Hamas, which won the elections."],
       ["2017", "Elected head of the political bureau."],
       ["April 2024", "Three of his sons and four grandchildren were killed in an Israeli strike."],
       ["31 July 2024", "Killed in a strike on the building where he was staying in Tehran, hours after attending the swearing-in of Iranian President Pezeshkian. Israel claimed the attack in December 2024."]],
      [{"ad": "Al Jazeera, 31 Temmuz 2024", "url": "https://www.aljazeera.com/news/2024/7/31/who-was-ismail-haniyeh-the-hamas-political-chief-killed-in-iran"},
       {"ad": "The New Arab", "url": "https://newarab.com/news/who-was-ismail-haniyeh-hamas-leader-assassinated-iran"},
       {"ad": "ECFR", "url": "https://ecfr.eu/special/mapping_palestinian_politics/ismail_haniyeh_plc/"}])

sehit("2024-10-16~b", "Yahya Sinvar", "Yahya Sinwar", "1962–2024",
      "Gazze’de Hamas’ın lideri, Heniyye’den sonra Siyasi Büro başkanı. 22 yılını İsrail hapishanelerinde geçirdi; Refah’ta çatışarak şehit düştü.",
      "Hamas’s leader in Gaza and head of the political bureau after Haniyeh. He spent 22 years in Israeli prisons and fell fighting in Rafah.",
      [["1962", "Mecdel’den (Aşkelon) sürülen bir ailenin çocuğu olarak Han Yunus kampında doğdu; Gazze İslam Üniversitesi’nde Arap dili okudu."],
       ["1988", "Tutuklandı, dört kez müebbet hapis cezasına çarptırıldı."],
       ["2011", "22 yıl sonra Şalit takasında serbest bırakılan 1.027 tutsaktan biri oldu."],
       ["6 Ağustos 2024", "Heniyye’nin yerine Siyasi Büro başkanlığına getirildi."],
       ["16 Ekim 2024", "Refah’ın Tel es-Sultan semtinde İsrail askerleriyle çatışırken şehit oldu."]],
      [["1962", "Born in Khan Younis camp to a family driven from al-Majdal (Ashkelon); studied Arabic at the Islamic University of Gaza."],
       ["1988", "Arrested and sentenced to four life terms."],
       ["2011", "After 22 years, one of the 1,027 prisoners freed in the Shalit exchange."],
       ["6 August 2024", "Named head of the political bureau in place of Haniyeh."],
       ["16 October 2024", "Killed while fighting Israeli troops in Tel al-Sultan, Rafah."]],
      [{"ad": "Anadolu Ajansı, 17 Ekim 2024", "url": "https://www.aa.com.tr/en/middle-east/profile-yahya-sinwar-from-israeli-prisons-to-leading-hamas-amid-gaza-genocide/3365586"},
       {"ad": "SBS", "url": "https://www.sbs.com.au/news/article/who-was-yahya-sinwar-the-hamas-leader-killed-by-israeli-forces/af2pwgseh"},
       {"ad": "Al Jazeera", "url": "https://www.aljazeera.com/news/2024/8/6/who-is-yahya-sinwar-ismail-haniyehs-successor-as-hamas-chief"}])

sehit("2026-05-15~b", "İzzeddin el-Haddad", "Izz al-Din al-Haddad", "1970–2026",
      "Kassam Tugayları’nın son komutanı. “Kassam’ın hayaleti” diye anılırdı; ateşkes sürerken Gazze Şehri’nde şehit oldu.",
      "The latest commander of the Qassam Brigades, known as the “ghost of al-Qassam”. He was killed in Gaza City while the ceasefire was in force.",
      [["1970", "Gazze’de doğdu."],
       ["1987", "Hamas’a katıldı; birlik komutanlığından Gazze Tugayı’nın operasyon sorumluluğuna yükseldi."],
       ["Savaş yılları", "Gazze Şehri Tugayı’nı yönetti; iki oğlu savaşta şehit oldu."],
       ["2025", "Muhammed Sinvar’ın şehadetinden sonra Kassam’ın komutasını üstlendi."],
       ["15 Mayıs 2026", "Rimal’de bir daireye ve kaçmaya çalışan bir araca yapılan çifte saldırıda eşi ve kızıyla birlikte şehit oldu; Hamas ertesi gün ölümünü doğruladı."]],
      [["1970", "Born in Gaza."],
       ["1987", "Joined Hamas; rose from unit commander to head of operations of the Gaza Brigade."],
       ["War years", "Led the Gaza City Brigade; two of his sons were killed in the war."],
       ["2025", "Took command of the Qassam Brigades after the killing of Mohammed Sinwar."],
       ["15 May 2026", "Killed with his wife and daughter in a double strike on an apartment in Rimal and a car trying to flee; Hamas confirmed his death the next day."]],
      [{"ad": "Al Jazeera, 17 Mayıs 2026", "url": "https://www.aljazeera.com/amp/news/2026/5/17/how-will-izz-al-din-al-haddads-assassination-impact-hamas-gaza-operations"},
       {"ad": "Shafaq News", "url": "https://shafaq.com/en/Middle-East/Qassam-commander-Izz-al-Din-al-Haddad-killed-in-Israeli-strike"},
       {"ad": "Bernama (AA)", "url": "https://www.bernama.com/en/news.php?id=2558347"}])


# ---------- 4) Siyonist örgütlerin kuruluş kartları ----------
def kurulus(akis, sira, kisi, kisi_en, yillar, ozet, ozet_en, satirlar, satirlar_en, kaynaklar):
    ekle(akis, {"tur": "biyografi", "et": "kurulus", "sira": sira, "kisi": kisi, "kisi_en": kisi_en, "yillar": yillar,
                "ozet": ozet, "ozet_en": ozet_en, "satirlar": satirlar, "satirlar_en": satirlar_en, "kaynaklar": kaynaklar})


kurulus("siyonizm", "1909-04", "Bar Giora ve Haşomer", "Bar Giora and Hashomer", "1907–1920",
        "Osmanlı Filistini’ndeki ilk Siyonist silahlı bekçi örgütleri. Yahudi kolonilerinde Arap bekçilerin yerine Yahudi bekçileri koymayı amaçladılar.",
        "The first Zionist armed watchmen’s organisations in Ottoman Palestine. Their aim was to replace Arab guards in the Jewish colonies with Jewish ones.",
        [["1907", "Yafa’da, Yitzhak Ben-Zvi’nin evinde gizli Bar Giora cemiyeti kuruldu. Adını Roma’ya karşı savaşan Şimon bar Giora’dan aldı."],
         ["Nisan 1909", "Bar Giora, ülke çapında kolonileri korumayı üstlenen Haşomer’e (“Bekçi”) dönüştü; başında Yisrael Şohat vardı."],
         ["1914–1918", "Savaş boyunca Osmanlı yönetimine kendini kapatma bahanesi vermemeye çalıştı."],
         ["Haziran 1920", "Hagana kurulunca ayrı bir örgüt olarak dağıldı."]],
        [["1907", "The secret Bar Giora society was founded in Jaffa, in the home of Yitzhak Ben-Zvi, named after Simon bar Giora, who fought Rome."],
         ["April 1909", "Bar Giora became Hashomer (“The Watchman”), which took on guarding colonies across the country, led by Yisrael Shochat."],
         ["1914–1918", "During the war it tried to give the Ottoman authorities no pretext to shut it down."],
         ["June 1920", "Disbanded as a separate body when the Haganah was founded."]],
        [{"ad": "Jewish Virtual Library", "url": "https://www.jewishvirtuallibrary.org/jsource/History/pail.html"},
         {"ad": "Yahudi Ajansı arşivi", "url": "https://archive.jewishagency.org/peace-and-conflict/content/23707/"}])

kurulus("parsel", "1920-06-15", "Hagana", "Haganah", "1920–1948",
        "Yişuv’un yeraltı ordusu. Önce kolonileri korumak için kuruldu; 1948’de İsrail ordusunun omurgası oldu.",
        "The underground army of the Yishuv. Founded to guard the colonies, it became the backbone of the Israeli army in 1948.",
        [["15 Haziran 1920", "Nisan 1920 Nebi Musa olaylarından sonra Ahdut ha-Avoda partisi tarafından kuruldu; Haşomer’in yerini aldı."],
         ["1920’ler–1930’lar", "Gençlere askerî eğitim verdi, silah depoları ve yeraltı küçük silah atölyeleri kurdu."],
         ["1938", "İngilizlerin Arap isyanına karşı kurduğu Özel Gece Timleri’ne adam verdi."],
         ["1945–1946", "İrgun ve Lehi’yle birlikte İngilizlere karşı ortak eylemler yürüttü."],
         ["1947", "On iki tugaya ulaştı."],
         ["28 Mayıs 1948", "İsrail ordusuna dönüştürülerek dağıtıldı."]],
        [["15 June 1920", "Founded by the Ahdut ha-Avodah party after the Nebi Musa events of April 1920; it replaced Hashomer."],
         ["1920s–1930s", "Gave young people military training and set up arms depots and underground small-arms workshops."],
         ["1938", "Supplied men to the Special Night Squads the British formed against the Arab revolt."],
         ["1945–1946", "Ran joint operations against the British with the Irgun and Lehi."],
         ["1947", "Grew to twelve brigades."],
         ["28 May 1948", "Dissolved into the Israeli army."]],
        [{"ad": "Encyclopedia.com", "url": "https://www.encyclopedia.com/humanities/encyclopedias-almanacs-transcripts-and-maps/haganah"},
         {"ad": "Bar-Ilan Üniversitesi", "url": "https://www.biu.ac.il/en/article/9170"}])

kurulus("isyan", "1929-08", "Yahudi Ajansı", "The Jewish Agency", "1929–",
        "Manda metnindeki “bir Yahudi ajansı” ifadesinden doğan kurum. Dünya Siyonist Teşkilatı’nın yürütme kolu olarak göçü ve yerleşimi yönetti.",
        "The body born of the Mandate text’s call for “a Jewish agency”. As the executive arm of the World Zionist Organization it ran immigration and settlement.",
        [["1922", "Filistin Mandası metni, yönetime danışacak “bir Yahudi ajansı” öngördü."],
         ["1929", "Yahudi Ajansı resmen kuruldu; Siyonist olmayan Yahudi kuruluşlarına da açıldı."],
         ["Mayıs 1941", "Hagana’yla birlikte Palmah’ın kurulmasına karar verdi."],
         ["29 Haziran 1946", "İngilizler “Kara Cumartesi”de ajansın yürütme kurulu üyelerini tutukladı."],
         ["1948", "Devletin kuruluşundan sonra İsrail Yahudi Ajansı adını aldı."]],
        [["1922", "The Mandate for Palestine called for “a Jewish agency” to advise the administration."],
         ["1929", "The Jewish Agency was formally founded and opened to non-Zionist Jewish bodies."],
         ["May 1941", "Decided with the Haganah to form the Palmach."],
         ["29 June 1946", "On “Black Saturday” the British arrested members of its executive."],
         ["1948", "After the state was founded it became the Jewish Agency for Israel."]],
        [{"ad": "Encyclopedia.com", "url": "https://encyclopedia.com/politics/dictionaries-thesauruses-pictures-and-press-releases/jewish-agency-israel-jai"},
         {"ad": "Jewish Virtual Library", "url": "https://www.jewishvirtuallibrary.org/the-palmach"}])

kurulus("isyan", "1931-04", "İrgun (Etzel)", "Irgun (Etzel)", "1931–1948",
        "Hagana’dan ayrılan revizyonist komutanların kurduğu yeraltı örgütü. 1946’da Kral Davud Oteli’ni havaya uçurdu.",
        "The underground group founded by revisionist commanders who broke away from the Haganah. In 1946 it blew up the King David Hotel.",
        [["Nisan 1931", "Avraham Tehomi ve Hagana’dan ayrılan bir grup komutan Kudüs’te kurdu."],
         ["Haziran 1940", "İngilizlerle savaş içi iş birliği yüzünden bölündü; Avraham Stern ayrılıp Lehi’yi kurdu."],
         ["22 Temmuz 1946", "Kudüs’teki Kral Davud Oteli’nde İngiliz yönetim merkezini havaya uçurdu; 91 kişi öldü."],
         ["Nisan 1948", "Lehi’yle birlikte Deyr Yasin katliamını gerçekleştirdi."],
         ["1948", "İsrail ordusuna katıldı."]],
        [["April 1931", "Founded in Jerusalem by Avraham Tehomi and a group of commanders who left the Haganah."],
         ["June 1940", "Split over wartime cooperation with the British; Avraham Stern left and founded Lehi."],
         ["22 July 1946", "Blew up the British administrative headquarters in Jerusalem’s King David Hotel; 91 people were killed."],
         ["April 1948", "Carried out the Deir Yassin massacre together with Lehi."],
         ["1948", "Joined the Israeli army."]],
        [{"ad": "Encyclopedia.com", "url": "https://encyclopedia.com/religion/encyclopedias-almanacs-transcripts-and-maps/irgun-zevai-leummi"},
         {"ad": "SAGE, Encyclopedia of Terrorism", "url": "https://sk.sagepub.com/ency/edvol/embed/terrorism/chpt/irgun-zvai-leumi"}])

kurulus("isyan", "1940-08", "Lehi (Stern Çetesi)", "Lehi (the Stern Gang)", "1940–1948",
        "İrgun’dan kopan en küçük ve en sert yeraltı grubu. Savaş sürerken İngilizlere saldırmayı sürdürdü; sonraki başbakan Yitzhak Şamir’in örgütüydü.",
        "The smallest and harshest underground group, split from the Irgun. It kept attacking the British during the war; it was the organisation of future prime minister Yitzhak Shamir.",
        [["Haziran–Ağustos 1940", "Avraham “Yair” Stern, İrgun’un İngilizlerle savaş içi iş birliğine karşı çıkarak ayrıldı ve yeni örgütü kurdu."],
         ["1940’lar", "Suikastlar, banka soygunları ve bombalamalar düzenledi; ana akım Siyonistler bile kınadı."],
         ["Şubat 1942", "Stern, İngiliz polisi tarafından öldürüldü; örgütün başına Yitzhak Şamir’in de içinde olduğu üçlü geçti."],
         ["Nisan 1948", "İrgun’la birlikte Deyr Yasin katliamını gerçekleştirdi."],
         ["Mayıs 1948", "Dağıtıldı."]],
        [["June–August 1940", "Avraham “Yair” Stern left the Irgun in protest at its wartime cooperation with the British and founded the new group."],
         ["1940s", "Carried out assassinations, bank robberies and bombings; even mainstream Zionists condemned it."],
         ["February 1942", "Stern was killed by British police; a triumvirate including Yitzhak Shamir took over."],
         ["April 1948", "Carried out the Deir Yassin massacre together with the Irgun."],
         ["May 1948", "Disbanded."]],
        [{"ad": "Princeton, yeraltı yayınları sözlüğü", "url": "https://dpul.princeton.edu/underground-ephemera/feature/glossary-of-terms"},
         {"ad": "SAGE, Encyclopedia of Terrorism", "url": "https://sk.sagepub.com/ency/edvol/embed/terrorism/chpt/stern-gang"}])

kurulus("isyan", "1941-05-15", "Palmah", "Palmach", "1941–1948",
        "Hagana’nın tam zamanlı vurucu gücü. İngilizlerin yardımıyla kuruldu; 1948’de üç tugayla savaştı, İsrail ordusunun komuta kadrosunu yetiştirdi.",
        "The Haganah’s full-time strike force. Founded with British help, it fought in 1948 with three brigades and trained the Israeli army’s command cadre.",
        [["Mayıs 1941", "Almanların Filistin’e girme korkusuyla Hagana ve Yahudi Ajansı tarafından kuruldu; adı “vurucu bölükler”in kısaltması."],
         ["1941–1942", "İngiliz askerî karargâhıyla yapılan gizli anlaşma çerçevesinde eğitildi."],
         ["1945–1946", "İngilizlere karşı ortak direniş eylemlerine katıldı."],
         ["1948", "Üç tugaya ulaştı; Yigal Allon, Yitzhak Rabin ve Moşe Dayan gibi komutanlar buradan çıktı."],
         ["Sonbahar 1948", "İsrail ordusuna katılarak ayrı bir yapı olmaktan çıktı."]],
        [["May 1941", "Founded by the Haganah and the Jewish Agency for fear of a German invasion of Palestine; the name abbreviates “strike companies”."],
         ["1941–1942", "Trained under a secret agreement with British military headquarters."],
         ["1945–1946", "Took part in joint resistance operations against the British."],
         ["1948", "Grew to three brigades; commanders such as Yigal Allon, Yitzhak Rabin and Moshe Dayan came out of it."],
         ["Autumn 1948", "Absorbed into the Israeli army and ceased to exist as a separate structure."]],
        [{"ad": "Jewish Virtual Library", "url": "https://jewishvirtuallibrary.org/jsource/History/Palmach.html%20"},
         {"ad": "Encyclopedia.com", "url": "https://encyclopedia.com/humanities/encyclopedias-almanacs-transcripts-and-maps/palmah"},
         {"ad": "JTA arşivi", "url": "https://www.jta.org/archive/secret-agreement-between-british-military-and-jewish-agency-revealed-in-palestine"}])

YOL.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
print("tamam")
