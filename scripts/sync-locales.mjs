// Usage: node scripts/sync-locales.mjs <folder with en.json, ru.json, ...>
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CODES = ['en', 'ru', 'es', 'de', 'fr', 'pt', 'it', 'pl', 'tr', 'zh', 'ja', 'ko'];
const source = process.argv[2];
if (!source) {
  console.error('Usage: node scripts/sync-locales.mjs <folder with locale files>');
  process.exit(1);
}

const target = fileURLToPath(new URL('../src/locales/', import.meta.url));
const available = new Set(readdirSync(resolve(source)));
mkdirSync(target, { recursive: true });
const copied = CODES.filter((code) => available.has(`${code}.json`));
for (const code of copied) {
  const messages = JSON.parse(readFileSync(join(source, `${code}.json`), 'utf8'));
  writeFileSync(join(target, `${code}.json`), JSON.stringify(messages, null, 1) + '\n');
}
const missing = CODES.filter((code) => !copied.includes(code));
console.log(`Copied: ${copied.join(' ') || 'nothing'}`);
if (missing.length) console.log(`Not found: ${missing.join(' ')}`);
