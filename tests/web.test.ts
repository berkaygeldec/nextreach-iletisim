import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sortLeads } from '../apps/web/public/admin-sort.js';
import { nextReply, startConversation } from '../apps/web/public/chatbot.js';

function converse(inputs: string[]) {
  let { state } = startConversation();
  let last: ReturnType<typeof nextReply> | undefined;
  for (const input of inputs) {
    last = nextReply(state, input);
    state = last.state;
  }
  return last;
}

test('sohbet botu bütün adımlardan sonra talebi hazırlar', () => {
  const result = converse(['Deniz Tunç', 'deniz.tunc@pelikan.example', 'geç', 'Pelikan', 'Servis randevusu', 'hayır', 'evet']);
  assert.equal(result?.done, true);
  assert.deepEqual(result?.lead, {
    name: 'Deniz Tunç',
    email: 'deniz.tunc@pelikan.example',
    phone: null,
    company: 'Pelikan',
    message: 'Servis randevusu',
    urgent: false,
    consent: true,
  });
});

test('sohbet botu anlaşılmayan evet/hayır cevabında soruyu yineler', () => {
  const result = converse(['Deniz Tunç', 'deniz.tunc@pelikan.example', 'geç', 'geç', 'Pompa arızası', 'belki']);
  assert.equal(result?.done, false);
  assert.equal(result?.state.step, 'urgent');
});

test('yönetici listesinde yanıt süresi yakın olan acil talep üstte', () => {
  const leads = [
    { id: 'a', urgent: false, created_at: '2026-10-27T07:00:00.000Z' },
    { id: 'b', urgent: true, created_at: '2026-10-27T07:00:00.000Z' },
  ];
  assert.deepEqual(sortLeads(leads).map((l: { id: string }) => l.id), ['b', 'a']);
});
