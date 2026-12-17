# Öğrenci Mutfağı

Türkiye’de yurtta veya evde yemek hazırlayan üniversite öğrencileri için bütçeye ve ekipmana göre haftalık menü, toplu pişirme planı ve alışveriş listesi. Uygulama statik çalışır. Plan üretmek için hesabın, sunucun veya LLM anahtarın gerekmez.

## Kullanım

1. Haftalık TL bütçesini, 3–7 günlük plan süresini, öğünleri, kişi sayısını ve ekipmanını seç. Buzdolabın yoksa seçimini kaldır. İstersen beslenme ve alerjen filtrelerini aç.
2. **Planı oluştur** ile menüyü gör. **Başka plan** tohum değerini değiştirerek yeni bir seçim dener. Tarif ayrıntılarında ölçüler, adımlar ve temel denge etiketleri vardır.
3. Toplu pişirme notlarına ve listedeki satın alma günlerine bak. **Daha ucuz yap** bölümünde porsiyon malzeme payını ve paket sepetini ayrı ayrı karşılaştır. Sepet ucuzluyorsa öneriyi uygulayıp menüyü ve listeyi güncelleyebilirsin.
4. Alışveriş listesini işaretle, Markdown olarak kopyala, TXT/CSV indir veya yazdır. İşaretler tarayıcıda saklanır.
   **Planı paylaş** ev arkadaşına aynı menüyü açan bir bağlantı verir (telefonda paylaşım menüsü, masaüstünde panoya kopyalama). Bağlantı yalnızca plan ayarlarını, seçimi ve uygulanan değişiklikleri taşır; paket fiyatları ve alışveriş işaretleri her tarayıcıda ayrı kalır.
5. **Fiyatlar** bölümünde paket fiyatını düzenle. Toplu düzenleme için fiyat CSV’sini indir, `Paket fiyatı TL` sütununu değiştirip yeniden içe aktar. Örneğin `42,50` kabul edilir. Düzenleme planı yeni fiyatlarla yeniden hesaplar. **Örnek fiyatlara dön** özel fiyatları kaldırır.
   **Aylık bütçeme ekle** planın kişi başı maliyetini 30 güne ölçekleyip [Kampüs Cebim](https://oguzhankaygin.github.io/kampus-cebim/)’de “Gıda” gideri olarak ekler; oradaki diğer kalemler korunur, aynı kalem varsa tutarı güncellenir. Bağlantıya yalnızca tutar girer. Paket artığı dahil olduğundan tutar üst sınırdır; önce kendi market fiyatlarını girmen tahmini gerçekçi yapar.
6. İstersen **Claude’da aç** ile planı uyarlama istemini aktar. Uzun istemler kopyalanır ve Claude’a elle yapıştırılır. Panoya erişim engellenirse metni seçilebilir alandan kopyala. Claude’un JSON önerisini arayüzdeki alana yapıştırarak okuyabilirsin.

## Hesaplama ve sınırlamalar

- **Örnek fiyatlar (2026-12-10)** yalnızca hesaplama yapmak için üretilmiştir. Gerçek market fiyatı, fiyat araştırması veya güncel fiyat tahmini değildir. Fiyat, veri setindeki paket miktarı başınadır. Su ve enerji maliyeti dahil değildir.
- Planlayıcı paket alımını, eldeki stoku ve paket artığını hesaba katar. Birden fazla açgözlü başlangıç ve yerel iyileştirme kullanır. Bütçe yetmezse aramada bulduğu en düşük maliyetli planın açığını gösterir. Küresel optimum garantisi yoktur. Aşırı dar filtreler bazı öğünleri boş bırakabilir.
- Alışveriş takvimi, paketi ilk gereken gün alacağını varsayar. Raf ömrü paketin açıldığı gün dahil sayılır. Soğutma gerektiğinde buzdolabına ve ambalaj talimatlarına uy. Paketlerden kalan oranı her paketi kendi miktarına bölerek hesaplanır ve süresi dolduğu için kullanılamayan artığı da içerir.
- Protein kaynağı ve sebze/meyve göstergeleri genel tarif etiketleridir. Alerjenler için ürün etiketlerini kendin kontrol et.
- Ayarlar, fiyatlar ve liste işaretleri `localStorage` içinde kalır. **Verilerimi sil** bunları kaldırır. PWA ilk başarılı yüklemeden sonra çevrimdışı açılabilir. Claude bağlantısı harici hizmete gider ve kullandığında istemi o hizmetle paylaşır. Yapıştırılan Claude önerisi planı değiştirmez.

## Gerekli bilgiler

- Yerelde `python3 -m http.server 8000 --directory docs` komutuyla aç ve `http://localhost:8000` adresine git.
- GitHub Pages kaynağı olarak yayımlanacak dalı ve `/docs` klasörünü seç. PWA çevrimdışı kullanımı HTTPS veya localhost ister.
- JSON modülleri için güncel tarayıcı, testler için Node.js 22 veya üstü kullan. Kurulum veya derleme gerekmez. Testleri `npm test` ile çalıştır.
- Katalog `docs/data/`, DOM’dan bağımsız modüller `docs/lib/` altındadır. Yayın dosyaları değiştiğinde `docs/sw.js` önbellek sürümünü ve dosya listesini güncelle.
- Lisans MIT. Telif hakkı Orkestra katkıcıları.
