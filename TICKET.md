# Destek talebi PLK-412 · Pelikan Endüstri

- **Açan:** Selin Arıkan, Satış Müdürü, Pelikan Endüstri
- **Tarih:** 28 Ekim 2026 Çarşamba, 09:12
- **Atanan:** NextReach saha mühendisliği (Ece Yalçın üzerinden)
- **Öncelik:** Yüksek

Merhaba,

Pazartesiden beri bazı talepler CRM'de iki kez görünüyor, bazıları hiç gelmiyor, acil işaretleri de saçma.

Biraz açayım:

- Pazartesi sabah Deniz'in kampanya e-postası çıktı, 10:00–11:00 arası çok talep geldi. Yönetici ekranında olup Hasat'ta hiç olmayan talepler var. Hangileri olduğunu bilmiyoruz; ekip Hasat'tan çalışıyor, orada görmediği müşteriyi aramıyor.
- Bazı müşteriler Hasat'ta iki kez açılmış, iki temsilci aynı kişiyi aramış. Bir de aynı kişi yönetici ekranında iki ayrı talep olarak duruyordu; birinde e-postası büyük harfle yazılmıştı.
- Acil işaretleri: Cuma akşamı 18:30'da gelen acil bir talep ekranda «yanıt süresi 20:30» diye duruyordu, 20:31'de «süresi geçti» oldu. Mesai 18:00'de bitiyor! Pazartesi sabah ekip açtığında Cuma'dan kalan acil taleplerin hepsi kırmızıydı.
- Almanya'daki bayimiz Pazartesi akşamüstü (onların saatiyle 17:00 civarı) yazmış, bot ona «mesai saatlerimiz içindeyiz, kısa sürede size dönüyoruz» demiş. Ertesi gün öğlene kadar kimse dönmemiş, haklı olarak kızdı.

Bu hafta içinde çözülmesini rica ediyorum. Yıllardır istediğimiz birkaç şeyi de ayrıca yazdım (`TALEPLER.md`).

Selin Arıkan

---

**Ek not, Murat Kaya (Pelikan BT), 28 Ekim 10:05**

Sunucudan Pazartesi sabahın log'unu aldım, `logs/ornek.log` dosyasında. Bana veritabanı kilitlenmiş gibi göründü (`SQLITE_BUSY`); saat başı çalışan yedekleme betiğimiz veritabanını birkaç saniye tutuyor olabilir. Sunucunun saati UTC'dir. Hasat API anahtarını ERP aktarımımız da kullanıyor; o da her sabah 10:00'da çalışır. Sunucuya erişim gerekirse benden isteyin.
