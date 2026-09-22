import { appError, err, ok } from './shared/result.ts';
import type { Result } from './shared/result.ts';

export type Config = {
  port: number;
  dbPath: string;
  crmUrl: string;
  crmApiKey: string;
  syncIntervalMs: number;
};

function toPositiveInt(raw: string | undefined, fallback: number): number | null {
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function loadConfig(env: NodeJS.ProcessEnv): Result<Config> {
  const port = toPositiveInt(env.PORT, 3000);
  if (port === null) return err(appError('config', 'PORT pozitif bir tam sayı olmalı'));
  const syncIntervalMs = toPositiveInt(env.SYNC_INTERVAL_MS, 5000);
  if (syncIntervalMs === null) return err(appError('config', 'SYNC_INTERVAL_MS pozitif bir tam sayı olmalı'));
  return ok({
    port,
    dbPath: env.DB_PATH || './data/nextreach.db',
    crmUrl: (env.CRM_URL || 'http://localhost:4010').replace(/\/+$/, ''),
    crmApiKey: env.CRM_API_KEY || 'hasat-dev-key',
    syncIntervalMs,
  });
}
