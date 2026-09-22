// Yönetici listesinin sırası: yanıt süresi en yakın talep en üstte.
// Süre İstanbul mesaisine göre hesaplanır (UTC+3, yaz saati yok; hafta içi 09:00–18:00).
const HOUR_MS = 60 * 60 * 1000;
const ISTANBUL_OFFSET_MS = 3 * HOUR_MS;
const OPEN_MS = 9 * HOUR_MS;
const CLOSE_MS = 18 * HOUR_MS;

function deadlineMs(lead) {
  let t = Date.parse(lead.created_at) + ISTANBUL_OFFSET_MS;
  let remaining = (lead.urgent ? 2 : 18) * HOUR_MS;
  while (remaining > 0) {
    const day = new Date(t);
    const dayStart = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
    const weekend = day.getUTCDay() === 0 || day.getUTCDay() === 6;
    if (weekend || t >= dayStart + CLOSE_MS) {
      t = dayStart + 24 * HOUR_MS + OPEN_MS;
      continue;
    }
    if (t < dayStart + OPEN_MS) t = dayStart + OPEN_MS;
    const used = Math.min(remaining, dayStart + CLOSE_MS - t);
    t += used;
    remaining -= used;
  }
  return t - ISTANBUL_OFFSET_MS;
}

export function sortLeads(leads) {
  return leads
    .map((lead) => ({ lead, due: deadlineMs(lead) }))
    .sort((a, b) => a.due - b.due || a.lead.created_at.localeCompare(b.lead.created_at))
    .map((entry) => entry.lead);
}
