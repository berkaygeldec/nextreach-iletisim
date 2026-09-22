import assert from 'node:assert/strict';
import { test } from 'node:test';
import { responseDeadline } from '../apps/api/src/leads/business-hours.ts';

test('acil talep mesai içinde 2 iş saati sonra yanıtlanmalı', () => {
  const due = responseDeadline(new Date('2026-10-27T10:00:00.000Z'), true);
  assert.equal(due.toISOString(), '2026-10-27T12:00:00.000Z');
});

test('acil olmayan talep 2 iş günü sonra yanıtlanmalı', () => {
  const due = responseDeadline(new Date('2026-10-27T10:00:00.000Z'), false);
  assert.equal(due.toISOString(), '2026-10-29T10:00:00.000Z');
});
