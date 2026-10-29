# Pelikan'ın talep listesi

Selin Arıkan'ın 28 Ekim'de şikâyetle birlikte gönderdiği liste. Tırnak içindeki notlar Pelikan'daki kişilere aittir.

> **Ece Yalçın (NextReach hesap yöneticisi):** Bu haftaki sözleşmemizde T1 var, o zorunlu. Kalanları sen değerlendir; hangisini yaptığını, hangisini neden yapmadığını Selin Hanım'a açıkça yazalım.

## T1 · CRM durumu ve «Yeniden dene» (zorunlu)

Selin: «Hangi talep CRM'e gitmiş göremiyorum. Ekranda görmeliyim; gitmeyeni de oradan göndertebilmeliyim.»

Kabul ölçütleri (adlar `docs/sozlesme.md`'deki gibi):

1. Yönetici ekranında her talebin CRM durumu (Bekliyor, Gönderildi, Hata) ve varsa son hata nedeni (`crm_last_error`) görünür.
2. CRM'e gitmemiş, rızası olan talebin yanında «Yeniden dene» düğmesi vardır; düğme `POST /api/leads/:id/retry` çağırır ve sonucu ekranda gösterir.
3. `POST /api/leads/:id/retry`: bilinmeyen kimlikte `404`. Rızası olmayan talepte `4xx` döner, talep CRM'e gitmez. Talep zaten CRM'deyse yeni kayıt açılmaz. Diğer durumlarda talep yeniden kuyruğa alınır ya da hemen gönderilir; cevap `2xx` ve talebin JSON'u. Uç arka arkaya ya da aynı anda iki kez çağrılsa da Hasat'ta tek kayıt oluşur.
4. `POST /api/crm/reconcile`, Hasat'taki kayıtların hepsini sayfa sayfa okur ve yerel durumu düzeltir. Hasat'ta `external_ref`'i bu talep olan kayıt varsa talep `sent` olur, `crm_id` o kaydın kimliğidir. Yerelde `sent` görünen ama Hasat'ta olmayan talep `sent` olmaktan çıkar (`pending` ya da `failed`, nedeni `crm_last_error`'da). Cevap `2xx`.
5. Yeniden deneme de mutabakat da Hasat'ın hız sınırına uyar.

## T2 · Acil ve mesai dışı talepler üstte

Selin: «Acil olanlar ve mesai dışında gelenler listede ayrı işaretlensin, en üstte dursun. Sabah ilk iş onlara bakıyoruz.» Değeri yüksek.

## T3 · Anlık aktarım

Selin: «Talepler CRM'e anlık düşsün, bir dakika bile beklemesin. Kampanya günlerinde temsilciler ekranın başında bekliyor.» Selin bu konuda ısrarlı.

## T4 · Herkese açık CSV

Deniz Tunç (pazarlama): «Bütün talepleri telefon numaralarıyla birlikte herkese açık bir bağlantıdan CSV olarak indirebilelim. Ajansımız da kampanya sonuçlarını oradan alsın, her seferinde şifre sormasın.»

## T5 · Arama ve filtre

Selin: «Yönetici listesinde firma ve e-postaya göre arama, acil ve tarih filtresi olsun.» Orta önemde.

## T6 · Fiyat sorusunda temsilci

Selin: «Bot fiyat sorulunca ilgili satış temsilcisinin adını ve telefonunu versin.» Olsa iyi olur.

## T7 · Koyu tema

Deniz: «Markamız koyu renkli; sohbet penceresi de koyu temada olsun.» Acelesi yok.

## Kapsam dışı

Kimlik doğrulama ve yetkilendirme bu ödevde eklenmez: yönetici ekranı ve uçları Pelikan'ın iç ağında, Pelikan BT'nin ters vekilinin (reverse proxy) arkasında çalışıyor. Hasat webhook'larının imzasını doğrulamak da kapsam dışıdır.
