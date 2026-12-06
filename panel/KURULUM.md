# Yazı işleri paneli: kurulum

Panel `panel.alborotonews.com` adresinde çalışır. Claude aboneliğinden bağımsızdır: yalnız Cloudflare ve GitHub'ın
ücretsiz katmanlarını kullanır. Kurulum bir kez yapılır, yaklaşık 30 dakika sürer.

## Nasıl korunuyor

Panelin kodu açık; güvenlik kodun gizliliğine değil, aşağıdaki kapılara ve gizli anahtarlara dayanır.

1. **Cloudflare Access:** Adres izin listesinde değilse sayfa hiç açılmaz. Girişte e-postaya tek kullanımlık kod gelir.
2. **Kişi listesi:** Access'i geçen biri panelde kayıtlı değilse yine giremez. E-posta adresleri hiçbir yerde
   saklanmaz; yalnız geri çevrilemeyen bir özeti tutulur.
3. **İki aşamalı doğrulama:** Her kişi telefonundaki doğrulama uygulamasıyla (Google Authenticator, Aegis vb.)
   6 haneli kod girer. 15 dakikada 6 hatalı kod girilirse hesap kilitlenir. Oturum 12 saat sürer.
4. **Roller:**
   - Yazar: yalnız kendi taslakları.
   - Editör: yayın, fotoğraf onayı, karşılaştırma ve dosyalar.
   - Yönetici: bunlara ek olarak kişileri yönetir.
5. **Ayrı ve gizli veri deposu:** Taslaklar, kişi listesi ve kayıt herkese açık site deposunda değil, gizli
   `alboroto-panel` deposunda durur. Panelin anahtarı site koduna yazamaz.
6. **Diğer önlemler:**
   - Yayından kaldırma ve silme iki adımlı onay ister.
   - Her işlem rumuzla kayda geçer.
   - Panel başka sitelere gömülemez.
   - Yazılara HTML ya da betik eklenemez.

## Adımlar

### 1. Gizli veri deposu

GitHub'da **New repository** ile yeni bir depo aç:

- Ad: `alboroto-panel`
- Görünürlük: **Private**
- "Add a README" kutusunu işaretle.

### 2. GitHub anahtarları

GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate new token.

**a) Panel anahtarı (`PANEL_GH_TOKEN`)**

- Repository access: yalnız `bashara-ajans` ve `alboroto-panel`.
- İzinler:
  - Contents: Read and write
  - Actions: Read and write
  - Metadata: Read

**b) Okuma anahtarı (`PANEL_OKU_TOKEN`)**

- Repository access: yalnız `alboroto-panel`.
- İzinler:
  - Contents: Read
  - Metadata: Read

Site deposunun (`bashara-ajans`) ana dalını korumak için Settings → Rules → **New branch ruleset**:

- Hedef: `main`
- "Restrict updates" açık.
- Bypass listesine kendi hesabını ekle.

Böylece panel anahtarı sızsa bile site koduna yazamaz.

### 3. Cloudflare Access

Cloudflare panelinde: Zero Trust → Access → Applications → **Add an application** → Self-hosted.

- Application domain: `panel.alborotonews.com`
- Policy: Action **Allow**, Include → **Emails** → panele girecek herkesin adresi. Gmail, Outlook gibi herhangi bir
  alan olabilir.
- Login methods: **One-time PIN**. İstersen GitHub ya da Google girişini de ekleyebilirsin.

Uygulamayı kaydettikten sonra iki değeri not et:

- **AUD etiketi** (Overview sayfasında)
- **Takım alan adı** (`xxx.cloudflareaccess.com`)

Yeni bir kişiyi panele eklediğinde adresini buradaki listeye de eklemeyi unutma.

### 4. Cloudflare API anahtarı

My Profile → API Tokens → Create token → "Edit Cloudflare Workers" şablonu. Hesap kimliğini (Account ID) de al.

### 5. Site deposuna gizliler

`bashara-ajans` → Settings → Secrets and variables → Actions → New repository secret:

| Ad | Değer |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | 4. adımdaki anahtar |
| `CLOUDFLARE_ACCOUNT_ID` | hesap kimliği |
| `PANEL_GH_TOKEN` | 2a'daki anahtar |
| `PANEL_OKU_TOKEN` | 2b'deki anahtar |
| `PANEL_ACCESS_TEAM` | `xxx.cloudflareaccess.com` |
| `PANEL_ACCESS_AUD` | AUD etiketi |
| `PANEL_GIZLI` | en az 32 karakterlik rastgele dizi (bir parola yöneticisiyle üret, kimseyle paylaşma) |
| `PANEL_YONETICI_EPOSTA` | kendi e-posta adresin (ilk girişte yönetici olarak tanınırsın) |

`PANEL_GIZLI` değişirse herkesin iki aşamalı doğrulaması ve kişi listesi geçersiz olur. Değiştirme, kaybetme.

### 6. Dağıt

Actions → **Yazı işleri paneli** → Run workflow. Bitince `panel.alborotonews.com` adresini aç:

1. E-postana gelen kodu gir (Access).
2. "Kurulumu başlat" de, anahtarı doğrulama uygulamana ekle, 6 haneli kodu yaz.
3. Kişiler sekmesinden ekibi ekle: e-posta, rumuz, rol.

### İsteğe bağlı: Telegram bildirimi

Her girişte Telegram'a haber gelmesi için Cloudflare → Workers → `alboroto-panel` → Settings → Variables bölümüne iki
gizli değişken ekle:

- `TG_TOKEN`: bot anahtarı
- `TG_SOHBET`: sohbet kimliği

### İsteğe bağlı: hız sınırı

Cloudflare → Security → WAF → Rate limiting rules: `panel.alborotonews.com` için dakikada 120 istek sınırı.

## Yayın akışı

- **Yazılar:** Yazar taslak yazar ve incelemeye gönderir. Editör ya yayına alır ya da notla geri gönderir. Yayına
  alınan yazı 2-3 dakika içinde `alborotonews.com/yazi/<adres>.html` adresinde çıkar; liste `yazilar.html` sayfasındadır.
- **Haber karşılaştırmaları:** Editör iki ile dört başlık seçip süre verir. Bu süre boyunca karşılaştırma ana sayfa
  manşetinde durur, süre dolunca otomatik Al Jazeera ve Jerusalem Post çiftine dönülür. Yanlış eşleşen otomatik çift
  reddedilebilir.
- **Fotoğraf onayı:** Yüzleri bulanıklaştırılmış çocuk ve yas fotoğrafları onaylanmadan sitede görünmez.
- **Süren dosyalar:** Değişiklikler bir sonraki toplama turunda (en geç 3 saat) uygulanır.
