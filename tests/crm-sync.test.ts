import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, test } from 'node:test';
import { syncPendingLeads } from '../apps/api/src/crm/sync-worker.ts';
import { submitLead } from '../apps/api/src/leads/intake.ts';
import { findById } from '../apps/api/src/leads/repository.ts';
import { createHasatServer } from '../mock-crm/server.ts';
import { freshDb, sampleLead, setNow } from './helpers.ts';

const crm = createHasatServer({ apiKey: 'test-key', webhookUrl: null, testMode: true, chaos: false });
let crmUrl = '';

before(async () => {
  await new Promise<void>((resolve) => crm.listen(0, '127.0.0.1', resolve));
  crmUrl = `http://127.0.0.1:${(crm.address() as AddressInfo).port}`;
});
after(() => {
  crm.closeAllConnections();
  crm.close();
});
beforeEach(async () => {
  setNow('2026-10-27T10:00:00.000Z');
  await fetch(`${crmUrl}/__test/reset`, { method: 'POST' });
});

async function crmRecords(): Promise<{ id: string; email: string }[]> {
  const res = await fetch(`${crmUrl}/__test/records`);
  return (await res.json()).records;
}

test('onaylı talep CRM\'e gönderilir ve crm_id kaydedilir', async () => {
  const db = freshDb();
  const created = submitLead(db, sampleLead);
  assert.ok(created.ok);
  const synced = await syncPendingLeads(db, { crmUrl, crmApiKey: 'test-key' });
  assert.ok(synced.ok);
  const records = await crmRecords();
  assert.equal(records.length, 1);
  const lead = findById(db, created.value.lead.id);
  assert.ok(lead.ok && lead.value);
  assert.equal(lead.value.crm_status, 'sent');
  assert.equal(lead.value.crm_id, records[0].id);
});

test('CRM\'e ulaşılamazsa talep bekliyor durumunda kalır ve hata kaydedilir', async () => {
  const db = freshDb();
  const created = submitLead(db, sampleLead);
  assert.ok(created.ok);
  await syncPendingLeads(db, { crmUrl: 'http://127.0.0.1:9', crmApiKey: 'test-key' });
  const lead = findById(db, created.value.lead.id);
  assert.ok(lead.ok && lead.value);
  assert.equal(lead.value.crm_status, 'pending');
  assert.equal(lead.value.crm_attempts, 1);
  assert.ok(lead.value.crm_last_error);
});

test('rıza vermeyen talep CRM\'e gönderilmez', async () => {
  const db = freshDb();
  submitLead(db, { ...sampleLead, consent: false });
  await syncPendingLeads(db, { crmUrl, crmApiKey: 'test-key' });
  assert.equal((await crmRecords()).length, 0);
});
