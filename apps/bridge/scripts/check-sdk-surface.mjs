/**
 * Verifies that every symbol the SmartSpectra adapter assumes exists in the
 * installed @smartspectra/node-sdk type declarations. Static on purpose: the
 * SDK's runtime import initializes native code, so this reads the .d.ts files
 * instead of requiring the module. Run it whenever the SDK is installed:
 *
 *   pnpm --filter @tideline/bridge check:sdk
 */
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const SYMBOLS = [
  'SmartSpectraSDK',
  'breathingMetrics',
  'cardioMetrics',
  'faceMetrics',
  'decodeMetrics',
  'setMetricsClass',
  'CameraSelection',
  'useCamera',
  'useFile',
  'useCustomInput',
  'sendFrame',
];

const require = createRequire(import.meta.url);
let root;
try {
  root = dirname(require.resolve('@smartspectra/node-sdk/package.json'));
} catch {
  console.log('@smartspectra/node-sdk is not installed - nothing to check.');
  process.exit(0);
}
const typesDir = join(root, 'js');
const declarations = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (entry.endsWith('.d.ts')) declarations.push(readFileSync(full, 'utf8'));
  }
};
walk(typesDir);
const all = declarations.join('\n');

let missing = 0;
for (const symbol of SYMBOLS) {
  const found = new RegExp(`\\b${symbol}\\b`).test(all);
  if (!found) missing += 1;
  console.log(`${found ? 'ok  ' : 'MISS'} ${symbol}`);
}
if (missing > 0) {
  console.error(`${missing} assumed symbol(s) are missing from the installed SDK declarations.`);
  process.exit(1);
}
console.log(`All ${SYMBOLS.length} assumed symbols exist in the installed SDK declarations.`);
