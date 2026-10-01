import { now } from './clock.ts';

type Level = 'INFO' | 'WARN' | 'ERROR';
type Fields = Record<string, unknown>;

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'object') return JSON.stringify(value);
  const text = String(value);
  return /[\s"=]/.test(text) ? JSON.stringify(text) : text;
}

function write(level: Level, event: string, fields: Fields = {}): void {
  if (process.env.LOG_LEVEL === 'silent') return;
  const parts = Object.entries(fields).map(([key, value]) => `${key}=${formatValue(value)}`);
  const line = [now().toISOString(), level, event, ...parts].join(' ');
  if (level === 'INFO') process.stdout.write(line + '\n');
  else process.stderr.write(line + '\n');
}

export const log = {
  info: (event: string, fields?: Fields) => write('INFO', event, fields),
  warn: (event: string, fields?: Fields) => write('WARN', event, fields),
  error: (event: string, fields?: Fields) => write('ERROR', event, fields),
};
