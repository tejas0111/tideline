#!/usr/bin/env node
/**
 * Repo hygiene gate. Runs in CI; no dependencies.
 *
 * Rules:
 *  1. No console.log in shipped UI or engine source (the bridge logs on purpose).
 *  2. No TODO/FIXME left in source.
 *  3. No absolute sandbox paths in tracked files.
 *  4. No secret-looking strings.
 *  5. No @ts-ignore (use a real type).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'coverage', 'test-results', 'demo', 'assets', 'raw', 'segments', 'cards']);
const SKIP_PATHS = ['apps/web/scripts', 'video/'];
const SELF = 'scripts/hygiene.mjs';
const TEXT_EXT = /\.(ts|tsx|js|mjs|json|md|yml|yaml|css|html|sh)$/;

const violations = [];
const add = (file, line, rule, detail) => violations.push(`${file}:${line} [${rule}] ${detail}`);

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith('.')) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      if (!SKIP_DIRS.has(entry)) walk(full);
      continue;
    }
    if (!TEXT_EXT.test(entry)) continue;
    if (full.includes('/pnpm-lock.yaml')) continue;
    const rel = full.slice(ROOT.length);
    if (SKIP_PATHS.some((p) => rel.startsWith(p)) || rel === SELF) continue;
    const lines = readFileSync(full, 'utf8').split('\n');
    lines.forEach((text, i) => {
      const n = i + 1;
      if (/console\.log\(/.test(text) && /(apps\/web\/src|packages\/[a-z-]+\/src)/.test(rel)) {
        add(rel, n, 'no-console', 'UI/engine source must not log');
      }
      if (/\b(TODO|FIXME)\b/.test(text)) add(rel, n, 'no-todo', 'finish it or file an issue');
      if (/\/var\/tmp|\/data\/(home|workspace)/.test(text)) add(rel, n, 'no-sandbox-path', 'use a relative path');
      if (/(ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY)/.test(text)) {
        add(rel, n, 'no-secrets', 'looks like a credential');
      }
      if (/@ts-ignore/.test(text)) add(rel, n, 'no-ts-ignore', 'fix the type instead');
    });
  }
}

walk(ROOT);

if (violations.length > 0) {
  console.error(`hygiene: ${violations.length} violation(s)\n`);
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}
console.log('hygiene: clean');
