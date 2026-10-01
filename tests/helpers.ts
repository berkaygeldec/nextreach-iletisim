import assert from 'node:assert/strict';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../apps/api/src/db.ts';

process.env.LOG_LEVEL = 'silent';

export function freshDb(): DatabaseSync {
  const opened = openDatabase(':memory:');
  assert.ok(opened.ok, 'veritabanı açılamadı');
  return opened.value;
}

export function setNow(iso: string): void {
  process.env.NEXTREACH_NOW = iso;
}

export const sampleLead = {
  name: 'Selin Arıkan',
  email: 'selin.arikan@pelikan.example',
  phone: '+90 555 010 11 22',
  company: 'Pelikan Endüstri',
  message: 'DN150 kelebek vana için teklif istiyoruz.',
  urgent: false,
  consent: true,
};
