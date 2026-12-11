"""Konu filtresi: yalnızca bu kelimelerden birini içeren haberler Türkçe özetlenir.
Diğer haberler sitede orijinal başlıklarıyla listelenir. Kelime eklemek için ilgili dile yazman yeterli.
Hepsi küçük harfle yazılır; eşleşme başlık ve giriş metninde aranır."""

KELIMELER = {
    "tr": ["filistin", "gazze", "batı şeria", "kudüs", "israil", "hamas", "hizbullah", "lübnan", "suriye", "yemen",
           "husi", "ensarullah", "işgal", "soykırım", "ateşkes", "mülteci", "göç", "cenin", "nablus",
           "el-aksa", "mescid-i aksa", "netanyahu", "siyonist", "direniş", "iran", "irak", "ürdün", "mısırlı", "kahire", "sina yarımadası",
           "cezayir", "fas", "tunus", "libya", "ceuta", "melilla", "batı sahra", "kızıldeniz", "golan"],
    "en": ["palestin", "gaza", "west bank", "jerusalem", "israel", "hamas", "hezbollah", "leban", "knesset", "eisenkot", "sanaa", "syria", "yemen",
           "houthi", "ansarallah", "occupation", "genocide", "ceasefire", "refugee", "migrant", "rafah", "jenin",
           "nablus", "al-aqsa", "netanyahu", "zionis", "resistance", "iran", "iraq", "jordan", "egypt", "sinai",
           "algeria", "morocco", "tunisia", "libya", "ceuta", "melilla", "western sahara", "red sea", "golan",
           "unrwa", "idf", "settler"],
    "fr": ["palestin", "gaza", "cisjordanie", "jérusalem", "israël", "israel", "hamas", "hezbollah", "liban", "syrie",
           "yémen", "houthi", "occupation", "génocide", "cessez-le-feu", "réfugié", "migrant", "al-aqsa", "netanyahou",
           "sioniste", "résistance", "iran", "irak", "jordanie", "égypte", "algérie", "maroc", "tunisie", "libye",
           "ceuta", "melilla", "sahara occidental", "mer rouge", "colon"],
    "es": ["palestin", "gaza", "cisjordania", "jerusalén", "israel", "hamás", "hamas", "hezbolá", "líbano", "siria",
           "yemen", "hutí", "ocupación", "genocidio", "alto el fuego", "refugiado", "migrante", "netanyahu",
           "sionista", "irán", "irak", "jordania", "egipto", "argelia", "marruecos", "túnez", "libia", "ceuta",
           "melilla", "sáhara", "colono", "flotilla"],
    "ca": ["palestin", "gaza", "cisjordània", "jerusalem", "israel", "hamas", "líban", "síria", "ocupació",
           "genocidi", "alto el foc", "refugiat", "migrant", "marroc", "algèria", "ceuta", "melilla", "colon"],
    "it": ["palestin", "gaza", "cisgiordania", "gerusalemme", "israele", "hamas", "hezbollah", "libano", "siria",
           "yemen", "houthi", "occupazione", "genocidio", "cessate il fuoco", "rifugiat", "migranti", "netanyahu",
           "sionist", "iran", "iraq", "giordania", "egitto", "algeria", "marocco", "tunisia", "libia", "flotilla",
           "coloni"],
    "de": ["palästin", "gaza", "westjordanland", "jerusalem", "israel", "hamas", "hisbollah", "libanon", "syrien",
           "jemen", "huthi", "besatzung", "völkermord", "genozid", "waffenruhe", "flüchtling", "migrant", "netanjahu",
           "zionis", "iran", "irak", "jordanien", "ägypten", "algerien", "marokko", "tunesien", "libyen", "siedler"],
    "ru": ["палестин", "сектор газ", "секторе газ", "сектору газ", "сектора газ", "израил", "хамас", "хезболл", "ливан", "сири", "йемен", "хусит",
           "иран", "ирак", "иордани", "египт", "египет", "нетаньяху", "западн берег", "западном берегу", "иерусалим",
           "кнессет", "айзенкот", "сионист", "оккупац", "геноцид", "перемири", "беженц"],
    "id": ["palestina", "gaza", "israel", "hamas", "hizbullah", "lebanon", "suriah", "yaman", "houthi", "iran", "irak",
           "yordania", "mesir", "tepi barat", "yerusalem", "al-aqsa", "netanyahu", "zionis", "genosida",
           "gencatan senjata", "pengungsi", "pendudukan"],
    "pt": ["palestin", "gaza", "cisjordânia", "jerusalém", "israel", "hamas", "hezbollah", "líbano", "síria", "iêmen",
           "houthi", "irã", "iraque", "jordânia", "egito", "netanyahu", "sionis", "genocídio", "cessar-fogo", "refugiad",
           "ocupação", "colono", "flotilha"],
    "ar": ["فلسطين", "الكنيست", "آيزنكوت", "أيزنكوت", "صنعاء", "غزة", "الضفة", "القدس", "إسرائيل", "الاحتلال", "حماس", "حزب الله", "لبنان", "سوريا", "سورية",
           "اليمن", "الحوثي", "أنصار الله", "إبادة", "وقف إطلاق النار", "لاجئ", "مهاجر", "оккупац", "геноцид", "перемири", "беженц", "genosida", "gencatan senjata", "pengungsi",
         "pendudukan", "genocídio", "cessar-fogo", "refugiad", "ocupação", "flotilha", "رفح", "جنين", "نابلس",
           "الأقصى", "نتنياهو", "صهيون", "المقاومة", "إيران", "العراق", "الأردن", "مصر", "سيناء", "الجزائر",
           "المغرب", "تونس", "ليبيا", "سبتة", "مليلية", "الصحراء الغربية", "البحر الأحمر", "الجولان", "مستوطن"],
    "he": ["עזה", "פלסטינ", "חמאס", "חיזבאללה", "לבנון", "סוריה", "תימן", "יהודה ושומרון", "ירושלים", "הפסקת אש",
           "איראן", "מתנחל"],
}

# Bu bölgelerdeki kaynakların bütün haberleri ilgili sayılır.
HER_ZAMAN_ILGILI_BOLGELER = {"Filistin"}


import re as _re

# Tek başına yetmeyen genel kelimeler: Ukrayna ateşkesi, bölge dışı göç ya da "Michael Jordan" gibi haberler
# bunlarla konuya giriyordu. Yalnız bunlar geçiyorsa haber en az iki farklı zayıf kelime taşımalı.
ZAYIF = {"işgal", "soykırım", "ateşkes", "mülteci", "göç", "direniş", "occupation", "genocide", "ceasefire", "refugee",
         "migrant", "resistance", "jordan", "settler", "génocide", "cessez-le-feu", "réfugié", "résistance", "colon",
         "ocupación", "genocidio", "alto el fuego", "refugiado", "migrante", "colono", "ocupació", "genocidi",
         "alto el foc", "refugiat", "occupazione", "cessate il fuoco", "rifugiat", "migranti", "coloni", "besatzung",
         "völkermord", "genozid", "waffenruhe", "flüchtling", "siedler", "flotilla", "إبادة", "وقف إطلاق النار",
         "لاجئ", "مهاجر", "оккупац", "геноцид", "перемири", "беженц", "genosida", "gencatan senjata", "pengungsi",
         "pendudukan", "genocídio", "cessar-fogo", "refugiad", "ocupação", "flotilha", "المقاومة", "الاحتلال", "مستوطن", "הפסקת אש", "מתנחל"}
# Kelime başında aranır (Tirana'daki "iran", bırak'taki "irak" düşer); bunlar ayrıca kelime sonunda bitmeli
TAM = {"fas", "idf", "jordan", "colon", "irak", "iraq"}
# Spor ve eğlence bağlamı: tek bir güçlü kelime varsa ve çekirdek kelime yoksa konu dışı
SPOR = _re.compile(r"\b(nba|nfl|nhl|mlb|basketbol|basketball|football|futbol|soccer|premier league|la liga|serie a|"
                   r"bundesliga|transfer|quarterback|playoff|grand slam|formula 1|box office)\b")
CEKIRDEK = _re.compile(r"(?<!\w)(gaza|gazze|palestin|filistin|israel|israil|hamas|west bank|batı şeria)|غزة|فلسطين")
_DESEN = {}


def _desen(k, dil):
    if dil in ("ar", "he"):
        return _re.compile(_re.escape(k))
    son = r"(?:\b|'|’|lı|li|lu|lü|i\b)" if k in TAM else ""
    return _re.compile(r"(?<!\w)" + _re.escape(k) + son)


def ilgili_mi(metin: str, dil: str, bolge: str) -> bool:
    if bolge in HER_ZAMAN_ILGILI_BOLGELER:
        return True
    m = (metin or "").lower()
    if not m:
        return False
    gucluler, zayiflar = 0, set()
    for d in {dil, "en"}:
        for k in KELIMELER.get(d, []):
            if (k, d) not in _DESEN:
                _DESEN[(k, d)] = _desen(k, d)
            if _DESEN[(k, d)].search(m):
                if k in ZAYIF and d not in ("ar", "he"):   # Arapça/İbranice "الاحتلال", "מתנחל" bölgeye özgü
                    zayiflar.add(k)
                else:
                    gucluler += 1
    if gucluler:
        return not (gucluler == 1 and SPOR.search(m) and not CEKIRDEK.search(m))
    return len(zayiflar) >= 2
