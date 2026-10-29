// npm run teslim: teslim/teslim.zip dosyasını kurar ve boyutunu denetler.
// İçerik: TESLIM.md, GIT_LOG.txt (git log --stat starter..HEAD), CHANGES.diff.txt (git diff starter..HEAD;
// kilit dosyaları ve ZIP'te ayrıca duran TESLIM.md hariç), TEST_CIKTISI.txt (npm test özeti).
// Platform .diff uzantısını okumadığı için fark .txt adıyla girer.
// Değerlendirmede her satır başına "> " eklenerek okunur; sınırlar bu alıntılı boyuta göredir:
// karakter + 2 × satır sayısı.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateRawSync } from 'node:zlib';

const QUOTED_WARN = 50_000;
const QUOTED_LIMIT = 54_000;
const LOCK_FILES = ['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb'];
const SECTIONS: [string, number | null][] = [
  ['Öncelik', 200],
  ['Hata notları', 400],
  ['Kararlar', 300],
  ['Sorular ve varsayımlar', 150],
  ['YZ kullanımı', 250],
  ['Müşteriye not', 150],
  ['Süre', null],
];
const warnings: string[] = [];

function fail(message: string): never {
  console.error(`\nHATA: ${message}`);
  process.exit(1);
}

function git(args: string[]): string {
  const result = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) fail(`git ${args.join(' ')} çalışmadı:\n${result.stderr}`);
  return result.stdout;
}

function checkSections(text: string): void {
  const body = text.replace(/<!--[\s\S]*?-->/g, '');
  const parts = body.split(/^## +/m).slice(1);
  for (const [name, limit] of SECTIONS) {
    const part = parts.find((p) => p.split('\n')[0].toLocaleLowerCase('tr').includes(name.toLocaleLowerCase('tr')));
    if (!part) {
      warnings.push(`TESLIM.md: "${name}" bölümü bulunamadı`);
      continue;
    }
    const words = part.split('\n').slice(1).join(' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    if (words === 0 && name !== 'Süre') warnings.push(`TESLIM.md: "${name}" bölümü boş`);
    if (limit !== null && words > limit) warnings.push(`TESLIM.md: "${name}" ${words} sözcük (sınır ${limit})`);
  }
}

const quotedSize = (text: string) => text.length + 2 * text.split('\n').length;

// npm test çıktısından kısa özet: sayılar ve kalan her test için tek satır (spec ya da TAP biçimi).
function summarizeTests(status: number | null, output: string): string {
  const count = (name: string) => new RegExp(`^[ℹ#] ${name} (\\d+)`, 'm').exec(output)?.[1];
  const lines = [`npm test özeti (çıkış kodu ${status})`];
  if (count('tests') === undefined) {
    return [...lines, 'Test sayıları okunamadı; çıktının son 15 satırı:', ...output.trimEnd().split('\n').slice(-15)].join('\n') + '\n';
  }
  lines.push(`toplam ${count('tests')} · geçen ${count('pass')} · kalan ${count('fail')} · atlanan ${count('skipped') ?? 0}`);
  const failed: string[] = [];
  const out = output.split('\n');
  const start = out.findIndex((l) => l.startsWith('✖ failing tests:'));
  for (let i = Math.max(start, 0); start >= 0 && i < out.length; i++) {
    const where = /^test at (.+?):(\d+):\d+$/.exec(out[i]);
    const name = /^✖ (.+) \([\d.]+m?s\)$/.exec(out[i + 1] ?? '');
    if (where && name) failed.push(`- ${name[1]} (${where[1]}:${where[2]}): ${(out[i + 2] ?? '').trim()}`);
  }
  for (const m of output.matchAll(/^not ok \d+ - (.+)$/gm)) failed.push(`- ${m[1]}`);
  if (failed.length) lines.push('Kalan testler:', ...failed);
  return lines.join('\n') + '\n';
}

function dosDateTime(date: Date): { time: number; day: number } {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    day: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

function buildZip(files: { name: string; text: string }[]): Buffer {
  const chunks: Buffer[] = [];
  const central: Buffer[] = [];
  const { time, day } = dosDateTime(new Date());
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8');
    const raw = Buffer.from(file.text, 'utf8');
    const deflated = deflateRawSync(raw);
    const method = deflated.length < raw.length ? 8 : 0;
    const data = method === 8 ? deflated : raw;
    const crc = crc32(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    chunks.push(local, name, data);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE((3 << 8) | 20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt16LE(time, 12);
    entry.writeUInt16LE(day, 14);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(raw.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    entry.writeUInt32LE(offset, 42);
    central.push(entry, name);
    offset += local.length + name.length + data.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, directory, end]);
}

git(['rev-parse', '--verify', '--quiet', 'starter^{commit}']);
const dirty = git(['status', '--porcelain']).trim();
if (dirty) warnings.push(`Commit edilmemiş değişiklik var; ZIP'e yalnız commit'ler girer:\n${dirty}`);

const gitLog = git(['log', '--stat', 'starter..HEAD']);
if (!gitLog.trim()) fail('starter etiketinden sonra commit yok. Değişikliklerinizi commit edin.');
const exclude = [...LOCK_FILES.map((f) => `:(exclude,glob)**/${f}`), ':(exclude)TESLIM.md'];
const diff = git(['diff', 'starter..HEAD', '--', '.', ...exclude]);
if (/^Binary files /m.test(diff)) warnings.push('CHANGES.diff.txt ikili dosya içeriyor; bu dosyalar değerlendirmede uygulanamaz.');

if (!existsSync('TESLIM.md')) fail('TESLIM.md bulunamadı.');
const teslim = readFileSync('TESLIM.md', 'utf8');
checkSections(teslim);

console.log('npm test çalışıyor…');
const test = spawnSync('npm', ['test'], {
  encoding: 'utf8',
  env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
  maxBuffer: 64 * 1024 * 1024,
});
const testOutput = summarizeTests(test.status, `${test.stdout ?? ''}${test.stderr ?? ''}`.replace(/\x1b\[[0-9;]*m/g, ''));

const files = [
  { name: 'TESLIM.md', text: teslim },
  { name: 'GIT_LOG.txt', text: gitLog },
  { name: 'CHANGES.diff.txt', text: diff },
  { name: 'TEST_CIKTISI.txt', text: testOutput },
];
const total = files.reduce((sum, f) => sum + f.text.length, 0);
const quoted = files.reduce((sum, f) => sum + quotedSize(f.text), 0);
console.log('\nDosya                 Karakter   Alıntılı');
for (const f of files) {
  console.log(`${f.name.padEnd(20)} ${String(f.text.length).padStart(9)} ${String(quotedSize(f.text)).padStart(10)}`);
}
console.log(`${'TOPLAM'.padEnd(20)} ${String(total).padStart(9)} ${String(quoted).padStart(10)}  (uyarı ${QUOTED_WARN}, sınır ${QUOTED_LIMIT})`);
if (quoted > QUOTED_WARN) {
  warnings.push(`Alıntılı boyut ${quoted}; ${QUOTED_LIMIT} üstünde paket kurulmaz. TESLIM.md'yi kısaltın, ilgisiz değişiklikleri (biçimlendirme, taşıma, üretilmiş dosyalar) geri alın.`);
}
for (const w of warnings) console.warn(`UYARI: ${w}`);
if (quoted > QUOTED_LIMIT) {
  fail(`Alıntılı boyut ${quoted}, sınır ${QUOTED_LIMIT}: değerlendirme bunun ötesini okuyamaz. TESLIM.md'yi kısaltın ya da ilgisiz değişiklikleri commit'lerden çıkarın.`);
}

mkdirSync('teslim', { recursive: true });
writeFileSync('teslim/teslim.zip', buildZip(files));
console.log(`\nHazır: teslim/teslim.zip (${files.length} dosya, ${total} karakter, alıntılı ${quoted}). Platforma bu dosyayı yükleyin.`);
