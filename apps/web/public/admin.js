import { sortLeads } from './admin-sort.js';

const tbody = document.querySelector('#leads tbody');
const summary = document.querySelector('#summary');
const when = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' });

function cell(text, className) {
  const td = document.createElement('td');
  td.textContent = text;
  if (className) td.className = className;
  return td;
}

function badge(text, kind) {
  const span = document.createElement('span');
  span.className = `badge ${kind}`;
  span.textContent = text;
  return span;
}

function render(leads) {
  const nowMs = Date.now();
  tbody.replaceChildren(
    ...leads.map((lead) => {
      const tr = document.createElement('tr');
      const flags = cell('');
      if (lead.urgent) flags.append(badge('Acil', 'urgent'));
      if (Date.parse(lead.respond_by) < nowMs) flags.append(badge('Süresi geçti', 'late'));
      tr.append(
        cell(when.format(new Date(lead.created_at))),
        cell(lead.name),
        cell(lead.email),
        cell(lead.company ?? '–'),
        cell(lead.messages.at(-1) ?? '', 'message'),
        flags,
        cell(when.format(new Date(lead.respond_by))),
      );
      return tr;
    }),
  );
  summary.textContent = `${leads.length} talep`;
}

async function load() {
  try {
    const res = await fetch('/api/leads');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { leads } = await res.json();
    render(sortLeads(leads));
  } catch (e) {
    summary.textContent = `Talepler yüklenemedi (${e.message}).`;
  }
}

document.querySelector('#refresh').addEventListener('click', load);
void load();
