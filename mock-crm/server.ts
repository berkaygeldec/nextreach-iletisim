// Yerel sahte Hasat CRM. Davranışı docs/hasat-crm-api.md anlatır; /__test uçları yalnız NODE_ENV=test iken açıktır.
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export type HasatRecord = Record<string, unknown> & { id: string; email: string; external_ref: string | null; created_at: string };

type Config = {
  rateLimit: { limit: number; windowMs: number };
  force429: { count: number; retryAfter: number } | null;
  dropResponses: number;
  failCreates: { status: number; message?: string; count?: number | null } | null;
  webhookUrl: string | null;
  webhookDelayMs: number;
  webhookDuplicates: boolean;
  maxPageSize: number;
};

export type HasatOptions = { apiKey: string; webhookUrl: string | null; testMode: boolean; chaos: boolean };

const DAY_MS = 24 * 60 * 60 * 1000;
const rand = (min: number, max: number) => min + Math.floor(Math.random() * (max - min));

export function createHasatServer(options: HasatOptions): Server {
  const defaults = (): Config => ({
    rateLimit: { limit: 60, windowMs: 60_000 },
    force429: null,
    dropResponses: 0,
    failCreates: null,
    webhookUrl: options.webhookUrl,
    webhookDelayMs: 50,
    webhookDuplicates: false,
    maxPageSize: 50,
  });
  let config = defaults();
  let records: HasatRecord[] = [];
  let keys = new Map<string, { recordId: string; at: number }>();
  let window = { start: 0, count: 0 };
  let requests: Record<string, unknown>[] = [];
  let webhooks: Record<string, unknown>[] = [];
  let seq = 10400;
  let eventSeq = 7700;
  const timers = new Set<NodeJS.Timeout>();

  const later = (ms: number, fn: () => void) => {
    const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
    timers.add(t);
  };

  function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
    res.end(body === undefined ? '' : JSON.stringify(body));
  }

  async function readJson(req: IncomingMessage): Promise<unknown> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk);
    const text = Buffer.concat(chunks).toString('utf8');
    return text ? JSON.parse(text) : {};
  }

  function rateLimited(): number | null {
    const t = Date.now();
    if (t - window.start >= config.rateLimit.windowMs) window = { start: t, count: 0 };
    if (window.count >= config.rateLimit.limit) {
      return Math.max(1, Math.ceil((window.start + config.rateLimit.windowMs - t) / 1000));
    }
    window.count += 1;
    return null;
  }

  async function deliver(url: string, event: Record<string, unknown>, attempt: number): Promise<void> {
    const entry: Record<string, unknown> = { event_id: event.id, record_id: (event.data as HasatRecord).id, attempt, at: new Date().toISOString() };
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': 'Hasat-Webhooks/2.3' },
        body: JSON.stringify(event),
        signal: AbortSignal.timeout(5000),
      });
      await res.arrayBuffer();
      entry.status = res.status;
    } catch (e) {
      entry.status = 0;
      entry.error = e instanceof Error ? e.message : String(e);
    }
    webhooks.push(entry);
  }

  function scheduleWebhook(record: HasatRecord): void {
    const url = config.webhookUrl;
    if (!url) return;
    const event = {
      id: `evt_${++eventSeq}`,
      type: 'lead.created',
      created_at: new Date().toISOString(),
      data: { id: record.id, external_ref: record.external_ref, email: record.email },
    };
    const delay = options.chaos ? rand(500, 4000) : config.webhookDelayMs;
    later(delay, () => void deliver(url, event, 1));
    if (config.webhookDuplicates || (options.chaos && Math.random() < 0.2)) {
      later(delay + (options.chaos ? rand(1000, 3000) : 150), () => void deliver(url, event, 2));
    }
  }

  function createRecord(body: Record<string, unknown>): HasatRecord {
    const record: HasatRecord = {
      ...body,
      id: `hl_${++seq}`,
      external_ref: typeof body.external_ref === 'string' ? body.external_ref : null,
      email: String(body.email ?? ''),
      created_at: new Date().toISOString(),
    };
    records.push(record);
    return record;
  }

  const encodeCursor = (index: number) => Buffer.from(`p${index}`).toString('base64url');
  function decodeCursor(cursor: string | null): number | null {
    if (!cursor || cursor === '0') return 0;
    const match = /^p(\d+)$/.exec(Buffer.from(cursor, 'base64url').toString('utf8'));
    return match ? Number(match[1]) : null;
  }

  async function createLead(req: IncomingMessage, res: ServerResponse, log: Record<string, unknown>): Promise<void> {
    const retryAfter = rateLimited();
    if (retryAfter !== null) {
      log.status = 429;
      return send(res, 429, { error: 'rate_limited', message: 'Dakikalık istek sınırı aşıldı' }, { 'retry-after': String(retryAfter) });
    }
    if (config.force429 && config.force429.count > 0) {
      config.force429.count -= 1;
      log.status = 429;
      return send(res, 429, { error: 'rate_limited', message: 'Dakikalık istek sınırı aşıldı' }, { 'retry-after': String(config.force429.retryAfter) });
    }
    let body: Record<string, unknown>;
    try {
      body = (await readJson(req)) as Record<string, unknown>;
    } catch {
      log.status = 400;
      return send(res, 400, { error: 'invalid_json', message: 'Gövde JSON değil' });
    }
    log.email = body.email;
    const key = req.headers['idempotency-key'];
    const idempotencyKey = typeof key === 'string' && key !== '' ? key : null;
    log.idempotency_key = idempotencyKey;
    const previous = idempotencyKey ? keys.get(idempotencyKey) : undefined;
    const replay = previous && Date.now() - previous.at < DAY_MS ? records.find((r) => r.id === previous.recordId) : undefined;
    if (replay) {
      log.status = 200;
      log.record_id = replay.id;
      return send(res, 200, replay, { 'idempotent-replayed': 'true' });
    }
    const failure = config.failCreates;
    if (failure) {
      if (typeof failure.count === 'number' && --failure.count <= 0) config.failCreates = null;
      log.status = failure.status;
      return send(res, failure.status, {
        error: failure.status >= 500 ? 'unavailable' : 'validation_failed',
        message: failure.message ?? 'Kayıt oluşturulamadı',
      });
    }
    if (typeof body.full_name !== 'string' || typeof body.email !== 'string' || !body.email.includes('@')) {
      log.status = 422;
      return send(res, 422, { error: 'validation_failed', message: 'full_name ve email zorunlu' });
    }
    const record = createRecord(body);
    if (idempotencyKey) keys.set(idempotencyKey, { recordId: record.id, at: Date.now() });
    scheduleWebhook(record);
    log.record_id = record.id;
    if (config.dropResponses > 0) {
      config.dropResponses -= 1;
      log.status = 'dropped';
      req.socket.destroy();
      return;
    }
    log.status = 201;
    if (options.chaos && Math.random() < 0.05) later(3000, () => send(res, 201, record));
    else send(res, 201, record);
  }

  function listLeads(url: URL, res: ServerResponse, log: Record<string, unknown>): void {
    const retryAfter = rateLimited();
    if (retryAfter !== null) {
      log.status = 429;
      return send(res, 429, { error: 'rate_limited', message: 'Dakikalık istek sınırı aşıldı' }, { 'retry-after': String(retryAfter) });
    }
    const cursor = url.searchParams.get('cursor');
    log.cursor = cursor;
    const start = decodeCursor(cursor);
    if (start === null) {
      log.status = 400;
      return send(res, 400, { error: 'invalid_cursor', message: 'Tanınmayan imleç' });
    }
    const requested = Number(url.searchParams.get('limit') || 20);
    const limit = Math.min(Math.max(Number.isInteger(requested) ? requested : 20, 1), config.maxPageSize);
    const end = start + limit;
    log.status = 200;
    send(res, 200, { data: records.slice(start, end), next_cursor: end < records.length ? encodeCursor(end) : '0' });
  }

  async function testRoute(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
    const path = url.pathname;
    if (req.method === 'POST' && path === '/__test/reset') {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      config = defaults();
      records = [];
      keys = new Map();
      window = { start: 0, count: 0 };
      requests = [];
      webhooks = [];
      return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && path === '/__test/config') {
      config = { ...config, ...((await readJson(req)) as Partial<Config>) };
      return send(res, 200, config);
    }
    if (req.method === 'GET' && path === '/__test/records') return send(res, 200, { records });
    if (req.method === 'POST' && path === '/__test/records') {
      return send(res, 201, createRecord((await readJson(req)) as Record<string, unknown>));
    }
    if (req.method === 'DELETE' && path.startsWith('/__test/records/')) {
      const id = decodeURIComponent(path.slice('/__test/records/'.length));
      records = records.filter((r) => r.id !== id);
      for (const [k, v] of keys) if (v.recordId === id) keys.delete(k);
      return send(res, 200, { ok: true });
    }
    if (req.method === 'GET' && path === '/__test/requests') return send(res, 200, { requests, webhooks });
    return send(res, 404, { error: 'not_found' });
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname.startsWith('/__test/')) {
      if (!options.testMode) return send(res, 404, { error: 'not_found' });
      return testRoute(req, res, url);
    }
    if (!url.pathname.startsWith('/v1/')) return send(res, 404, { error: 'not_found' });
    const log: Record<string, unknown> = { at: new Date().toISOString(), method: req.method, path: url.pathname };
    requests.push(log);
    if (req.headers.authorization !== `Bearer ${options.apiKey}`) {
      log.status = 401;
      return send(res, 401, { error: 'unauthorized', message: 'Geçersiz API anahtarı' });
    }
    if (req.method === 'POST' && url.pathname === '/v1/leads') return createLead(req, res, log);
    if (req.method === 'GET' && url.pathname === '/v1/leads') return listLeads(url, res, log);
    const one = /^\/v1\/leads\/([^/]+)$/.exec(url.pathname);
    if (req.method === 'GET' && one) {
      const record = records.find((r) => r.id === decodeURIComponent(one[1]));
      log.status = record ? 200 : 404;
      return record ? send(res, 200, record) : send(res, 404, { error: 'not_found', message: 'Kayıt yok' });
    }
    log.status = 404;
    return send(res, 404, { error: 'not_found' });
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e: unknown) => {
      if (!res.headersSent) send(res, 500, { error: 'internal', message: e instanceof Error ? e.message : String(e) });
    });
  });
  server.on('close', () => { for (const t of timers) clearTimeout(t); });
  return server;
}

const isEntry = import.meta.main ?? (!!process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url));
if (isEntry) {
  const testMode = process.env.NODE_ENV === 'test';
  const port = Number(process.env.HASAT_PORT || 4010);
  const webhookUrl = process.env.HASAT_WEBHOOK_URL ?? 'http://localhost:3000/api/crm/webhook';
  const server = createHasatServer({
    apiKey: process.env.CRM_API_KEY || 'hasat-dev-key',
    webhookUrl: webhookUrl === '' ? null : webhookUrl,
    testMode,
    chaos: !testMode && process.env.HASAT_CHAOS !== '0',
  });
  server.listen(port, () => {
    console.log(`hasat-crm (sahte) http://localhost:${port} webhook=${webhookUrl || '-'} test=${testMode}`);
  });
  const stop = () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
    setTimeout(() => process.exit(0), 1000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
