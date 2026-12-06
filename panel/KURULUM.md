# Yazı işleri paneli: kurulum

Panel `panel.alborotonews.com` adresinde çalışır. Claude aboneliğinden bağımsızdır: yalnız Cloudflare ve GitHub'ın
ücretsiz katmanlarını kullanır. Kurulum bir kez yapılır, yaklaşık 30 dakika sürer.

## Nasıl korunuyor

Panelin kodu açık; güvenlik kodun gizliliğine değil, aşağıdaki kapılara ve gizli anahtarlara dayanır.

1. **Hesapla giriş:** Kişi Google ya da GitHub hesabıyla girer; panel yalnız sağlayıcının onayladığı e-posta adresini kabul eder.
2. **Kişi listesi:** Giriş yapan hesap panelde kayıtlı değilse içeri giremez. E-posta adresleri hiçbir yerde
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

### 3. Giriş yolları (en az birini kur; ikisi de ücretsiz, kart istemez)

**GitHub ile giriş (5 dakika):** github.com/settings/developers → **OAuth Apps** → New OAuth App.

- Application name: `Alboroto panel`
- Homepage URL: `https://panel.alborotonews.com`
- Authorization callback URL: `https://panel.alborotonews.com/giris/github/donus`

Kaydet. Çıkan **Client ID**'yi not et, sonra "Generate a new client secret" ile **Client secret** üret ve onu da not et.

**Google ile giriş (10 dakika):** console.cloud.google.com → yeni proje (`alboroto-panel`).

1. "APIs & Services" → **OAuth consent screen**: User type **External**, uygulama adı `Alboroto panel`, destek e-postası
   olarak kendi adresin. Kapsam olarak yalnız `email` ve `openid` seç. Kaydet ve "Publish app" de.
2. "Credentials" → Create credentials → **OAuth client ID**:
   - Tür: Web application
   - Authorized redirect URI: `https://panel.alborotonews.com/giris/google/donus`
3. Çıkan **Client ID** ve **Client secret**'ı not et.

Dış yazarların çoğunun bir Google hesabı olduğu için Google girişini kurmanı öneririm.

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
| `PANEL_GITHUB_CLIENT_ID` ve `PANEL_GITHUB_CLIENT_SECRET` | GitHub OAuth uygulamasının değerleri |
| `PANEL_GOOGLE_CLIENT_ID` ve `PANEL_GOOGLE_CLIENT_SECRET` | Google OAuth değerleri |
| `PANEL_GIZLI` | en az 32 karakterlik rastgele dizi (bir parola yöneticisiyle üret, kimseyle paylaşma) |
| `PANEL_YONETICI_EPOSTA` | kendi e-posta adresin (ilk girişte yönetici olarak tanınırsın) |

`PANEL_GIZLI` değişirse herkesin iki aşamalı doğrulaması ve kişi listesi geçersiz olur. Değiştirme, kaybetme.

### 6. Dağıt

Actions → **Yazı işleri paneli** → Run workflow. Bitince `panel.alborotonews.com` adresini aç:

1. "Google ile gir" ya da "GitHub ile gir" de; `PANEL_YONETICI_EPOSTA`'ya yazdığın adresin hesabını seç.
2. "Kurulumu başlat" de, anahtarı doğrulama uygulamana ekle, 6 haneli kodu yaz.
3. Kişiler sekmesinden ekibi ekle: e-posta, rumuz, rol. Eklenen kişi o e-postanın bağlı olduğu Google ya da GitHub
   hesabıyla girer.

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
