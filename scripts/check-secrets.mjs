#!/usr/bin/env node
/**
 * Fails if anything that looks like a secret is in the app source or the
 * exported web bundle. The Anthropic key must only ever live on the backend.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const targets = ['mobile/src', 'mobile/app.config.ts', 'mobile/dist'].map((p) => join(root, p)).filter(existsSync);
const PATTERNS = [/sk-ant-[A-Za-z0-9_-]{10,}/, /ANTHROPIC_API_KEY\s*[:=]\s*['"][^'"]+['"]/, /service_role/i, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];

function* walk(p) {
  if (statSync(p).isDirectory()) for (const f of readdirSync(p)) yield* walk(join(p, f));
  else if (/\.(m?[jt]sx?|json|html|map)$/.test(p)) yield p;
}

const hits = [];
for (const t of targets) for (const file of walk(t)) {
  const text = readFileSync(file, 'utf8');
  for (const re of PATTERNS) if (re.test(text)) hits.push(`${relative(root, file)} matches ${re}`);
}
if (hits.length) {
  console.error('✗ Possible secrets in client code:\n' + hits.map((h) => '  ' + h).join('\n'));
  process.exit(1);
}
console.log(`✓ No secrets in ${targets.map((t) => relative(root, t)).join(', ')}`);
