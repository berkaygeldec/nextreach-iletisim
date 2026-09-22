# Hasat CRM · Talep API'si v1 (entegrasyon belgesi)

Hasat CRM'in iş ortaklarına verdiği belgenin Pelikan kurulumunu ilgilendiren bölümü. Bütün istek ve cevaplar JSON'dur, zamanlar ISO 8601 (UTC) biçimindedir.

## Kimlik doğrulama

Her istekte `Authorization: Bearer <API anahtarı>` başlığı gönderilir. Anahtar yoksa ya da yanlışsa `401 {"error":"unauthorized"}` döner. Pelikan kurulumunda adres `CRM_URL`, anahtar `CRM_API_KEY` ortam değişkenindedir.

## Hız sınırı

API anahtarı başına dakikada en çok **60 istek** kabul edilir; bütün `/v1` uçları aynı sayaçtan düşer. Sınır aşılırsa `429 Too Many Requests` ve `Retry-After` başlığı döner. `Retry-After` saniye cinsindendir; bu süre dolmadan yapılan istekler de 429 alır. 429 alan istek işlenmemiştir, kayıt oluşmamıştır.

## Talep oluşturma: `POST /v1/leads`

| Alan | Tür | Açıklama |
|---|---|---|
| `full_name` | string, zorunlu | Kişinin adı soyadı |
| `email` | string, zorunlu | E-posta |
| `external_ref` | string | Sizin sisteminizdeki kimlik; listede ve webhook'ta geri gelir |
| `phone`, `company`, `note` | string | İsteğe bağlı |
| `priority` | `normal` \| `high` | Varsayılan `normal` |
| `due_at` | ISO zaman | Yanıt için son an |

Cevaplar:

- `201 Created`: kayıt oluştu, gövde kaydın kendisidir (`id`, ör. `hl_10452`, ve gönderdiğiniz alanlar, `created_at`).
- `200 OK` ve `Idempotent-Replayed: true` başlığı: aynı `Idempotency-Key` ile daha önce kayıt oluşmuş; gövde o kayıttır.
- `400 invalid_json`, `401 unauthorized`, `422 validation_failed` (gövdede `message`), `429 rate_limited`, `5xx` (geçici hata, yeniden deneyin).

### Idempotency-Key

`POST /v1/leads` isteklerinde `Idempotency-Key` başlığını göndermenizi öneririz (en çok 255 karakter). Aynı anahtarla **24 saat içinde** gelen istek yeni kayıt açmaz; `200` ve ilk istekte oluşan kaydı döner, gövde farklı olsa bile. Anahtarsız her istek yeni bir kayıt açar.

Ağ hatasında ya da zaman aşımında isteğiniz bize ulaşmış ve kayıt oluşmuş olabilir. Bu durumda aynı anahtarla yeniden denerseniz çift kayıt oluşmaz; anahtar, gönderdiğiniz kayda özgü olmalı ve yeniden denemelerde değişmemelidir.

## Kayıtları listeleme: `GET /v1/leads?cursor=&limit=`

Kayıtlar oluşturulma sırasıyla, sayfa sayfa döner. `limit` varsayılan 20, en çok 50'dir; sunucu istenenden az kayıt dönebilir. İlk sayfa için `cursor` göndermeyin; sonraki sayfa için bir önceki cevabın `next_cursor` değerini gönderin.

```json
{ "data": [ { "id": "hl_10452", "external_ref": "ld_3f9a1c2b7e10", "email": "…", "created_at": "…" } ],
  "next_cursor": "cDIw" }
```

Son sayfada `next_cursor` değeri `"0"` olur. Tanınmayan imleç `400 invalid_cursor` döner.

Tek kayıt: `GET /v1/leads/{id}` (`404` yoksa).

## Webhook: `lead.created`

Her yeni kayıt için hesap ayarlarındaki adrese (Pelikan: `/api/crm/webhook`) bir olay POST edilir:

```json
{ "id": "evt_7781", "type": "lead.created", "created_at": "2026-10-26T07:14:03.120Z",
  "data": { "id": "hl_10452", "external_ref": "ld_3f9a1c2b7e10", "email": "…" } }
```

Olaylar genellikle birkaç saniye içinde, yoğun saatlerde daha geç gelir; sıraları garanti değildir. Teslim **en az bir kez** garantilidir: aynı olay (aynı `id`) birden çok kez gelebilir. 2xx dışı cevap verilen olay yeniden gönderilmez.

## Yerel sahte sunucu (`mock-crm/`, yalnız geliştirme)

NextReach ekibinin geliştirme için yazdığı sahte Hasat. `npm start` ile API'yle birlikte, `npm run crm` ile tek başına açılır.

| Ortam değişkeni | Varsayılan | Anlamı |
|---|---|---|
| `HASAT_PORT` | `4010` | Dinlenen port |
| `HASAT_WEBHOOK_URL` | `http://localhost:3000/api/crm/webhook` | Webhook adresi (boş: webhook yok) |
| `CRM_API_KEY` | `hasat-dev-key` | Kabul edilen anahtar |
| `HASAT_CHAOS` | açık | Gerçek Hasat'a benzer gecikmeler; `0` kapatır |
| `NODE_ENV` | | `test` iken denetim uçları açılır, gecikmeler kapanır |

`HASAT_CHAOS` açıkken webhook'lar 0,5–4 sn gecikmeyle gelir, yaklaşık her beş olaydan biri iki kez gönderilir ve isteklerin yaklaşık %5'i 3 saniyede cevaplanır.

`NODE_ENV=test` iken açık denetim uçları (kimlik doğrulama istemez):

| Uç | İş |
|---|---|
| `POST /__test/reset` | Kayıtları, anahtarları, sayaçları ve ayarları sıfırlar |
| `POST /__test/config` | Ayar değiştirir (aşağıda) |
| `GET /__test/records` | Bütün kayıtlar: `{ "records": [...] }` |
| `POST /__test/records` | Webhook göndermeden kayıt ekler |
| `DELETE /__test/records/{id}` | Kaydı siler |
| `GET /__test/requests` | Gelen `/v1` istekleri ve gönderilen webhook'lar |

`/__test/config` alanları: `rateLimit: {limit, windowMs}`; `force429: {count, retryAfter}` (sıradaki `count` adet `POST /v1/leads` 429 alır); `dropResponses: n` (sıradaki n kayıt oluşur ama cevap gönderilmeden bağlantı kesilir); `failCreates: {status, message, count}` (`POST /v1/leads` bu durumla reddedilir, `count` yoksa kapatılana kadar; `null` kapatır); `webhookUrl`; `webhookDelayMs`; `webhookDuplicates: true` (her olay iki kez); `maxPageSize`.
