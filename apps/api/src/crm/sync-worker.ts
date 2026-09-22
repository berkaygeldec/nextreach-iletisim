import type { DatabaseSync } from 'node:sqlite';
import { listDueForSync, markSent, recordSyncFailure } from '../leads/repository.ts';
import { now } from '../shared/clock.ts';
import { log } from '../shared/log.ts';
import { ok } from '../shared/result.ts';
import type { Result } from '../shared/result.ts';
import { pushLead } from './hasat-client.ts';
import type { CrmSettings } from './hasat-client.ts';

const BATCH_SIZE = 20;
export const MAX_ATTEMPTS = 5;

export type SyncWorker = { stop: () => void };

export async function syncPendingLeads(db: DatabaseSync, settings: CrmSettings): Promise<Result<number>> {
  const due = listDueForSync(db, BATCH_SIZE);
  if (!due.ok) {
    log.warn('sync.tick_skipped', { code: due.error.code, reason: due.error.message });
    return due;
  }
  let sent = 0;
  for (const lead of due.value) {
    const pushed = await pushLead(settings, lead);
    if (pushed.ok) {
      const saved = markSent(db, lead.id, pushed.value.crmId, now());
      if (saved.ok) sent += 1;
      else log.error('sync.save_failed', { lead: lead.id, code: saved.error.code, reason: saved.error.message });
      continue;
    }
    log.warn('crm.push_failed', { lead: lead.id, code: pushed.error.code, error: pushed.error.message });
    const saved = recordSyncFailure(db, lead.id, pushed.error.message, MAX_ATTEMPTS, now());
    if (!saved.ok) log.error('sync.save_failed', { lead: lead.id, code: saved.error.code, reason: saved.error.message });
  }
  return ok(sent);
}

export function startSyncWorker(db: DatabaseSync, settings: CrmSettings, intervalMs: number): SyncWorker {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await syncPendingLeads(db, settings);
    } finally {
      running = false;
    }
  }, intervalMs);
  return { stop: () => clearInterval(timer) };
}
