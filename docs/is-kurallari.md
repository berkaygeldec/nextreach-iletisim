# İş kuralları (Pelikan Endüstri kurulumu)

Bu kurallar Pelikan'ın satış ekibiyle Eylül 2026'daki kurulum toplantısında yazıldı, Ece Yalçın (NextReach hesap yöneticisi) ve Selin Arıkan (Pelikan satış müdürü) onayladı. Kodla çelişirse kural geçerlidir.

## Talep kimdir

Bir talep, onu gönderen kişinin e-posta adresiyle tanınır. E-postalar karşılaştırılmadan önce küçük harfe çevrilir, baştaki ve sondaki boşluklar silinir; `Selin@Pelikan.example` ile ` selin@pelikan.example` aynı kişidir. Aynı e-postadan, var olan talep açıldıktan sonraki 24 saat içinde gelen yeni mesaj yeni talep açmaz; mesaj var olan talebe eklenir. 24 saat dolduktan sonra gelen mesaj yeni bir talep açar.

## Mesai

Pelikan'ın satış ekibi hafta içi (Pazartesi–Cuma) 09:00–18:00 arasında çalışır. Saatler İstanbul saatidir (Europe/Istanbul, UTC+3; Türkiye yaz saati uygulamaz). 09:00 mesaiye dahildir, 18:00 değildir. Resmî tatiller bu sürümde hesaba katılmaz. Mesai her zaman İstanbul saatiyle hesaplanır; yurt dışındaki bayiler ve ziyaretçiler de aynı mesai bilgisini görür.

## Yanıt süresi

Ziyaretçi talebini acil olarak işaretlediyse satış ekibi 2 iş saati içinde yanıt verir. Acil olmayan talepte süre 2 iş günüdür; bir iş günü 9 iş saati sayılır, yani 2 iş günü 18 iş saatidir.

Süre yalnız mesai içinde işler. Mesai bitince durur, bir sonraki iş gününün 09:00'unda kaldığı yerden devam eder. Mesai dışında gelen talebin süresi bir sonraki mesai başlangıcında başlar. Örnekler, İstanbul saatiyle:

- Salı 14:00'te gelen acil talep Salı 16:00'ya kadar yanıtlanır.
- Perşembe 17:00'de gelen acil talep Cuma 10:00'a kadar yanıtlanır.
- Cuma 19:00'da ya da Cumartesi gelen acil talep Pazartesi 11:00'e kadar yanıtlanır.
- Salı 08:30'da gelen acil talep Salı 11:00'e kadar yanıtlanır.

Yönetici ekranı talepleri yanıt süresi en yakın olandan başlayarak sıralar. Süresi geçmiş talep işaretlenir.

## Sohbet botunun kapanış mesajı

Talep alındıktan sonra bot bir kapanış mesajı gösterir. Mesai içindeysek ekibin kısa sürede döneceğini söyler. Mesai dışındaysak mesai dışında olduğumuzu ve ekibin hangi gün 09:00'da döneceğini söyler (ör. Cuma akşamı yazana «Pazartesi 09:00»).

## Açık rıza ve CRM

Ziyaretçi, bilgilerinin satış ekibiyle ve Hasat CRM ile paylaşılmasına sohbetin sonunda açıkça "evet" demediyse talep yalnız bizim veritabanımızda kalır. Böyle bir talep Hasat CRM'e hiçbir yoldan gönderilmez: otomatik senkron, yeniden deneme, elle tetikleme ve toplu aktarım dahil. Rıza veren her talep CRM'de bir kez, yalnız bir kez bulunmalıdır.

## Kişisel veri ve log

Ad, e-posta ve telefon kişisel veridir (KVKK). Telefon numarası uygulama log'larına, hata mesajlarına ve izleme araçlarına yazılmaz; log'da talebe kimliğiyle (`id`) atıf yapılır. Talep listesi yalnız Pelikan'ın yetkili satış personeline açıktır.
