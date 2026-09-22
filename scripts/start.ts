// npm start: sahte Hasat CRM'i ve API'yi birlikte açar. Ctrl+C ikisini de kapatır.
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';

const apiPort = process.env.PORT || '3000';
const crmPort = process.env.HASAT_PORT || '4010';
const children: ChildProcess[] = [];
let stopping = false;

function stopAll(code: number): void {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
  setTimeout(() => process.exit(code), 1500).unref();
}

function run(name: string, script: string, env: Record<string, string>): void {
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', script], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const prefix = (chunk: Buffer) =>
    chunk.toString().split('\n').filter(Boolean).map((line) => `[${name}] ${line}\n`).join('');
  child.stdout?.on('data', (chunk: Buffer) => process.stdout.write(prefix(chunk)));
  child.stderr?.on('data', (chunk: Buffer) => process.stderr.write(prefix(chunk)));
  child.on('exit', (code) => {
    if (!stopping) console.error(`[${name}] beklenmedik biçimde kapandı (kod ${code})`);
    if (children.every((c) => c.exitCode !== null || c.signalCode !== null)) process.exit(stopping ? 0 : 1);
    stopAll(1);
  });
  children.push(child);
}

run('hasat', 'mock-crm/server.ts', {
  HASAT_PORT: crmPort,
  HASAT_WEBHOOK_URL: `http://localhost:${apiPort}/api/crm/webhook`,
});
run('api', 'apps/api/src/main.ts', { PORT: apiPort, CRM_URL: `http://localhost:${crmPort}` });

console.log(`Açılış sayfası: http://localhost:${apiPort}/   Yönetici: http://localhost:${apiPort}/admin.html`);
process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
