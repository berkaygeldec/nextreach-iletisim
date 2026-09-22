import { randomUUID } from 'node:crypto';
import type { Lead } from '../leads/repository.ts';
import { log } from '../shared/log.ts';
import { appError, err, ok } from '../shared/result.ts';
import type { Result } from '../shared/result.ts';

export type CrmSettings = { crmUrl: string; crmApiKey: string };
export type PushResult = { crmId: string | null; status: number };

const REQUEST_TIMEOUT_MS = 2000;

export function toHasatPayload(lead: Lead): Record<string, unknown> {
  return {
    external_ref: lead.id,
    full_name: lead.name,
    email: lead.email,
    phone: lead.phone,
    company: lead.company,
    note: lead.messages.join('\n\n'),
    priority: lead.urgent ? 'high' : 'normal',
    due_at: lead.respond_by,
  };
}

function describe(e: unknown): string {
  const cause = (e as { cause?: unknown }).cause;
  if (cause instanceof Error) return cause.message;
  return e instanceof Error ? e.message : String(e);
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    const body = await res.json();
    return typeof body === 'object' && body !== null ? body : {};
  } catch {
    return {};
  }
}

export async function pushLead(settings: CrmSettings, lead: Lead): Promise<Result<PushResult>> {
  let res: Response;
  try {
    res = await fetch(`${settings.crmUrl}/v1/leads`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${settings.crmApiKey}`,
        'idempotency-key': randomUUID(),
      },
      body: JSON.stringify(toHasatPayload(lead)),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (e) {
    return err(appError('crm_unreachable', describe(e)));
  }
  if (res.status >= 500) {
    return err(appError('crm_unavailable', `Hasat CRM ${res.status}`));
  }
  const body = await readJson(res);
  const crmId = typeof body.id === 'string' ? body.id : null;
  log.info('crm.push', { lead: lead.id, status: res.status, crm_id: crmId });
  return ok({ crmId, status: res.status });
}
