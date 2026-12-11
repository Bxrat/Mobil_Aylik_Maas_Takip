# Harçlık Takip

Aylık harçlığını ya da bütçeni takip etmek için yaptığım basit bir Android uygulaması. Ay başında elindeki parayı giriyorsun, uygulama harcamalarına göre ne kadar paran kaldığını ve günde ne kadar harcayabileceğini hesaplıyor.

Hesap, reklam ya da internet bağlantısı gerektirmiyor. Tüm veriler sadece telefonunda tutulur.

<p>
  <img src="reddit-ekran-goruntuleri/01-ana-ekran-ust.png" width="230" alt="Ana ekran">
  <img src="reddit-ekran-goruntuleri/04-gecmis-islemler.png" width="230" alt="Geçmiş işlemler">
  <img src="reddit-ekran-goruntuleri/05-sabit-harcamalar.png" width="230" alt="Sabit harcamalar">
</p>

## Özellikler

- Ana ekranda kalan para, bu ayın borcu, toplam birikim ve günlük limit özeti
- Bugün ne kadar harcadığını ve günlük limitinden ne kadar kaldığını görme
- Harcama, para ekleme ve yatırım işlemlerini kaydetme
- Türk lirası (TL) ve ABD doları (USD) desteği: USD tutarları güncel kurla TL'ye çevrilir, internet yoksa en son kaydedilen kur kullanılır
- İşlem geçmişini görüntüleme, kayıtları düzenleme veya silme
- Aylık sabit harcamaları (kira, abonelik vb.) ekleme, düzenleme, silme ve "ödendi" olarak işaretleme
- Ödendi olarak işaretlenen sabit giderler ana paradan düşer, günlük limitini etkilemez
- Önceki aydan kalan borçları ekleme ve toplam borcu ana ekranda görme
- Ay başında girmeyi unuttuysan, ayın ortasında o anki paranı girip oradan devam edebilme
- Aylık başlangıç bakiyesi, birikim tutarı ve dönemin başlangıç gününü (ör. maaş günü) ayarlama
- Telefonda yüklüyse Midas, Ziraat ve Yapı Kredi uygulamalarına kısayollar
- Koyu temalı, mobil kullanıma uygun arayüz

## Kurulum

### Hazır APK ile

Releases sayfasındaki APK dosyasını indirip telefona kur. Bilinmeyen kaynaklardan yüklemeye izin vermen gerekebilir.

### Kaynak koddan derleme

Gerekenler: Node.js, JDK 17 ve Android SDK. Android Studio ile birlikte kurulan SDK yeterli.

```bash
npm install
npx cap sync android
cd android
./gradlew assembleDebug
```

APK şu konuma çıkar: `android/app/build/outputs/apk/debug/app-debug.apk`

İstersen `npx cap open android` komutuyla projeyi Android Studio'da açıp oradan da çalıştırabilirsin.

## Uyumluluk

- Android 5.1 ve üstü. Android 7 ve üstü önerilir.
- Telefonda güncel bir Android System WebView / Chrome olmalı.
- Sadece Android için. iOS sürümü yok.

## Teknik

- Arayüz düz HTML, CSS ve JavaScript ile yazıldı (`www/` klasörü).
- Android uygulaması [Capacitor](https://capacitorjs.com/) 6 ile paketlendi.
- Veriler `@capacitor/preferences` ile cihazda saklanıyor.
- Döviz kuru, API anahtarı gerektirmeyen [Frankfurter](https://frankfurter.dev/) servisinden alınıyor. Uygulamanın internete bağlandığı tek yer burası.

## Gizlilik

Uygulama hiçbir veri toplamaz ve hiçbir yere göndermez. İnternete sadece USD/TRY kurunu almak için bağlanır.
