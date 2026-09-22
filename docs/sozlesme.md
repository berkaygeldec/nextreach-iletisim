# Sözleşme: uç noktalar, alanlar, dışa aktarılan adlar

Bu belgedeki adlar Pelikan'daki diğer sistemlerin ve kabul testlerinin dayandığı adlardır. **Değiştirmeyin, silmeyin.** Yeni alan, yeni uç nokta ya da yeni fonksiyon ekleyebilirsiniz.

## Çalıştırma

- API giriş noktası: `apps/api/src/main.ts` (`npm run api`). Sahte CRM: `mock-crm/server.ts`.
- Çalışma zamanı bağımlılığı yoktur; Pelikan'ın sunucusu internete kapalıdır. Yeni paket eklemeyin.
- Yeni bir ayar eklerseniz varsayılanı bugünkü davranışı korusun; aşağıdaki değişkenler dışında hiçbir değişken zorunlu olmasın.

| Ortam değişkeni | Varsayılan | Anlamı |
|---|---|---|
| `PORT` | `3000` | API portu |
| `DB_PATH` | `./data/nextreach.db` | SQLite dosyası (`:memory:` olabilir) |
| `CRM_URL` | `http://localhost:4010` | Hasat CRM adresi |
| `CRM_API_KEY` | `hasat-dev-key` | Hasat API anahtarı |
| `SYNC_INTERVAL_MS` | `5000` | CRM senkron işçisinin aralığı |
| `NEXTREACH_NOW` | | ISO zaman; verilirse uygulamanın saati o ana sabitlenir |

## Talep (lead) JSON'u

| Alan | Tür | Anlamı |
|---|---|---|
| `id` | string | Talep kimliği (`ld_…`); CRM'e `external_ref` olarak gider |
| `name`, `email` | string | `email` normalleştirilmiş hâlidir (İş kuralları) |
| `phone`, `company` | string \| null | |
| `messages` | string[] | Talebe gelen mesajlar, geliş sırasıyla |
| `urgent`, `consent` | boolean | Acil mi; CRM'e aktarıma açık rıza var mı |
| `created_at` | ISO zaman | Talebin açıldığı an |
| `respond_by` | ISO zaman | Yanıt için son an (İş kuralları, «Yanıt süresi») |
| `crm_status` | `pending` \| `sent` \| `failed` | Bekliyor, CRM'de, hata |
| `crm_id` | string \| null | Hasat kaydının `id`'si |
| `crm_last_error` | string \| null | Son CRM hatasının okunur açıklaması |
| `crm_attempts`, `updated_at` | number, ISO zaman | |

Rızası olmayan talebin `crm_status` değeri hiçbir zaman `sent` olmaz.

## API

Hata gövdesi her uçta `{ "error": { "code": "…", "message": "…" } }` biçimindedir.

| Uç | İstek | Cevap |
|---|---|---|
| `POST /api/leads` | `{ name, email, phone?, company?, message, urgent?, consent? }` | Yeni talep `201`, var olan talebe eklenen mesaj `200`; gövde talebin JSON'u. Geçersiz girdi `400` |
| `GET /api/leads` | | `200 { "leads": [ … ] }` |
| `POST /api/crm/webhook` | Hasat olayı (`docs/hasat-crm-api.md`) | `200 { "received": true }` |
| `GET /api/health` | | `200 { "ok": true }` |
| `POST /api/leads/:id/retry` | gövdesiz | T1 ile eklenir; davranışı `TALEPLER.md`'de |
| `POST /api/crm/reconcile` | gövdesiz | T1 ile eklenir; davranışı `TALEPLER.md`'de |

API, `apps/web/public` klasörünü kökten sunar: `/` açılış sayfası, `/admin.html` yönetici ekranı.

## Ön yüz modüllerinin dışa aktardıkları

Bu modüller tarayıcıda çalışır ama DOM'a dokunmaz; Node'dan da içe aktarılabilir olmalıdır.

`apps/web/public/chatbot.js`

- `closingMessage(now: Date): string`: sohbetin kapanış mesajı. `now` mesai içindeyse metinde «mesai dışı» ifadesi geçmez. Mesai dışındaysa metin «mesai dışındayız» ifadesini ve ekibin döneceği günün adını (`Pazartesi` … `Cuma`) içerir. Fonksiyon yalnız `now`'ı kullanır; ağa, DOM'a ya da `new Date()`'e başvurmaz.
- `startConversation()`, `nextReply(state, input)`: sohbet akışı.

`apps/web/public/admin-sort.js`

- `sortLeads(leads: Lead[]): Lead[]`: yönetici listesinin sırası. Yeni bir dizi döner, girdiyi değiştirmez. Talepler yanıt süresi en yakın olandan başlayarak sıralanır. Öne çıkarma eklenirse (ör. bir grup talep üstte), aynı düzeydeki talepler arasında bu sıra korunur.
