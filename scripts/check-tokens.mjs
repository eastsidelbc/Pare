/**
 * Design-token guard: fail if a raw Tailwind palette color class (`bg-slate-700`, `text-red-500`, …)
 * is in app/ or components/. Colors come from tokens (docs/design-system.md, app/globals.css :root).
 *
 * Runs in `npm run check` (so `npm run verify` and the Mac deploy run it too). Same pattern as
 * the CI step in .github/workflows/ci.yml; keep the two in sync. No dependencies.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOTS = ['app', 'components'];
const RAW =
  /(bg|text|border|divide|from|to|via|ring|fill|stroke)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]/;

function* files(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* files(p);
    else if (/\.tsx?$/.test(e.name)) yield p;
  }
}

const hits = [];
for (const root of ROOTS) {
  for (const f of files(root)) {
    readFileSync(f, 'utf8')
      .split('\n')
      .forEach((line, i) => RAW.test(line) && hits.push(`${f.replaceAll('\\', '/')}:${i + 1}: ${line.trim()}`));
  }
}

if (hits.length) {
  console.error(hits.join('\n'));
  console.error(`\n✗ ${hits.length} raw Tailwind palette color class(es) — use design tokens (bg-card, text-subtext, bg-gold…). See docs/design-system.md.`);
  process.exit(1);
}
console.log('✓ design tokens: no raw palette color classes in app/ + components/');
