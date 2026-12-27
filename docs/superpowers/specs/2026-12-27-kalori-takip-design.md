# Kalori takip uygulaması: tasarım

Tarih: 27 Aralık 2026. Durum: onay bekliyor.

"(benim kararım)" ile işaretli maddeleri sen söylemedin, ben seçtim. İstediğini değiştirebilirsin.

## Amaç

Kendi iPhone'unda kullanacağın, zayıflamana yardım eden bir uygulama. Yediklerini fotoğrafla ya da yazarak girersin. Uygulama kaloriyi tahmin eder, günlük ve haftalık kalori açığını takip eder.

## Hedefler

- Profil bilgilerinden günlük ve haftalık kalori hedefi çıkarmak
- Yazıyla ve fotoğrafla yemek eklemek
- Günlük ve haftalık takip, kalori açığı, kilo grafiği
- Tamamen ücretsiz olmak

## Kapsam dışı (ilk sürüm)

- Apple Sağlık ve adım sayısı
- Bildirim ve hatırlatmalar
- Egzersiz girişi (benim kararım: hareket düzeyi hedefin içinde zaten hesaba katılıyor)
- Birden fazla kullanıcı, giriş ekranı, internette veri saklama
- App Store

## Bunlar olursa başarısız sayarız

- Bir öğünü eklemek uzun sürerse
- Yapay zekâ tahmini, sen görüp onaylamadan kaydedilirse
- Yapay zekâ çalışmadığında yemek eklenemezse
- Uygulama sağlıksız bir hedef önerirse

## Kısıtlar

- Geliştirme Windows'ta yapılacak, Mac yok
- Para harcanmayacak
- Gemini ücretsiz kotası sınırlıdır ve koşulları değişebilir. Gönderilen yazı ve fotoğraflar Google ürünlerini geliştirmek için kullanılabilir

## Yaklaşımlar

| Yol | Artısı | Eksisi |
|---|---|---|
| **1. Her şey telefonda (seçilen)** | Sunucu ve bakım yok | Yedek alınmazsa veri kaybolabilir |
| 2. Aracı sunucu | Anahtar telefonda durmaz | Ek hesap ve parça, sunucuyu korumak gerekir |
| 3. Sunucu ve veritabanı | Cihazlar arası erişim | En çok iş ve bakım |

1\. yol seçildi, çünkü uygulamayı yalnız sen kullanacaksın.

## Ekranlar (benim kararım)

Arayüz Türkçe. Altta dört sekme:

1. **Bugün:** kalan kalori, yenen kalori ve protein, öğün listesi, büyük "Ekle" düğmesi. Geçmiş günlere geçilip kayıt düzeltilebilir.
2. **Hafta:** pazartesiden pazara gün gün çubuk grafik, haftalık hedef, oluşan açık.
3. **Kilo:** tartı girişi, grafik, hedef kiloya kalan.
4. **Ayarlar:** profil, Gemini anahtarı, yedek indir ve geri yükle.

İlk açılışta profil sorulur. Anahtar sonra da girilebilir.

## Yemek ekleme

Dört yol vardır:

- **Yazı:** "2 yumurta, 1 dilim ekmek"
- **Fotoğraf:** kameradan ya da galeriden, istenirse kısa not ile ("tabak küçük, yağlı")
- **Elle:** ad ve kalori, internet gerekmez
- **Son yenenler:** önceki bir yemeği tek dokunuşla tekrar eklemek (benim kararım)

Yazı ve fotoğrafta Gemini her yiyecek için ad, porsiyon (gram), kalori ve protein döndürür. Sonuç düzenlenebilir bir listede gösterilir. Gram değişince kalori ve protein orantılı güncellenir. "Kaydet"e basmadan hiçbir şey kaydedilmez. Sonuçlar "tahmin" olarak belirtilir. Fotoğraf küçültülüp gönderilir ve saklanmaz (benim kararım).

## Hesaplar (benim kararım)

Profil: cinsiyet, yaş (18 ve üstü), boy, kilo, hedef kilo, hareket düzeyi, haftalık kayıp hızı.

- **Bazal metabolizma (Mifflin-St Jeor):** `10×kilo + 6,25×boy − 5×yaş`, erkekte `+5`, kadında `−161`
- **Günlük harcama:** bazal × hareket katsayısı (az 1,2, hafif 1,375, orta 1,55, çok 1,725)
- **Günlük açık:** seçilen hız × 7700 ÷ 7. Seçenekler haftada 0,25, 0,5 ve 0,75 kg (yaklaşık 275, 550, 825 kcal)
- **Günlük hedef:** harcama − açık
- **Güvenlik sınırı:** hedef kadında 1200, erkekte 1500 kcal altına inmez. Sınıra takılırsa uygulama bunu söyler ve gerçekçi hızı gösterir
- **Hedef kilo:** vücut kitle indeksi 18,5 altına düşüren hedef kabul edilmez
- **Haftalık hedef:** 7 × günlük hedef
- **Açık:** günlük harcama − yenen. Hiç kayıt girilmemiş günler toplama katılmaz ve "veri yok" diye gösterilir
- **Kullanılan kilo:** son tartı. Gün sınırı telefonun yerel saatine göredir
- **Güncelleme:** kilo değişince hedef yeniden hesaplanır. Geçmiş günler eski hedefiyle kalır
- **Düzeltme önerisi:** en az 3 haftalık tartı ve düzenli kayıt olunca, uygulama gerçek kilo değişimine göre günlük harcamayı yeniden tahmin eder. Sen onaylarsan uygulanır

Uygulama tıbbi tavsiye vermediğini ilk açılışta belirtir.

## Teknik yapı (benim kararım)

- Vite, TypeScript ve Preact ile ana ekrana eklenebilen web uygulaması
- Kayıtlar telefonda IndexedDB'de
- Ücretsiz statik barındırma: GitHub Pages (ücretsiz hesapta kod herkese açık olur; kayıtların ve anahtarın kodda yer almaz)
- Yedek tek bir JSON dosyasıdır. Geri yükleme mevcut verinin yerine geçer ve önce onay ister
- İnternet yokken uygulama açılır, elle giriş ve takip çalışır
- Gemini anahtarını sen oluşturup Ayarlar'a kendin girersin. Kodda ve yedek dosyasında bulunmaz
- Model, yapım sırasında resmi belgelerden kontrol edilen, ücretsiz kotalı ve görsel kabul eden bir model olur
- Parçalar ayrı tutulur: hesaplamalar, veri saklama, Gemini bağlantısı, ekranlar

iPhone'da ana ekrandaki uygulamanın verisi Safari'den ayrıdır. Bu yüzden önce ana ekrana eklenir, profil ve anahtar oradan girilir.

## Hata durumları

- **Kota doldu, anahtar yanlış ya da internet yok:** nedeni söylenir, yazdığın metin silinmez, elle giriş önerilir
- **Fotoğrafta yemek tanınmadı:** yazarak tarif etmen istenir
- **Yapay zekâ bozuk yanıt verdi:** kayıt yapılmaz, tekrar denenebilir
- **Yedek uzun süre alınmadı:** Ayarlar'da hatırlatma görünür
- **Bozuk yedek dosyası:** reddedilir, mevcut veriye dokunulmaz

## Doğrulama

- Hesaplar ve yedekleme için otomatik testler
- Yapay zekâ bağlantısı için sahte yanıtlarla testler
- Kamera, ana ekrana ekleme ve internetsiz açılış iPhone'da elle denenir

## Senden gerekecekler (yapım sırasında)

- Ücretsiz bir Gemini API anahtarı
- Yayınlamak için bir GitHub hesabı

## Ek (27 Aralık 2026, onaylandı): öğün bölümleri

- Bugün ekranında Kahvaltı, Öğle Yemeği, Akşam Yemeği, Atıştırmalık; her birinde ara toplam ve "+" düğmesi
- Ekleme yolları: Sık yenenler (o öğünde kendi en çok yediklerin, altında hazır liste; çoklu seçim), Fotoğraf, Yazarak, Elle
- "Son yenenler" kaldırıldı. Eski kayıtlar "Diğer" altında görünür, düzenlerken öğün seçilebilir
- iPhone'da tarayıcıdan açılınca "Ana Ekrana Ekle" uyarısı

## Ek 2 (27 Aralık 2026, onaylandı): alınan kalori, öneri, su

- Bugün ekranında kalan ve alınan kalori yan yana
- Yalnız bugün için, sıradaki öğüne kalan kaloriye sığan en fazla 3 öneri (hazır liste ve geçmiş öğünler, internetsiz); isteğe bağlı Gemini önerisi. Kalori kalmadıysa yemek önerilmez
- Su: hedef 35 ml/kg (en çok 3,5 L), Ayarlar'dan değiştirilebilir (0,5-5 L); gün gün saklanır ve yedeğe girer
